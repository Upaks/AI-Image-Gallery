import { ARTWORKS, Artwork, getArtwork, matchesQuery } from './artworks'
import { Label, Reveal } from './ui'

const UPLOAD_SET = ['monolith', 'tidal', 'still-life', 'ridges', 'pine-light', 'lagoon'].map(getArtwork)
const UNDERSTOOD = getArtwork('arches')
const DEMO_QUERY = 'water'
const DEMO_RESULTS = ARTWORKS.filter((a) => matchesQuery(a, DEMO_QUERY))

function Stage({ n, title, label, children, visual, flip }) {
  return (
    <div className="grid items-center gap-8 py-14 sm:py-20 md:grid-cols-12 md:gap-10 lg:gap-16">
      <Reveal className={`md:col-span-5 ${flip ? 'md:order-2' : ''}`}>
        <div className="flex items-baseline gap-4">
          <span className="font-display text-7xl leading-none text-signal sm:text-8xl">{n}</span>
          <Label>{label}</Label>
        </div>
        <h3 className="mt-5 font-display text-4xl leading-tight sm:text-5xl">{title}</h3>
        <p className="mt-4 max-w-md text-base leading-relaxed text-lp-dim">{children}</p>
      </Reveal>
      <Reveal delay={120} className={`md:col-span-7 ${flip ? 'md:order-1' : ''}`}>
        {visual}
      </Reveal>
    </div>
  )
}

export default function HowItWorks() {
  return (
    <section id="how" className="border-t border-lp-line">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <Reveal>
          <Label className="text-signal">How it works</Label>
          <h2 className="mt-5 max-w-3xl font-display text-[clamp(2.4rem,5vw,4.4rem)] leading-[1] tracking-[-0.01em]">
            Three steps from a folder of files to a library you can query.
          </h2>
        </Reveal>

        <div className="mt-6 divide-y divide-lp-line">
          {/* 01 Upload */}
          <Stage
            n="01"
            label="Upload"
            title="Bring your collection together."
            visual={
              <div className="border border-dashed border-lp-line bg-lp-raise/60 p-4 sm:p-6">
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  {UPLOAD_SET.map((a) => (
                    <figure key={a.id}>
                      <div className="aspect-[4/3] overflow-hidden border border-lp-line">
                        <Artwork art={a} label={false} />
                      </div>
                      <figcaption className="mt-1.5 flex justify-between font-mono text-[10px] uppercase tracking-wider text-lp-dim">
                        <span>{a.file}</span>
                        <span className="text-signal">queued</span>
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.16em] text-lp-dim">
                  {UPLOAD_SET.length} files &middot; sample
                </p>
              </div>
            }
          >
            Add the images you already have. Each one is added to your own library, ready to be analysed the
            moment it lands.
          </Stage>

          {/* 02 Understand */}
          <Stage
            n="02"
            label="Understand"
            flip
            title="AI reads every image."
            visual={
              <div className="grid items-stretch gap-4 sm:grid-cols-5">
                <div className="lp-ticks relative aspect-[4/5] overflow-hidden border border-lp-line sm:col-span-2">
                  <Artwork art={UNDERSTOOD} />
                </div>
                <div className="flex flex-col justify-between border border-lp-line bg-lp-raise p-4 sm:col-span-3 sm:p-6">
                  <div>
                    <Label>Description</Label>
                    <p className="mt-2 font-display text-2xl leading-snug sm:text-3xl">{UNDERSTOOD.caption}</p>
                  </div>
                  <div className="mt-6">
                    <Label>Tags</Label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {UNDERSTOOD.tags.map((t) => (
                        <span key={t} className="border border-lp-line px-2 py-1 font-mono text-xs text-signal">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="mt-6">
                    <Label>Dominant colors</Label>
                    <div className="mt-2 flex flex-wrap gap-4">
                      {UNDERSTOOD.colors.map((c) => (
                        <span key={c} className="flex items-center gap-2 font-mono text-xs text-lp-dim">
                          <span className="h-5 w-5 border border-white/20" style={{ background: c }} />
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            }
          >
            A description, a set of tags and the dominant colors are generated automatically for each image, so
            nothing needs to be labelled by hand.
          </Stage>

          {/* 03 Discover */}
          <Stage
            n="03"
            label="Discover"
            title="Search the words, filter by color."
            visual={
              <div className="border border-lp-line bg-lp-raise p-4 sm:p-6">
                <div className="flex items-center gap-3 border border-lp-line bg-lp-bg px-4 py-3">
                  <span className="font-mono text-xs text-lp-dim">Search</span>
                  <span className="font-mono text-sm text-lp-text">
                    {DEMO_QUERY}
                    <span className="lp-caret ml-0.5" />
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-lp-dim">
                    {DEMO_RESULTS.length} of {ARTWORKS.length}
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  {DEMO_RESULTS.map((a) => (
                    <figure key={a.id}>
                      <div className="aspect-[4/3] overflow-hidden border border-lp-line">
                        <Artwork art={a} />
                      </div>
                      <figcaption className="mt-2 text-xs leading-snug text-lp-dim">{a.caption}</figcaption>
                    </figure>
                  ))}
                </div>
                <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-lp-dim">
                  Matches text in descriptions and tags &middot; sample data
                </p>
              </div>
            }
          >
            Type a word and the library narrows to images whose description or tags contain it. Click a color to keep
            only the images that share it.
          </Stage>
        </div>
      </div>
    </section>
  )
}
