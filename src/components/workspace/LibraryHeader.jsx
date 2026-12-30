import { Download, X, ArrowLeft } from 'lucide-react'
import SearchBar from '../SearchBar'
import { WkLabel } from './ui'

function Chip({ label, value, swatch, onRemove, removeLabel }) {
  return (
    <span className="inline-flex items-center gap-2 border border-wk-line bg-wk-raise py-1 pl-3 pr-1 font-mono text-xs">
      <span className="text-wk-dim">{label}</span>
      {swatch && <span className="h-3.5 w-3.5 border border-white/25" style={{ background: swatch }} />}
      <span className="max-w-[16rem] truncate text-wk-text">{value}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="p-1.5 text-wk-dim transition hover:text-wk-text"
      >
        <X className="h-3 w-3" />
      </button>
    </span>
  )
}

export default function LibraryHeader({
  shown,
  total,
  processing,
  awaiting,
  searchQuery,
  onSearch,
  colorFilter,
  onColorClick,
  colorsInView,
  similarTo,
  onBackToLibrary,
  onClearAll,
  onExport,
  exporting,
  canExport,
}) {
  const filtered = !!(searchQuery || colorFilter || similarTo)
  const chips = [searchQuery, colorFilter, similarTo].filter(Boolean).length

  let count
  if (total == null) count = `${shown} ${shown === 1 ? 'image' : 'images'} shown`
  else if (filtered) count = `${shown} shown · ${total} in archive`
  else count = `Showing ${shown} of ${total}`

  return (
    <section aria-label="Library" className="pb-2 pt-8 sm:pt-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <WkLabel className="!text-wk-accent">Library</WkLabel>
          <h1 className="mt-3 font-display text-[clamp(2.6rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.01em]">
            Your archive.
          </h1>
          <p className="mt-4 font-mono text-xs text-wk-dim" aria-live="polite">
            <span>{count}</span>
            {processing > 0 && (
              <span className="text-wk-accent">
                {' '}
                · {processing} being analysed
              </span>
            )}
            {awaiting > 0 && (
              <span>
                {' '}
                · {awaiting} awaiting analysis
              </span>
            )}
          </p>
        </div>

        {canExport && (
          <button
            type="button"
            onClick={onExport}
            disabled={exporting}
            title="Export all matching search results as JSON"
            className="flex items-center gap-2 border border-wk-line px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em] text-wk-text transition hover:border-wk-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">{exporting ? 'Exporting...' : 'Export JSON'}</span>
            <span className="sm:hidden">{exporting ? '...' : 'Export'}</span>
          </button>
        )}
      </div>

      <div className="mt-8">
        <SearchBar onSearch={onSearch} value={searchQuery} />
      </div>

      {colorsInView.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <WkLabel>Colors in view</WkLabel>
          <div className="flex flex-wrap items-center gap-2">
            {colorsInView.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onColorClick(c)}
                aria-pressed={colorFilter === c}
                aria-label={`Filter by color ${c}`}
                title={c}
                className={`h-6 w-6 border transition ${
                  colorFilter === c
                    ? 'scale-110 border-wk-accent ring-2 ring-wk-accent/60 ring-offset-2 ring-offset-wk-bg'
                    : 'border-wk-text/25 hover:scale-110'
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </div>
      )}

      {chips > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
          {similarTo && (
            <Chip label="Similar to" value={similarTo} onRemove={onBackToLibrary} removeLabel="Back to library" />
          )}
          {searchQuery && <Chip label="Search" value={`“${searchQuery}”`} onRemove={() => onSearch('')} removeLabel="Clear search" />}
          {colorFilter && (
            <Chip label="Color" value={colorFilter} swatch={colorFilter} onRemove={() => onColorClick(colorFilter)} removeLabel="Clear color filter" />
          )}
          {similarTo && (
            <button
              type="button"
              onClick={onBackToLibrary}
              className="ml-1 inline-flex items-center gap-1.5 bg-signal px-3 py-1.5 font-mono text-xs font-medium uppercase tracking-wider text-[#0e0d0c] transition hover:bg-[#f0b458]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to library
            </button>
          )}
          <button
            type="button"
            onClick={onClearAll}
            className="ml-1 font-mono text-xs uppercase tracking-wider text-wk-accent underline underline-offset-4 hover:opacity-80"
          >
            Clear all
          </button>
        </div>
      )}
    </section>
  )
}
