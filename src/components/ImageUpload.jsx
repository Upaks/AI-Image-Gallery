import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react'
import { supabase } from '../lib/supabase'
import { Upload, Check, X, Ban } from 'lucide-react'
import api from '../lib/api'
import { logError, logWarn, logInfo } from '../utils/logger'
import { WkLabel } from './workspace/ui'

// Same acceptance rule as before: JPEG and PNG only.
const isAccepted = (file) =>
  file.type.startsWith('image/') && (file.type.includes('jpeg') || file.type.includes('png'))

const describeRejection = (file) => {
  const ext = (file.name.split('.').pop() || '').toUpperCase()
  const kind = file.type ? file.type.replace('image/', '').toUpperCase() : ext
  return `${kind || 'This'} files aren't supported. Only JPEG and PNG can be uploaded.`
}

let nextId = 1

/**
 * Upload panel. Exposes `addFiles(files)` and `openPicker()` through its ref so the
 * page-wide drop overlay and the top bar can drive it. Files are uploaded one after
 * another; each file keeps its own state: queued, uploading, done, failed or skipped.
 * The upload APIs give no byte progress, so none is shown.
 */
const ImageUpload = forwardRef(function ImageUpload(
  { user, onUploadComplete, onUploadStart, onBusyChange, onAnalysisStartFailed, large = false },
  ref,
) {
  const [items, setItems] = useState([])
  const queueRef = useRef([])
  const runningRef = useRef(false)
  const fileInputRef = useRef(null)

  const setStatus = (id, status, error = null) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status, error } : it)))

  const addFiles = (incoming) => {
    const list = Array.from(incoming || [])
    if (list.length === 0) return
    if (onUploadStart) onUploadStart()

    const added = list.map((file) => {
      const ok = isAccepted(file)
      return {
        id: nextId++,
        file,
        item: {
          id: 0,
          name: file.name,
          status: ok ? 'queued' : 'skipped',
          error: ok ? null : describeRejection(file),
        },
        ok,
      }
    })
    added.forEach((a) => {
      a.item.id = a.id
    })
    setItems((prev) => [...prev, ...added.map((a) => a.item)])
    added.filter((a) => a.ok).forEach((a) => queueRef.current.push({ id: a.id, file: a.file }))

    if (queueRef.current.length > 0 && !runningRef.current) run()
  }

  const run = async () => {
    runningRef.current = true
    try {
      while (queueRef.current.length > 0) {
        const { id, file } = queueRef.current.shift()
        setStatus(id, 'uploading')
        try {
          await uploadFile(file)
          setStatus(id, 'done')
        } catch (error) {
          logError('Image upload failed', error, { filename: file.name })
          setStatus(id, 'failed', error?.message || String(error))
        }
      }
    } finally {
      runningRef.current = false
    }
    // Refresh gallery after the whole batch completes
    if (onUploadComplete) {
      onUploadComplete()
    }
  }

  useImperativeHandle(ref, () => ({
    addFiles,
    openPicker: () => fileInputRef.current?.click(),
  }))

  const handleFileSelect = (e) => {
    addFiles(e.target.files)
    e.target.value = '' // allow picking the same file again
  }

  const active = items.some((i) => i.status === 'queued' || i.status === 'uploading')
  const count = (s) => items.filter((i) => i.status === s).length

  useEffect(() => {
    if (onBusyChange) onBusyChange(active)
  }, [active])

  // When everything succeeded, tidy the list away after a moment.
  // Failed and skipped files stay until dismissed so nothing is missed.
  useEffect(() => {
    if (active || items.length === 0 || items.some((i) => i.status !== 'done')) return undefined
    const t = setTimeout(() => setItems([]), 6000)
    return () => clearTimeout(t)
  }, [items, active])

  const dismiss = () => setItems((prev) => prev.filter((i) => i.status === 'queued' || i.status === 'uploading'))

  const uploadFile = async (file) => {
    const fileExt = file.name.split('.').pop()
    const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`
    const thumbnailName = `${user.id}/thumbnails/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`

    // Upload original image
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('images')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      })

    if (uploadError) throw uploadError

    // Get public URL
    const { data: { publicUrl: originalUrl } } = supabase.storage
      .from('images')
      .getPublicUrl(fileName)

    // Create thumbnail (client-side for now, or server-side)
    const thumbnail = await createThumbnail(file)
    
    // Upload thumbnail
    const { error: thumbError } = await supabase.storage
      .from('images')
      .upload(thumbnailName, thumbnail, {
        cacheControl: '3600',
        upsert: false
      })

    if (thumbError) throw thumbError

    const { data: { publicUrl: thumbnailUrl } } = supabase.storage
      .from('images')
      .getPublicUrl(thumbnailName)

    // Insert image record
    const { data: imageData, error: dbError } = await supabase
      .from('images')
      .insert({
        user_id: user.id,
        filename: file.name,
        original_path: originalUrl,
        thumbnail_path: thumbnailUrl
      })
      .select()
      .single()

    if (dbError) throw dbError

    // Create metadata record with pending status
    await supabase
      .from('image_metadata')
      .insert({
        image_id: imageData.id,
        user_id: user.id,
        ai_processing_status: 'pending'
      })

    // Trigger AI processing in background (non-blocking)
    // If this fails, image is still uploaded and visible
    api.post('/api/process-image', {
      image_id: imageData.id,
      user_id: user.id,
      image_url: originalUrl
    }).then(response => {
      logInfo('AI processing started', { imageId: imageData.id })
    }).catch(error => {
      logWarn('AI processing failed to start (image still uploaded)', { 
        imageId: imageData.id,
        error: error.message 
      })
      // Image is uploaded successfully, AI processing can be retried later
      // Status will remain 'pending' (the backend never confirmed it started)
      if (onAnalysisStartFailed) onAnalysisStartFailed(imageData.id)
    })

  }

  const createThumbnail = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          const size = 300
          canvas.width = size
          canvas.height = size
          
          // Calculate dimensions to maintain aspect ratio
          let width = img.width
          let height = img.height
          if (width > height) {
            height = (height / width) * size
            width = size
          } else {
            width = (width / height) * size
            height = size
          }
          
          const x = (size - width) / 2
          const y = (size - height) / 2
          
          ctx.drawImage(img, x, y, width, height)
          
          canvas.toBlob((blob) => {
            resolve(blob)
          }, 'image/jpeg', 0.85)
        }
        img.src = e.target.result
      }
      reader.readAsDataURL(file)
    })
  }

  const summary = [
    count('done') > 0 && `${count('done')} uploaded`,
    count('uploading') + count('queued') > 0 && `${count('uploading') + count('queued')} in progress`,
    count('failed') > 0 && `${count('failed')} failed`,
    count('skipped') > 0 && `${count('skipped')} skipped`,
  ].filter(Boolean)

  return (
    <section
      aria-label="Upload images"
      className={`border border-dashed border-wk-line bg-wk-raise ${large ? 'p-8 sm:p-12' : 'p-5 sm:p-7'}`}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png"
        onChange={handleFileSelect}
        className="hidden"
        aria-label="Select images to upload"
      />

      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0">
          <WkLabel className="!text-wk-accent">Upload</WkLabel>
          <p className={`mt-2 font-display leading-tight ${large ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}>
            {active ? 'Uploading images…' : 'Add images to your archive.'}
          </p>
          <p className="mt-2 text-sm text-wk-dim">
            JPEG or PNG, as many as you like. You can also drop files anywhere on this page.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-2 bg-signal px-5 py-3 text-sm font-semibold text-[#0e0d0c] transition hover:bg-[#f0b458]"
        >
          <Upload className="h-4 w-4" />
          {active ? 'Add more images' : 'Select images'}
        </button>
      </div>

      {items.length > 0 && (
        <div className="mt-6 border-t border-wk-line pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-wk-dim">
            <span aria-live="polite">{summary.join(' · ')}</span>
            {!active && (
              <button type="button" onClick={dismiss} className="text-wk-accent underline underline-offset-4 hover:opacity-80">
                Dismiss
              </button>
            )}
          </div>
          <ul className="max-h-64 divide-y divide-wk-line overflow-y-auto border border-wk-line wk-scroll" aria-label="Upload status">
            {items.map((it) => (
              <li key={it.id} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
                  {it.status === 'queued' && <span className="h-2 w-2 border border-wk-dim" />}
                  {it.status === 'uploading' && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-wk-accent border-t-transparent" />
                  )}
                  {it.status === 'done' && <Check className="h-4 w-4 text-wk-accent" />}
                  {it.status === 'failed' && <X className="h-4 w-4 text-wk-danger" />}
                  {it.status === 'skipped' && <Ban className="h-4 w-4 text-wk-dim" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-xs text-wk-text" title={it.name}>
                    {it.name}
                  </p>
                  <p
                    className={`mt-0.5 break-words font-mono text-[11px] ${
                      it.status === 'failed' ? 'text-wk-danger' : it.status === 'uploading' ? 'text-wk-accent' : 'text-wk-dim'
                    }`}
                  >
                    {it.status === 'queued' && 'Queued'}
                    {it.status === 'uploading' && 'Uploading…'}
                    {it.status === 'done' && 'Uploaded'}
                    {it.status === 'failed' && `Upload failed: ${it.error}`}
                    {it.status === 'skipped' && `Skipped. ${it.error}`}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
})

export default ImageUpload
