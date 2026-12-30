import { Search } from 'lucide-react'
import { analysisState, STATE_LABEL, STATE_HINT } from './workspace/status'

const dimOnIdle =
  'opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'

function StatusMark({ state, tagCount }) {
  if (state === 'processing') {
    return (
      <span className="flex items-center gap-1.5 text-wk-accent" title={STATE_HINT.processing}>
        <span className="h-1.5 w-1.5 animate-pulse bg-wk-accent" />
        {STATE_LABEL.processing}
      </span>
    )
  }
  if (state === 'pending' || state === 'notStarted') {
    return (
      <span className="flex items-center gap-1.5 text-wk-dim" title={STATE_HINT[state]}>
        <span className="h-1.5 w-1.5 border border-wk-dim" />
        {STATE_LABEL[state]}
      </span>
    )
  }
  if (state === 'failed') {
    return (
      <span className="text-wk-danger" title={STATE_HINT.failed}>
        {STATE_LABEL.failed}
      </span>
    )
  }
  return <span className="text-wk-dim">{tagCount > 0 ? `${tagCount} ${tagCount === 1 ? 'tag' : 'tags'}` : ''}</span>
}

export default function ImageGrid({ images, onImageClick, onColorClick, onFindSimilar, selectedColor, startFailedIds }) {
  // Note: ImageGrid no longer needs to poll - parent Gallery component handles it
  // This component just displays the images with their current status

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
      {images.map((image) => {
        // Get metadata - handle both array and direct object
        const metadataArray = image.image_metadata || []
        const metadata = Array.isArray(metadataArray) && metadataArray.length > 0
          ? metadataArray[0]
          : null

        const state = analysisState(image, startFailedIds?.has(image.id))
        const tagCount = metadata?.tags?.length || 0

        const open = () => onImageClick(image)

        return (
          <figure key={image.id} className="group min-w-0">
            <div
              role="button"
              tabIndex={0}
              aria-label={`Open ${image.filename}`}
              onClick={open}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  open()
                }
              }}
              className="relative aspect-square cursor-pointer overflow-hidden border border-wk-line bg-wk-mount transition-colors duration-300 group-hover:border-wk-accent"
            >
              <img
                src={image.thumbnail_path || image.original_path}
                alt={image.filename}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />

              {/* Active analysis: only when the backend says it is processing */}
              {state === 'processing' && (
                <>
                  <div className="absolute inset-0 bg-black/30" />
                  <div className="lp-scan lp-scan-loop" />
                </>
              )}

              {/* Tags preview */}
              {metadata && metadata.tags && metadata.tags.length > 0 && (
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent p-2.5 pt-10 opacity-0 transition-opacity group-hover:opacity-100">
                  <div className="flex flex-wrap gap-1">
                    {metadata.tags.slice(0, 3).map((tag, idx) => (
                      <span key={idx} className="bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-[#ece6da]">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Color indicators */}
              {metadata && metadata.colors && metadata.colors.length > 0 && (
                <div className={`absolute right-2 top-2 flex gap-1 ${dimOnIdle}`}>
                  {metadata.colors.slice(0, 3).map((color, idx) => (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation()
                        onColorClick(color)
                      }}
                      className={`h-4 w-4 border ${
                        selectedColor === color ? 'border-white ring-2 ring-[#e8a33d]' : 'border-white/70'
                      }`}
                      style={{ backgroundColor: color }}
                      title={`Filter by ${color}`}
                      aria-label={`Filter by ${color}`}
                    />
                  ))}
                </div>
              )}

              {/* Find similar button */}
              {metadata && metadata.tags && metadata.tags.length > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onFindSimilar(image.id)
                  }}
                  className={`absolute left-2 top-2 flex items-center gap-1.5 bg-black/75 px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#ece6da] hover:bg-[#e8a33d] hover:text-[#0e0d0c] ${dimOnIdle}`}
                >
                  <Search className="h-3 w-3" />
                  <span>Similar</span>
                </button>
              )}
            </div>

            <figcaption className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
              <span className="min-w-0 truncate text-wk-text/80" title={image.filename}>
                {image.filename}
              </span>
              <span className="shrink-0">
                <StatusMark state={state} tagCount={tagCount} />
              </span>
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
