import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { X, Search, Download, Edit2, Plus, Save, ChevronLeft, ChevronRight, Trash2, RotateCcw } from 'lucide-react'
import api from '../lib/api'
import { signImages } from '../lib/storage'
import { logDebug, logError } from '../utils/logger'
import { WkLabel } from './workspace/ui'
import { analysisState, canRetryAnalysis, STATE_HINT } from './workspace/status'

/**
 * Image viewer ("dossier"): large image on a dark stage, everything the AI
 * understood about it on the right. Data handling is unchanged from the previous
 * modal; this is a presentation rework plus keyboard navigation and in-place
 * navigation between similar images (no page reload).
 */
export default function ImageModal({
  image,
  user,
  onClose,
  onFindSimilar,
  onMetadataUpdate,
  onDelete,
  onRetryAnalysis,
  onSelectImage,
  onColorClick,
  onNavigate,
  position,
  startFailed = false,
}) {
  const [metadata, setMetadata] = useState(image.image_metadata?.[0])
  const [similarImages, setSimilarImages] = useState([])
  const [loadingSimilar, setLoadingSimilar] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [editingTags, setEditingTags] = useState(false)
  const [editedTags, setEditedTags] = useState([])
  const [newTag, setNewTag] = useState('')
  const [savingTags, setSavingTags] = useState(false)
  const [tagNotice, setTagNotice] = useState(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState(null)
  const [pollKey, setPollKey] = useState(0)
  const intervalRef = useRef(null)
  const tagInputRef = useRef(null)
  const rootRef = useRef(null)

  // Always fetch fresh metadata on mount and when image changes
  const fetchMetadata = async () => {
    const { data, error } = await supabase
      .from('image_metadata')
      .select('*')
      .eq('image_id', image.id)
      .single()

    if (data && !error) {
      setMetadata(data)
      // Immediately update parent component's state when metadata is fetched/updated
      if (onMetadataUpdate) {
        onMetadataUpdate(image.id, data)
      }
      return data
    }
    return null
  }

  useEffect(() => {
    // Fetch fresh metadata immediately when modal opens
    const setupPolling = async () => {
      // Clear any existing interval first
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }

      const fetchedMetadata = await fetchMetadata()
      const status = fetchedMetadata?.ai_processing_status || metadata?.ai_processing_status || image.image_metadata?.[0]?.ai_processing_status

      // If processing or pending, start polling
      if (status === 'processing' || status === 'pending') {
        intervalRef.current = setInterval(async () => {
          const updatedMetadata = await fetchMetadata()

          if (updatedMetadata) {
            // fetchMetadata already updates parent, but explicitly ensure it's synced
            // Stop polling when processing is complete
            if (updatedMetadata.ai_processing_status === 'completed' || updatedMetadata.ai_processing_status === 'failed') {
              if (intervalRef.current) {
                clearInterval(intervalRef.current)
                intervalRef.current = null
              }
            }
          }
        }, 2000) // Poll every 2 seconds
      }
    }

    setupPolling()

    // Cleanup on unmount or when image.id changes
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [image.id, pollKey]) // Re-runs for another image, or after a retry

  const handleFindSimilar = async () => {
    setLoadingSimilar(true)
    try {
      const response = await api.get(`/api/similar/${image.id}`, {
        params: { user_id: user.id, limit: 5 }
      })
      setSimilarImages(await signImages(response.data.data || []))
      if (onFindSimilar) {
        onFindSimilar(image.id)
      }
    } catch (error) {
      logError('Error finding similar images', error, { imageId: image.id })
    } finally {
      setLoadingSimilar(false)
    }
  }

  const handleDownload = async () => {
    setDownloading(true)
    try {
      // Fetch the image as a blob to handle CORS issues
      const response = await fetch(image.original_path)
      if (!response.ok) {
        throw new Error('Failed to fetch image')
      }
      const blob = await response.blob()

      // Create object URL from blob
      const blobUrl = window.URL.createObjectURL(blob)

      // Create download link
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = image.filename
      document.body.appendChild(link)
      link.click()

      // Cleanup
      document.body.removeChild(link)
      window.URL.revokeObjectURL(blobUrl)
    } catch (error) {
      logError('Error downloading image', error, { imageId: image.id, filename: image.filename })
      // Fallback: open in new tab if download fails
      window.open(image.original_path, '_blank')
    } finally {
      setDownloading(false)
    }
  }

  const handleRetry = async () => {
    if (!onRetryAnalysis || retrying) return
    setRetrying(true)
    setRetryError(null)
    try {
      await onRetryAnalysis(image)
      // The parent now shows the image as "processing"; show it here too and restart this
      // viewer's own polling so the result appears without reopening it.
      setMetadata((prev) => ({ ...(prev || {}), ai_processing_status: 'processing', updated_at: new Date().toISOString() }))
      setPollKey((k) => k + 1)
    } catch (error) {
      setRetryError('Could not reach the analysis server. Check your connection and try again.')
    } finally {
      setRetrying(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!onDelete || deleting) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await onDelete(image) // on success the parent closes this viewer
    } catch (error) {
      logError('Error deleting image', error, { imageId: image.id })
      setDeleteError(error?.message || 'The image could not be deleted. Please try again.')
      setDeleting(false)
    }
  }

  const handleEditTags = () => {
    // Initialize editedTags with current tags when entering edit mode
    const currentTags = metadata?.tags && Array.isArray(metadata.tags) ? [...metadata.tags] : []
    setEditedTags(currentTags)
    setEditingTags(true)
    setTagNotice(null)
    logDebug('Entering tag edit mode', { tagCount: currentTags.length })
  }

  const handleCancelEdit = () => {
    setEditingTags(false)
    setEditedTags([])
    setNewTag('')
    setTagNotice(null)
  }

  const handleRemoveTag = (indexToRemove) => {
    setEditedTags(prevTags => {
      const updated = prevTags.filter((_, idx) => idx !== indexToRemove)
      logDebug('Tag removed', { remainingTags: updated.length })
      return updated
    })
  }

  const handleAddTag = () => {
    const trimmedTag = newTag.trim().toLowerCase()
    if (trimmedTag && !editedTags.map(t => t.toLowerCase()).includes(trimmedTag)) {
      setEditedTags(prevTags => {
        const updated = [...prevTags, trimmedTag]
        logDebug('Tag added', { tag: trimmedTag, totalTags: updated.length })
        return updated
      })
      setNewTag('')
      setTagNotice(null)
      // Auto-focus back to input for better UX
      setTimeout(() => tagInputRef.current?.focus(), 0)
    } else if (trimmedTag) {
      // Tag already exists - provide feedback
      setTagNotice('This tag already exists.')
    }
  }

  const handleSaveTags = async () => {
    if (!metadata) return

    setSavingTags(true)
    setTagNotice(null)

    try {
      // Ensure editedTags is an array
      const tagsToSave = Array.isArray(editedTags) ? [...editedTags] : []

      logDebug('Saving tags', { imageId: image.id, tagCount: tagsToSave.length })

      // Update metadata in database
      const { data, error } = await supabase
        .from('image_metadata')
        .update({ tags: tagsToSave })
        .eq('image_id', image.id)
        .select()
        .single()

      if (error) {
        logError('Failed to save tags to database', error, { imageId: image.id })
        throw error
      }

      if (!data) {
        throw new Error('No data returned from update')
      }

      // Update local state with fresh data from database
      setMetadata(data)

      // Update parent component
      if (onMetadataUpdate) {
        onMetadataUpdate(image.id, data)
      }

      setEditingTags(false)
      setNewTag('')
    } catch (error) {
      logError('Error saving tags', error, { imageId: image.id })
      setTagNotice(`Failed to save tags: ${error.message || 'Please try again.'}`)
    } finally {
      setSavingTags(false)
    }
  }

  // Keyboard: Esc closes (or cancels tag editing), arrows move through the loaded images.
  const keyHandlerRef = useRef()
  keyHandlerRef.current = (e) => {
    const typing = ['INPUT', 'TEXTAREA'].includes(e.target?.tagName)
    if (e.key === 'Escape') {
      if (deleting) return
      if (confirmingDelete) setConfirmingDelete(false)
      else if (editingTags) handleCancelEdit()
      else onClose()
    } else if (!typing && !editingTags && !confirmingDelete && onNavigate) {
      if (e.key === 'ArrowLeft') onNavigate(-1)
      if (e.key === 'ArrowRight') onNavigate(1)
    }
  }
  useEffect(() => {
    const onKey = (e) => keyHandlerRef.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Lock page scroll behind the viewer, move focus in, and hand it back on close.
  useEffect(() => {
    const previouslyFocused = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    rootRef.current?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus?.()
    }
  }, [])

  const state = analysisState({ image_metadata: [metadata] }, startFailed)
  const tags = Array.isArray(metadata?.tags) ? metadata.tags : []
  const colors = Array.isArray(metadata?.colors) ? metadata.colors : []
  const canNavigate = position && position.total > 1 && onNavigate

  // "Retry analysis" is offered only when the analysis has not happened (or looks lost)
  const retryAllowed = !!onRetryAnalysis && canRetryAnalysis({ image_metadata: [metadata] }, startFailed)
  const retryBlock = retryAllowed ? (
    <div className="mt-6">
      <button
        type="button"
        onClick={handleRetry}
        disabled={retrying}
        className="inline-flex items-center gap-2 border border-wk-accent px-5 py-2.5 font-mono text-xs font-medium uppercase tracking-wider text-wk-accent transition hover:bg-wk-accent hover:text-[#0e0d0c] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RotateCcw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} />
        <span>{retrying ? 'Starting…' : 'Retry analysis'}</span>
      </button>
      {retryError && (
        <p role="alert" className="mt-3 font-mono text-xs text-wk-danger">
          {retryError}
        </p>
      )}
    </div>
  ) : null

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Image details: ${image.filename}`}
      className="workspace fixed inset-0 z-50 flex flex-col bg-wk-bg outline-none"
    >
      {/* Top bar */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-wk-line px-3 sm:px-5">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 p-2 font-mono text-xs uppercase tracking-wider text-wk-dim transition hover:text-wk-text"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
          <span className="hidden sm:inline">Close · Esc</span>
        </button>
        <div className="min-w-0 text-center">
          <p className="truncate font-mono text-xs text-wk-text" title={image.filename}>
            {image.filename}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {canNavigate && (
            <>
              <span className="mr-1 hidden font-mono text-[11px] text-wk-dim sm:inline">
                {position.index + 1} / {position.total}
              </span>
              <button type="button" onClick={() => onNavigate(-1)} aria-label="Previous image" className="p-2 text-wk-dim transition hover:text-wk-text">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => onNavigate(1)} aria-label="Next image" className="p-2 text-wk-dim transition hover:text-wk-text">
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="wk-scroll min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
        <div className="flex min-h-full flex-col lg:h-full lg:flex-row">
          {/* Stage */}
          <div className="relative flex h-[52vh] shrink-0 items-center justify-center bg-wk-mount p-4 sm:p-8 lg:h-full lg:flex-1">
            <img
              key={image.id}
              src={image.original_path}
              alt={image.filename}
              className="lp-pop max-h-full max-w-full object-contain"
            />
          </div>

          {/* Dossier */}
          <aside className="wk-scroll border-wk-line bg-wk-raise lg:h-full lg:w-[460px] lg:shrink-0 lg:overflow-y-auto lg:border-l xl:w-[500px]">
            <div className="space-y-8 p-5 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <WkLabel className="!text-wk-accent">AI analysis</WkLabel>
                <span className="font-mono text-[11px] uppercase tracking-wider text-wk-dim">
                  {state === 'ready' ? (metadata?.ai_processing_status === 'completed' ? 'Completed' : 'Available') : state === 'processing' ? 'In progress' : state === 'failed' ? 'Failed' : 'Not started'}
                </span>
              </div>

              {/* Processing status */}
              {state === 'processing' ? (
                <div className="border border-wk-line py-10 text-center">
                  <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-wk-accent border-t-transparent" />
                  <p className="text-wk-text">AI is analyzing this image...</p>
                  <p className="mt-1 px-6 text-sm text-wk-dim">{STATE_HINT.processing}</p>
                  {retryBlock}
                </div>
              ) : state === 'pending' || state === 'notStarted' ? (
                <div className="border border-wk-line px-6 py-10 text-center">
                  <p className="font-display text-3xl leading-tight">
                    {state === 'pending' ? 'Waiting for analysis to start.' : 'Analysis was not started.'}
                  </p>
                  <p className="mt-3 text-sm text-wk-dim">{STATE_HINT[state]}</p>
                  {retryBlock}
                </div>
              ) : state === 'failed' ? (
                <div className="border border-wk-danger/50 px-6 py-10 text-center">
                  <p className="font-display text-3xl leading-tight text-wk-danger">AI analysis failed.</p>
                  <p className="mt-3 text-sm text-wk-dim">{STATE_HINT.failed}</p>
                  {retryBlock}
                </div>
              ) : (
                <>
                  {/* Description */}
                  {metadata?.description && (
                    <div>
                      <WkLabel>Description</WkLabel>
                      <p className="mt-3 font-display text-3xl leading-snug">{metadata.description}</p>
                    </div>
                  )}

                  {/* Tags */}
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <WkLabel>Tags</WkLabel>
                      {!editingTags && (
                        <button
                          onClick={handleEditTags}
                          className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-wk-accent hover:opacity-80"
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>

                    {editingTags ? (
                      <div className="space-y-3">
                        {/* Editable tags */}
                        <div className="flex flex-wrap gap-2">
                          {editedTags.map((tag, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 border border-wk-accent/60 px-2.5 py-1 font-mono text-xs text-wk-accent"
                            >
                              <span>{tag}</span>
                              <button
                                onClick={() => handleRemoveTag(idx)}
                                className="ml-1 p-0.5 hover:text-wk-danger"
                                type="button"
                                aria-label={`Remove tag ${tag}`}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>

                        {/* Add new tag */}
                        <div className="flex gap-2">
                          <input
                            ref={tagInputRef}
                            type="text"
                            value={newTag}
                            onChange={(e) => setNewTag(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleAddTag()
                              }
                            }}
                            placeholder="Add new tag..."
                            aria-label="New tag"
                            className="min-w-0 flex-1 border border-wk-line bg-wk-bg px-3 py-2 font-mono text-sm text-wk-text placeholder-wk-dim/70 focus:border-wk-accent"
                            autoFocus
                          />
                          <button
                            onClick={handleAddTag}
                            disabled={!newTag.trim()}
                            type="button"
                            className="flex items-center gap-1 border border-wk-line px-3 py-2 font-mono text-xs uppercase tracking-wider transition hover:border-wk-accent disabled:cursor-not-allowed disabled:opacity-40"
                            title="Add tag"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Add</span>
                          </button>
                        </div>
                        <p className="font-mono text-[11px] leading-relaxed text-wk-dim">
                          Press Enter or Add to add the tag, then Save when you are done.
                        </p>
                        {tagNotice && (
                          <p role="alert" className="font-mono text-xs text-wk-danger">
                            {tagNotice}
                          </p>
                        )}

                        {/* Save/Cancel buttons */}
                        <div className="flex gap-2">
                          <button
                            onClick={handleSaveTags}
                            disabled={savingTags}
                            type="button"
                            className="flex items-center gap-1.5 bg-signal px-4 py-2 font-mono text-xs font-medium uppercase tracking-wider text-[#0e0d0c] transition hover:bg-[#f0b458] disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>{savingTags ? 'Saving...' : 'Save'}</span>
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            disabled={savingTags}
                            type="button"
                            className="flex items-center gap-1.5 border border-wk-line px-4 py-2 font-mono text-xs uppercase tracking-wider transition hover:border-wk-dim disabled:opacity-50"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    ) : tags.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {tags.map((tag, idx) => (
                          <span key={idx} className="border border-wk-line px-2.5 py-1 font-mono text-xs text-wk-accent">
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-wk-dim">No tags yet. Click Edit to add tags.</p>
                    )}
                    {!editingTags && tagNotice && (
                      <p role="alert" className="mt-2 font-mono text-xs text-wk-danger">
                        {tagNotice}
                      </p>
                    )}
                  </div>

                  {/* Colors */}
                  {colors.length > 0 && (
                    <div>
                      <WkLabel>Dominant colors</WkLabel>
                      <div className="mt-3 flex flex-wrap gap-3">
                        {colors.map((color, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => onColorClick && onColorClick(color)}
                            disabled={!onColorClick}
                            title={onColorClick ? `Filter the gallery by ${color}` : color}
                            className="group text-left disabled:cursor-default"
                          >
                            <span
                              className="block h-16 w-16 border border-wk-text/20 transition group-hover:border-wk-accent"
                              style={{ backgroundColor: color }}
                            />
                            <span className="mt-1.5 block font-mono text-[11px] text-wk-dim">{color}</span>
                          </button>
                        ))}
                      </div>
                      {onColorClick && (
                        <p className="mt-2 font-mono text-[11px] text-wk-dim">Select a color to filter your library by it.</p>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* File details */}
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-wk-line pt-6 font-mono text-xs">
                <dt className="text-wk-dim">File</dt>
                <dd className="min-w-0 break-words text-wk-text">{image.filename}</dd>
                <dt className="text-wk-dim">Uploaded</dt>
                <dd className="text-wk-text">{new Date(image.uploaded_at).toLocaleString()}</dd>
                <dt className="text-wk-dim">ID</dt>
                <dd className="text-wk-text">#{image.id}</dd>
              </dl>

              {/* Actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="flex items-center gap-2 bg-signal px-5 py-3 text-sm font-semibold text-[#0e0d0c] transition hover:bg-[#f0b458] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  <span>{downloading ? 'Downloading...' : 'Download'}</span>
                </button>
                {metadata?.tags && metadata.tags.length > 0 && (
                  <button
                    onClick={handleFindSimilar}
                    disabled={loadingSimilar}
                    className="flex items-center gap-2 border border-wk-line px-5 py-3 text-sm font-medium transition hover:border-wk-accent disabled:opacity-50"
                  >
                    <Search className="h-4 w-4" />
                    <span>{loadingSimilar ? 'Finding...' : 'Find Similar'}</span>
                  </button>
                )}
              </div>

              {/* Delete */}
              {onDelete && (
                <div className="border-t border-wk-line pt-6">
                  {confirmingDelete ? (
                    <div role="alertdialog" aria-labelledby="delete-title" aria-describedby="delete-desc" className="border border-wk-danger/60 p-4">
                      <p id="delete-title" className="font-display text-2xl leading-tight">Delete this image permanently?</p>
                      <p id="delete-desc" className="mt-2 text-sm text-wk-dim">
                        The image, its thumbnail and its AI analysis will be removed. This can't be undone.
                      </p>
                      {deleteError && (
                        <p role="alert" className="mt-3 font-mono text-xs text-wk-danger">
                          {deleteError}
                        </p>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleConfirmDelete}
                          disabled={deleting}
                          className="flex items-center gap-1.5 bg-wk-danger px-4 py-2 font-mono text-xs font-medium uppercase tracking-wider text-white transition hover:opacity-90 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{deleting ? 'Deleting…' : 'Delete permanently'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setConfirmingDelete(false); setDeleteError(null) }}
                          disabled={deleting}
                          autoFocus
                          className="border border-wk-line px-4 py-2 font-mono text-xs uppercase tracking-wider transition hover:border-wk-dim disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-wk-dim transition hover:text-wk-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Delete image</span>
                    </button>
                  )}
                </div>
              )}

              {/* Similar Images */}
              {similarImages.length > 0 && (
                <div className="border-t border-wk-line pt-6">
                  <WkLabel>Similar images</WkLabel>
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {similarImages.map((similar) => (
                      <button
                        key={similar.id}
                        type="button"
                        onClick={() => onSelectImage && onSelectImage(similar)}
                        aria-label={`Open similar image ${similar.filename}`}
                        title={similar.filename}
                        className="aspect-square overflow-hidden border border-wk-line bg-wk-mount transition hover:border-wk-accent"
                      >
                        <img
                          src={similar.thumbnail_path || similar.original_path}
                          alt={similar.filename}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
