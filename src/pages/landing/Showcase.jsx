import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { ARTWORKS, SWATCHES, Artwork, matchesQuery } from './artworks'
import { Label, Reveal } from './ui'

const SUGGESTIONS = ['sunset', 'water', 'shadow', 'light', 'tree', 'architecture']

function Highlight({ text, query }) {
  const q = query.trim()
  if (!q) return text
  const i = text.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return text
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-signal/30 px-0.5 text-lp-text">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  )
}

export default function Showcase() {
  const [query, setQuery] = useState('')
  const [color, setColor] = useState(null)
  const [selectedId, setSelectedId] = useState(ARTWORKS[0].id)

  // Same rules as the real gallery: text match on tags/description, AND an exact dominant-color match.
  const results = useMemo(
    () => ARTWORKS.filter((a) => matchesQuery(a, query) && (!color || a.colors.includes(color))),
    [query, color],
  )
  const current = results.find((a) => a.id === selectedId) ?? results[0] ?? null
  const filtered = query.trim() || color
  const toggleColor = (hex) => setColor((c) => (c === hex ? null : hex))
  const clearAll = () => {
    setQuery('')
    setColor(null)
  }

  return (
    <section id="showcase" className="border-t border-lp-line bg-lp-raise/40">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <Reveal>
          <Label className="text-signal">Try it</Label>
          <h2 className="mt-5 max-w-3xl font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] tracking-[-0.01em]">
            A sample library, searchable the way yours would be.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-lp-dim">
            Search matches the words in each image&rsquo;s description and tags, and the swatches keep only images that
            share a dominant color. That is how the gallery works today.
          </p>
          <p className="mt-5 inline-flex items-start gap-3 border border-lp-line bg-lp-bg px-3.5 py-2.5 text-xs leading-relaxed text-lp-dim">
            <span className="mt-px shrink-0 bg-signal px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-lp-bg">
              Sample data
            </span>
            These twelve artworks and their captions were made for this page. Nothing here is real user data, and
            nothing you do is saved.
          </p>
        </Reveal>

        <Reveal className="mt-12" delay={80}>
          {/* Controls */}
          <div className="space-y-5">
            <form onSubmit={(e) => e.preventDefault()} role="search" className="relative">
              <label htmlFor="lp-search" className="sr-only">
                Search the sample library by tags or description
              </label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-lp-dim" />
              <input
                id="lp-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by tags or description..."
                autoComplete="off"
                className="w-full border border-lp-line bg-lp-bg py-3.5 pl-11 pr-11 font-mono text-sm text-lp-text placeholder-lp-dim/70 transition focus:border-signal"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-lp-dim hover:text-lp-text"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Label className="mr-1">Try</Label>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setQuery(query === s ? '' : s)}
                    aria-pressed={query === s}
                    className={`border px-2.5 py-1 font-mono text-xs transition ${
                      query === s
                        ? 'border-signal bg-signal text-lp-bg'
                        : 'border-lp-line text-lp-text hover:border-lp-dim'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <Label className="mr-1">Color</Label>
                {SWATCHES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleColor(s.hex)}
                    aria-pressed={color === s.hex}
                    aria-label={`Filter by dominant color ${s.id} ${s.hex}`}
                    title={s.hex}
                    className={`h-6 w-6 border transition ${
                      color === s.hex ? 'scale-110 border-signal ring-2 ring-signal/60 ring-offset-2 ring-offset-lp-raise' : 'border-white/25 hover:scale-110'
                    }`}
                    style={{ background: s.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-b border-lp-line pb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-lp-dim" aria-live="polite">
            <span>
              {results.length} of {ARTWORKS.length} sample images
            </span>
            {filtered && (
              <button type="button" onClick={clearAll} className="text-signal underline underline-offset-4 hover:text-[#f0b458]">
                Clear filters
              </button>
            )}
          </div>

          {/* Library + inspector */}
          <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
            <div>
              {results.length === 0 ? (
                <div className="flex min-h-[18rem] flex-col items-center justify-center border border-dashed border-lp-line px-6 text-center">
                  <p className="font-display text-3xl">Nothing in the samples matches.</p>
                  <p className="mt-2 max-w-sm text-sm text-lp-dim">
                    Search only looks at the words in descriptions and tags. Try one of the suggestions, or clear the
                    filters.
                  </p>
                  <button type="button" onClick={clearAll} className="mt-5 border border-lp-line px-4 py-2 font-mono text-xs uppercase tracking-wider hover:border-signal">
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="columns-2 gap-3 sm:columns-3">
                  {results.map((a) => {
                    const active = current && current.id === a.id
                    return (
                      <div
                        key={a.id}
                        className={`lp-pop group relative mb-3 break-inside-avoid overflow-hidden border ${
                          active ? 'border-signal' : 'border-lp-line'
                        }`}
                        style={{ aspectRatio: a.ratio }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(a.id)}
                          aria-label={`Inspect ${a.file}: ${a.caption}`}
                          aria-pressed={active}
                          className="absolute inset-0 block h-full w-full"
                        >
                          <Artwork art={a} label={false} />
                          <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap gap-1 bg-gradient-to-t from-black/80 to-transparent p-2 pt-8 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                            {a.tags.slice(0, 3).map((t) => (
                              <span key={t} className="bg-white/15 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                {t}
                              </span>
                            ))}
                          </span>
                        </button>
                        <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                          {a.colors.map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => toggleColor(c)}
                              aria-label={`Filter by color ${c}`}
                              title={c}
                              className={`h-4 w-4 border ${color === c ? 'border-signal ring-1 ring-signal' : 'border-white/70'}`}
                              style={{ background: c }}
                            />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <aside className="self-start border border-lp-line bg-lp-bg lg:sticky lg:top-20" aria-label="Selected image details">
              {current ? (
                <div key={current.id} className="lp-pop">
                  <div className="lp-ticks relative overflow-hidden" style={{ aspectRatio: '4 / 3' }}>
                    <Artwork art={current} />
                  </div>
                  <div className="space-y-5 p-5">
                    <div className="flex items-center justify-between">
                      <Label>{current.file}.jpg</Label>
                      <Label className="text-signal">Sample</Label>
                    </div>
                    <div>
                      <Label>Description</Label>
                      <p className="mt-1.5 font-display text-2xl leading-snug">
                        <Highlight text={current.caption} query={query} />
                      </p>
                    </div>
                    <div>
                      <Label>Tags</Label>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {current.tags.map((t) => (
                          <span key={t} className="border border-lp-line px-2 py-1 font-mono text-xs text-signal">
                            <Highlight text={t} query={query} />
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <Label>Dominant colors</Label>
                      <div className="mt-2 flex flex-wrap gap-3">
                        {current.colors.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => toggleColor(c)}
                            aria-pressed={color === c}
                            className={`flex items-center gap-2 border px-2 py-1 font-mono text-xs transition ${
                              color === c ? 'border-signal text-lp-text' : 'border-lp-line text-lp-dim hover:border-lp-dim'
                            }`}
                          >
                            <span className="h-4 w-4 border border-white/20" style={{ background: c }} />
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center font-mono text-xs uppercase tracking-wider text-lp-dim">
                  No image selected
                </div>
              )}
            </aside>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
