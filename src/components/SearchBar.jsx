import { useState, useEffect } from 'react'
import { Search, X } from 'lucide-react'

// `value` is the currently applied search (owned by the Gallery) so that clearing it
// elsewhere (filter chips, "Clear all") also resets this field.
export default function SearchBar({ onSearch, value = '' }) {
  const [query, setQuery] = useState(value)

  useEffect(() => {
    setQuery(value)
  }, [value])

  const handleSubmit = (e) => {
    e.preventDefault()
    onSearch(query)
  }

  const handleClear = () => {
    setQuery('')
    onSearch('')
  }

  return (
    <form onSubmit={handleSubmit} role="search" className="relative">
      <label htmlFor="wk-search" className="sr-only">
        Search by tags or description
      </label>
      <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-wk-dim" />
      <input
        id="wk-search"
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search by tags or description..."
        autoComplete="off"
        className="block w-full border border-wk-line bg-wk-raise py-4 pl-12 pr-28 font-mono text-sm text-wk-text placeholder-wk-dim/70 transition focus:border-wk-accent"
      />
      <div className="absolute inset-y-0 right-3 flex items-center gap-2">
        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="p-1.5 text-wk-dim transition hover:text-wk-text"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="border border-wk-line px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-wk-dim transition hover:border-wk-accent hover:text-wk-text"
        >
          Search ↵
        </button>
      </div>
    </form>
  )
}
