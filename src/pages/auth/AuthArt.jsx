import { Artwork, getArtwork } from '../landing/artworks'
import { Label } from '../landing/ui'

const ARCHES = getArtwork('arches')
const TIDAL = getArtwork('tidal')
const ISLAND = getArtwork('floating-island')

/** Sign in: one image being read, framed like the landing hero. */
export function SignInArt() {
  return (
    <div className="flex h-full flex-col justify-between p-10 xl:p-14">
      <Label>Archive &middot; sample</Label>

      <div className="relative mx-auto aspect-[5/6] w-full max-w-[500px]">
        <div className="absolute bottom-[10%] left-0 w-[42%] overflow-hidden border border-lp-line" style={{ aspectRatio: TIDAL.ratio }}>
          <Artwork art={TIDAL} label={false} />
        </div>
        <div className="absolute right-0 top-[16%] w-[28%] overflow-hidden border border-lp-line" style={{ aspectRatio: ISLAND.ratio }}>
          <Artwork art={ISLAND} label={false} />
        </div>
        <div className="lp-ticks absolute left-[14%] top-[2%] z-10 w-[58%] overflow-hidden border border-lp-line" style={{ aspectRatio: ARCHES.ratio }}>
          <Artwork art={ARCHES} label={false} />
          <div className="lp-scan lp-scan-loop" />
          <span className="absolute left-2.5 top-2.5 z-10 bg-black/65 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider">
            {ARCHES.file}.jpg
          </span>
        </div>
        <div className="absolute bottom-0 right-0 z-20 w-[62%] border border-lp-line bg-lp-bg p-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]">
          <Label className="!text-[10px]">Description</Label>
          <p className="mt-2 text-[13px] leading-snug">{ARCHES.caption}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ARCHES.tags.slice(0, 4).map((t) => (
              <span key={t} className="border border-lp-line px-1.5 py-0.5 font-mono text-[10px] text-signal">
                {t}
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            {ARCHES.colors.map((c) => (
              <span key={c} className="h-3 w-3 border border-white/20" style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>

      <p className="max-w-sm font-display text-3xl leading-tight xl:text-4xl">
        Your images, described and <em className="italic">ready to search.</em>
      </p>
    </div>
  )
}

const COLUMNS = [
  { offset: 'mt-0', ids: ['dune-sun', 'tidal'] },
  { offset: 'mt-12', ids: ['ridges', 'pine-light'] },
  { offset: 'mt-5', ids: ['lagoon', 'arches'] },
].map((c) => ({ ...c, items: c.ids.map(getArtwork) }))

const STEPS = [
  ['01', 'Upload', 'add your images'],
  ['02', 'Understand', 'description, tags, colors'],
  ['03', 'Discover', 'search and filter'],
]

/** Sign up: a contact sheet of the archive you are about to start. */
export function SignUpArt() {
  return (
    <div className="flex h-full flex-col justify-between p-10 xl:p-14">
      <Label>Contact sheet &middot; sample</Label>

      <div className="mx-auto grid w-full max-w-[520px] grid-cols-3 gap-3">
        {COLUMNS.map((col) => (
          <div key={col.ids[0]} className={`flex flex-col gap-3 ${col.offset}`}>
            {col.items.map((a) => (
              <figure key={a.id}>
                <div className="overflow-hidden border border-lp-line" style={{ aspectRatio: a.ratio }}>
                  <Artwork art={a} label={false} />
                </div>
                <figcaption className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-lp-dim">{a.file}</figcaption>
              </figure>
            ))}
          </div>
        ))}
      </div>

      <div>
        <p className="font-display text-3xl leading-tight xl:text-4xl">
          Start a library that <em className="italic">understands</em> itself.
        </p>
        <ol className="mt-6 grid grid-cols-3 gap-4 border-t border-lp-line pt-5">
          {STEPS.map(([n, t, d]) => (
            <li key={n}>
              <span className="font-mono text-[11px] text-signal">{n}</span>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em]">{t}</p>
              <p className="mt-1 text-xs text-lp-dim">{d}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
