import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import ImageUpload from '../components/ImageUpload'
import ImageGrid from '../components/ImageGrid'
import ImageModal from '../components/ImageModal'
import AppBar from '../components/workspace/AppBar'
import LibraryHeader from '../components/workspace/LibraryHeader'
import DropOverlay from '../components/workspace/DropOverlay'
import { EmptyLibrary, NoResults } from '../components/workspace/EmptyState'
import { Toast, useWorkspaceChrome } from '../components/workspace/ui'
import { useTheme } from '../contexts/ThemeContext'
import { authHeaders } from '../lib/api'
import { signImages, storagePath } from '../lib/storage'
import { deleteImage, retryAnalysis } from '../lib/imageActions'
import { logError } from '../utils/logger'

export default function Gallery({ user }) {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [colorFilter, setColorFilter] = useState(null)
  const [selectedImage, setSelectedImage] = useState(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [totalCount, setTotalCount] = useState(null) // all images in the archive (read-only count)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [startFailedIds, setStartFailedIds] = useState(() => new Set())
  const [similarTo, setSimilarTo] = useState(null) // filename of the image whose similar results are shown
  const [notice, setNotice] = useState(null)
  const uploaderRef = useRef(null)
  const { isDark } = useTheme()
  useWorkspaceChrome(isDark)
  const pollingIntervalRef = useRef(null)
  const imagesRef = useRef([])
  const deletedRef = useRef(0) // images deleted since page 1 was loaded (keeps "Load more" from skipping one)
  const limit = 20

  // Keep imagesRef in sync with images state
  useEffect(() => {
    imagesRef.current = images
  }, [images])

  useEffect(() => {
    loadImages()
  }, [user, searchQuery, colorFilter, page])

  // Signed links last an hour; re-sign what is on screen well before they expire
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const fresh = await signImages(imagesRef.current, { force: true })
        const byId = new Map(fresh.map(img => [img.id, img]))
        setImages(prev => prev.map(img => {
          const f = byId.get(img.id)
          return f ? { ...img, thumbnail_path: f.thumbnail_path, original_path: f.original_path } : img
        }))
      } catch (error) {
        logError('Error refreshing image links', error)
      }
    }, 45 * 60 * 1000)
    return () => clearInterval(timer)
  }, [])

  // Total number of images in the archive. A head-only count: no rows are transferred,
  // and it is independent of search, filters and pagination.
  const loadTotal = async () => {
    try {
      const { count, error } = await supabase
        .from('images')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
      if (error) throw error
      setTotalCount(count ?? 0)
    } catch (error) {
      logError('Error loading image count', error, { userId: user.id })
    }
  }

  useEffect(() => {
    loadTotal()
  }, [user])

  // Function to update a specific image's metadata in the images state
  const updateImageMetadata = (imageId, newMetadata) => {
    setImages(prevImages => {
      const updated = prevImages.map(img => {
        if (img.id === imageId) {
          return {
            ...img,
            image_metadata: [newMetadata]
          }
        }
        return img
      })
      imagesRef.current = updated // Update ref immediately
      return updated
    })
  }

  // Poll for AI processing updates continuously
  // This runs once on mount and keeps checking for pending images
  useEffect(() => {
    // Don't start polling if already running
    if (pollingIntervalRef.current) {
      return
    }

    // Start polling - this runs continuously and checks latest state
    pollingIntervalRef.current = setInterval(async () => {
      try {
        // Always get latest images from ref (always current, not stale closure)
        const currentImages = imagesRef.current
        
        // Find pending images from LATEST state
        // Only include images that don't have metadata data yet AND are processing/pending
        const pendingImageIds = currentImages
          .filter(img => {
            const metadata = img.image_metadata?.[0]
            const hasData = metadata && (
              (metadata.tags && metadata.tags.length > 0) ||
              (metadata.description && metadata.description.trim().length > 0) ||
              (metadata.colors && metadata.colors.length > 0)
            )
            
            // Only process if no data exists AND status is processing/pending
            if (hasData) return false
            
            const status = metadata?.ai_processing_status
            return status === 'processing' || status === 'pending' || !status
          })
          .map(img => img.id)

        // If no pending images, just skip this poll (but keep polling running)
        if (pendingImageIds.length === 0) {
          return
        }

        // Fetch updated metadata for pending images
        const { data: metadataUpdates, error } = await supabase
          .from('image_metadata')
          .select('*')
          .in('image_id', pendingImageIds)

        if (error) {
          logError('Error fetching metadata updates', error)
          return
        }

        if (metadataUpdates && metadataUpdates.length > 0) {
          // Update images state with new metadata
          setImages(prevImages => {
            const updated = prevImages.map(img => {
              const updatedMetadata = metadataUpdates.find(m => m.image_id === img.id)
              if (updatedMetadata) {
                return {
                  ...img,
                  image_metadata: [updatedMetadata]
                }
              }
              return img
            })

            // Update ref immediately so next poll has latest state
            imagesRef.current = updated

            return updated
          })
        }
      } catch (error) {
        logError('Error polling for metadata updates', error)
      }
    }, 2000) // Poll every 2 seconds

    // Cleanup: stop polling only on unmount
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
        pollingIntervalRef.current = null
      }
    }
  }, []) // Only run once on mount - polling runs continuously

  const loadImages = async () => {
    try {
      setLoading(true)
      setSimilarTo(null)
      if (page === 1) deletedRef.current = 0
      const shift = page === 1 ? 0 : deletedRef.current
      
      let query = supabase
        .from('images')
        .select('*, image_metadata(*)')
        .eq('user_id', user.id)
        .order('uploaded_at', { ascending: false })
        .range((page - 1) * limit - shift, page * limit - 1 - shift)

      // Apply search filter
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase()
        const { data: metadata } = await supabase
          .from('image_metadata')
          .select('image_id, tags, description')
          .eq('user_id', user.id)

        if (metadata) {
          // Filter metadata that matches search query
          const matchingMetadata = metadata.filter(meta => {
            // Check if search query is in tags array
            const tagMatch = meta.tags && meta.tags.some(tag => 
              tag.toLowerCase().includes(searchLower)
            )
            // Check if search query is in description
            const descMatch = meta.description && 
              meta.description.toLowerCase().includes(searchLower)
            return tagMatch || descMatch
          })

          if (matchingMetadata.length > 0) {
            const imageIds = matchingMetadata.map(m => m.image_id)
            query = query.in('id', imageIds)
          } else {
            setImages([])
            setHasMore(false)
            setLoading(false)
            return
          }
        } else {
          setImages([])
          setHasMore(false)
          setLoading(false)
          return
        }
      }

      // Apply color filter
      if (colorFilter) {
        const { data: metadata } = await supabase
          .from('image_metadata')
          .select('image_id')
          .eq('user_id', user.id)
          .contains('colors', [colorFilter])

        if (metadata && metadata.length > 0) {
          const imageIds = metadata.map(m => m.image_id)
          query = query.in('id', imageIds)
        } else {
          setImages([])
          setHasMore(false)
          setLoading(false)
          return
        }
      }

      const { data, error } = await query

      if (error) throw error

      // Images are shown through short-lived signed links (the bucket can be private)
      const signedData = await signImages(data || [])

      if (page === 1) {
        const imagesData = signedData || []
        setImages(imagesData)
        imagesRef.current = imagesData // Update ref immediately
      } else {
        setImages(prev => {
          const updated = [...prev, ...(signedData || [])]
          imagesRef.current = updated // Update ref immediately
          return updated
        })
      }

      setHasMore((data || []).length === limit)
    } catch (error) {
      logError('Error loading images', error, { userId: user.id })
    } finally {
      setLoading(false)
    }
  }

  const handleImageUploaded = () => {
    // Simply reload images without messing with page state
    // This ensures metadata is properly loaded with the images
    loadImages()
    loadTotal()
  }

  // Permanently delete an image. Throws when nothing was deleted so the viewer can say so.
  const handleDeleteImage = async (image) => {
    const { filesRemoved } = await deleteImage(image, user.id)
    deletedRef.current += 1
    setImages(prev => {
      const updated = prev.filter(img => img.id !== image.id)
      imagesRef.current = updated
      return updated
    })
    setTotalCount(prev => (prev == null ? prev : Math.max(0, prev - 1)))
    setStartFailedIds(prev => {
      if (!prev.has(image.id)) return prev
      const next = new Set(prev)
      next.delete(image.id)
      return next
    })
    setSelectedImage(null)
    setNotice(filesRemoved
      ? { kind: 'success', text: `Deleted ${image.filename}.` }
      : { kind: 'error', text: `Deleted ${image.filename}, but some of its files could not be removed from storage.` })
  }

  // Ask the backend to analyse an image again. Throws when the request did not go through.
  const handleRetryAnalysis = async (image) => {
    try {
      const status = await retryAnalysis(image, user.id)
      setStartFailedIds(prev => {
        if (!prev.has(image.id)) return prev
        const next = new Set(prev)
        next.delete(image.id)
        return next
      })
      // The backend writes "processing" as soon as it accepts the job; show that now
      // so the polling picks the image up. Any other answer leaves the status as it was.
      if (status === 'processing') {
        setImages(prev => {
          const updated = prev.map(img => {
            if (img.id !== image.id) return img
            const current = img.image_metadata?.[0] || {}
            return { ...img, image_metadata: [{ ...current, ai_processing_status: 'processing', updated_at: new Date().toISOString() }] }
          })
          imagesRef.current = updated
          return updated
        })
      } else {
        setNotice({ kind: 'error', text: 'The server queued the request but could not confirm it started. Try again in a moment.' })
      }
    } catch (error) {
      logError('Error retrying analysis', error, { imageId: image.id })
      setStartFailedIds(prev => new Set(prev).add(image.id))
      throw error
    }
  }

  const handleSearch = (query) => {
    setSearchQuery(query)
    setPage(1)
  }

  const handleColorFilter = (color) => {
    setColorFilter(color === colorFilter ? null : color)
    setPage(1)
  }

  const handleLoadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1)
    }
  }

  const handleFindSimilar = async (imageId) => {
    try {
      const apiUrl = import.meta.env.VITE_API_BASE_URL || ''
      const response = await fetch(`${apiUrl}/api/similar/${imageId}?user_id=${user.id}`, {
        headers: await authHeaders(),
      })
      const { data } = await response.json()
      
      if (data && data.length > 0) {
        const source = imagesRef.current.find(img => img.id === imageId)
        setImages(await signImages(data))
        setPage(1)
        setHasMore(false)
        setSimilarTo(source?.filename || `#${imageId}`)
      }
    } catch (error) {
      logError('Error finding similar images', error, { imageId, userId: user.id })
    }
  }

  // Leave the similar-images view and show the library for the current search/filters again
  const handleBackToLibrary = () => {
    setSimilarTo(null)
    if (page !== 1) setPage(1) // the page change reloads
    else loadImages()
  }

  const handleClearAll = () => {
    const filtersActive = !!(searchQuery || colorFilter)
    setSearchQuery('')
    setColorFilter(null)
    if (page !== 1) setPage(1)
    // Nothing above changes state when only a similar view is showing, so reload explicitly
    if (similarTo && !filtersActive && page === 1) loadImages()
  }

  const handleExportResults = async () => {
    if (images.length === 0) {
      setNotice({ kind: 'error', text: 'There are no images to export.' })
      return
    }

    setExporting(true)

    try {
      // Fetch ALL matching images (not just current page)
      let query = supabase
        .from('images')
        .select('*, image_metadata(*)')
        .eq('user_id', user.id)
        .order('uploaded_at', { ascending: false })

      // Apply search filter if active
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase()
        const { data: metadata } = await supabase
          .from('image_metadata')
          .select('image_id, tags, description')
          .eq('user_id', user.id)

        if (metadata && metadata.length > 0) {
          const matchingMetadata = metadata.filter(meta => {
            const tagMatch = meta.tags && meta.tags.some(tag => 
              tag.toLowerCase().includes(searchLower)
            )
            const descMatch = meta.description && 
              meta.description.toLowerCase().includes(searchLower)
            return tagMatch || descMatch
          })

          if (matchingMetadata.length > 0) {
            const imageIds = matchingMetadata.map(m => m.image_id)
            query = query.in('id', imageIds)
          } else {
            // No matches - export empty result
            query = query.eq('id', -1) // Force no results
          }
        }
      }

      // Apply color filter if active
      if (colorFilter) {
        const { data: metadata } = await supabase
          .from('image_metadata')
          .select('image_id')
          .eq('user_id', user.id)
          .contains('colors', [colorFilter])

        if (metadata && metadata.length > 0) {
          const imageIds = metadata.map(m => m.image_id)
          query = query.in('id', imageIds)
        } else {
          // No matches - export empty result
          query = query.eq('id', -1) // Force no results
        }
      }

      // Fetch all matching images
      const { data: allImages, error } = await query

      if (error) throw error

      const imagesToExport = allImages || []

      // Prepare export data
      const exportData = {
        exportedAt: new Date().toISOString(),
        totalImages: imagesToExport.length,
        searchQuery: searchQuery || null,
        colorFilter: colorFilter || null,
        exportInfo: {
          filtered: !!(searchQuery || colorFilter),
          currentPageDisplayed: images.length,
          totalMatchingResults: imagesToExport.length
        },
        images: imagesToExport.map(img => ({
          id: img.id,
          filename: img.filename,
          // Storage paths (stable). Links are short-lived or private, so they are not exported.
          original_path: storagePath(img.original_path) ?? img.original_path,
          thumbnail_path: storagePath(img.thumbnail_path) ?? img.thumbnail_path,
          uploaded_at: img.uploaded_at,
          metadata: img.image_metadata?.[0] ? {
            description: img.image_metadata[0].description,
            tags: img.image_metadata[0].tags,
            colors: img.image_metadata[0].colors,
            ai_processing_status: img.image_metadata[0].ai_processing_status,
            created_at: img.image_metadata[0].created_at,
            updated_at: img.image_metadata[0].updated_at
          } : null
        }))
      }

      // Create JSON blob
      const jsonString = JSON.stringify(exportData, null, 2)
      const blob = new Blob([jsonString], { type: 'application/json' })
      const url = window.URL.createObjectURL(blob)

      // Create download link
      const link = document.createElement('a')
      link.href = url
      
      // Generate filename with timestamp
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      const filterPrefix = searchQuery ? `search-${searchQuery.replace(/[^a-z0-9]/gi, '-')}-` : 
                          colorFilter ? `color-${colorFilter.replace('#', '')}-` : 
                          'all-'
      const filename = `image-gallery-export-${filterPrefix}${timestamp}.json`
      link.download = filename
      
      document.body.appendChild(link)
      link.click()
      
      // Cleanup
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      logError('Error exporting results', error, { userId: user.id })
      setNotice({ kind: 'error', text: `Failed to export results: ${error.message || 'Please try again.'}` })
    } finally {
      setExporting(false)
    }
  }



  // ---- Derived view data (presentation only) ----
  const statusOf = (img) => img.image_metadata?.[0]?.ai_processing_status
  const processingCount = images.filter(img => statusOf(img) === 'processing').length
  const awaitingCount = images.filter(img => statusOf(img) === 'pending').length

  // Most common dominant colors among the images currently loaded
  const colorsInView = (() => {
    const freq = new Map()
    images.forEach(img => (img.image_metadata?.[0]?.colors || []).forEach(c => freq.set(c, (freq.get(c) || 0) + 1)))
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c]) => c)
    if (colorFilter && !top.includes(colorFilter)) top.unshift(colorFilter)
    return top
  })()

  const filtered = !!(searchQuery || colorFilter || similarTo)
  const libraryEmpty = !loading && images.length === 0 && !filtered && (totalCount === 0 || totalCount === null)
  const uploadVisible = uploadOpen || uploading || libraryEmpty

  const selectedIndex = selectedImage ? images.findIndex(img => img.id === selectedImage.id) : -1
  const handleNavigate = (delta) => {
    if (selectedIndex < 0 || images.length < 2) return
    setSelectedImage(images[(selectedIndex + delta + images.length) % images.length])
  }

  const handleUploadClick = () => {
    setUploadOpen(true)
    uploaderRef.current?.openPicker()
  }

  const handleDroppedFiles = (files) => {
    setUploadOpen(true)
    uploaderRef.current?.addFiles(files)
  }

  return (
    <div className="workspace min-h-screen">
      <AppBar user={user} onUploadClick={handleUploadClick} uploading={uploading} />
      <DropOverlay onFiles={handleDroppedFiles} />

      <main className="mx-auto max-w-[1600px] px-4 pb-24 sm:px-8">
        <LibraryHeader
          shown={images.length}
          total={totalCount}
          processing={processingCount}
          awaiting={awaitingCount}
          searchQuery={searchQuery}
          onSearch={handleSearch}
          colorFilter={colorFilter}
          onColorClick={handleColorFilter}
          colorsInView={colorsInView}
          similarTo={similarTo}
          onBackToLibrary={handleBackToLibrary}
          onClearAll={handleClearAll}
          onExport={handleExportResults}
          exporting={exporting}
          canExport={images.length > 0}
        />

        {/* Upload (stays mounted so queued uploads keep running while hidden) */}
        <div className={uploadVisible ? 'mt-8' : 'hidden'}>
          {uploadVisible && !libraryEmpty && !uploading && (
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                className="font-mono text-[11px] uppercase tracking-wider text-wk-dim hover:text-wk-text"
              >
                Hide upload
              </button>
            </div>
          )}
          <ImageUpload
            ref={uploaderRef}
            user={user}
            large={libraryEmpty}
            onUploadComplete={handleImageUploaded}
            onUploadStart={() => setUploadOpen(true)}
            onBusyChange={setUploading}
            onAnalysisStartFailed={(id) => setStartFailedIds(prev => new Set(prev).add(id))}
          />
        </div>

        <div className="mt-10">
          {loading && images.length === 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6" aria-busy="true" aria-label="Loading images">
              {[...Array(12)].map((_, i) => (
                <div key={i}>
                  <div className="wk-shimmer aspect-square border border-wk-line bg-wk-raise" style={{ animationDelay: `${i * 80}ms` }} />
                  <div className="wk-shimmer mt-2 h-2 w-2/3 bg-wk-line" />
                </div>
              ))}
            </div>
          ) : libraryEmpty ? (
            <EmptyLibrary />
          ) : images.length === 0 ? (
            <NoResults searchQuery={searchQuery} colorFilter={colorFilter} onClearAll={handleClearAll} />
          ) : (
            <>
              <ImageGrid
                images={images}
                onImageClick={setSelectedImage}
                onColorClick={handleColorFilter}
                onFindSimilar={handleFindSimilar}
                selectedColor={colorFilter}
                startFailedIds={startFailedIds}
              />
              {hasMore && (
                <div className="mt-14 flex flex-col items-center gap-3 border-t border-wk-line pt-8">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-wk-dim">
                    {totalCount != null && !filtered ? `Showing ${images.length} of ${totalCount}` : `${images.length} shown`}
                  </p>
                  <button
                    onClick={handleLoadMore}
                    disabled={loading}
                    className="border border-wk-line px-8 py-3 font-mono text-xs uppercase tracking-[0.16em] transition hover:border-wk-accent disabled:opacity-50"
                  >
                    {loading ? 'Loading...' : 'Load More'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Image viewer */}
      {selectedImage && (
        <ImageModal
          key={selectedImage.id}
          image={images.find(img => img.id === selectedImage.id) || selectedImage}
          user={user}
          onClose={() => setSelectedImage(null)}
          onFindSimilar={handleFindSimilar}
          onMetadataUpdate={updateImageMetadata}
          onDelete={handleDeleteImage}
          onRetryAnalysis={handleRetryAnalysis}
          onSelectImage={setSelectedImage}
          onColorClick={(color) => {
            handleColorFilter(color)
            setSelectedImage(null)
          }}
          onNavigate={selectedIndex >= 0 ? handleNavigate : undefined}
          position={selectedIndex >= 0 ? { index: selectedIndex, total: images.length } : undefined}
          startFailed={startFailedIds.has(selectedImage.id)}
        />
      )}

      <Toast notice={notice} onDismiss={() => setNotice(null)} />
    </div>
  )
}
