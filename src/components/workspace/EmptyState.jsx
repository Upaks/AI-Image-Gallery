import { WkLabel } from './ui'

const STEPS = [
  ['01', 'Upload', 'Add JPEG or PNG images.'],
  ['02', 'Understand', 'AI writes a description, tags and dominant colors for each one.'],
  ['03', 'Discover', 'Search the words in descriptions and tags, or filter by color.'],
]

/** Shown under the large upload panel when the archive has no images yet. */
export function EmptyLibrary() {
  return (
    <div className="mt-12 border-t border-wk-line pt-8">
      <WkLabel>What happens next</WkLabel>
      <ol className="mt-5 grid gap-8 sm:grid-cols-3">
        {STEPS.map(([n, title, text]) => (
          <li key={n}>
            <span className="font-display text-5xl leading-none text-wk-accent">{n}</span>
            <p className="mt-3 font-mono text-xs uppercase tracking-[0.16em]">{title}</p>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-wk-dim">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Search or filters (or a similar-images view) returned nothing. */
export function NoResults({ searchQuery, colorFilter, onClearAll }) {
  return (
    <div className="flex min-h-[20rem] flex-col items-center justify-center border border-dashed border-wk-line px-6 py-12 text-center">
      <WkLabel>0 results</WkLabel>
      <p className="mt-4 font-display text-4xl leading-tight sm:text-5xl">Nothing matches.</p>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-wk-dim">
        {searchQuery && colorFilter
          ? `No image has both “${searchQuery}” in its description or tags and the color ${colorFilter}.`
          : searchQuery
            ? `Search looks for “${searchQuery}” in each image’s description and tags. It matches the text itself, so try a shorter or different word.`
            : colorFilter
              ? `No image lists ${colorFilter} among its dominant colors. Color filters match the exact color.`
              : 'There is nothing to show here.'}
      </p>
      <button
        type="button"
        onClick={onClearAll}
        className="mt-6 border border-wk-line px-5 py-2.5 font-mono text-xs uppercase tracking-[0.14em] transition hover:border-wk-accent"
      >
        Clear all filters
      </button>
    </div>
  )
}
