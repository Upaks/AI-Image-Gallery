import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Artwork, getArtwork } from './artworks'
import { Label, usePrefersReducedMotion } from './ui'

// The pieces that take turns being "analysed" in the hero.
const SEQUENCE = ['dune-sun', 'arches', 'ridges'].map(getArtwork)
const SIDE_A = getArtwork('tidal')
const SIDE_B = getArtwork('floating-island')

/**
 * Plays a loop that mirrors the real pipeline: scan -> description -> tags ->
 * colours. With reduced motion it simply shows the finished result.
 */
function useAnalysisLoop(reduced) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState(reduced ? 'hold' : 'scan')
  const [chars, setChars] = useState(0)
  const [tags, setTags] = useState(0)
  const art = SEQUENCE[index]
  const tagCount = Math.min(4, art.tags.length)

  useEffect(() => {
    if (reduced) {
      setPhase('hold')
      setChars(Infinity)
      setTags(tagCount)
    }
  }, [reduced, tagCount])

  useEffect(() => {
    if (reduced) return undefined
    let timer
    if (phase === 'scan') {
      timer = setTimeout(() => setPhase('type'), 2300)
    } else if (phase === 'type') {
      timer = setInterval(() => setChars((c) => c + 1), 26)
    } else if (phase === 'tags') {
      timer = setInterval(() => setTags((n) => n + 1), 320)
    } else if (phase === 'hold') {
      timer = setTimeout(() => {
        setIndex((i) => (i + 1) % SEQUENCE.length)
        setChars(0)
        setTags(0)
        setPhase('scan')
      }, 4600)
    }
    return () => {
      clearTimeout(timer)
      clearInterval(timer)
    }
  }, [phase, reduced, index])

  useEffect(() => {
    if (!reduced && phase === 'type' && chars >= art.caption.length) setPhase('tags')
  }, [chars, phase, art, reduced])

  useEffect(() => {
    if (!reduced && phase === 'tags' && tags >= tagCount) setPhase('hold')
  }, [tags, phase, tagCount, reduced])

  return { art, phase, chars, tags, tagCount }
}

export default function Hero() {
  const reduced = usePrefersReducedMotion()
  const { art, phase, chars, tags, tagCount } = useAnalysisLoop(reduced)
  const done = phase === 'hold'
  const scanning = phase === 'scan'

  return (
    <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:pb-28 lg:pt-20">
      <div className="lg:col-span-6">
        <Label className="text-signal">Visual intelligence for your image library</Label>
        <h1 className="mt-6 font-display text-[clamp(3rem,7.4vw,6.4rem)] leading-[0.94] tracking-[-0.01em]">
          Find any image by what&rsquo;s <em className="italic">in</em> it.
        </h1>
        <p className="mt-7 max-w-[34rem] text-base leading-relaxed text-lp-dim sm:text-lg">
          Upload your collection and AI writes a description for every image, tags it and picks out its dominant
          colors. Then you search the words, not the folder.
        </p>
        <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link
            to="/signup"
            className="group inline-flex items-center gap-3 bg-signal px-6 py-3.5 text-sm font-semibold text-lp-bg transition hover:bg-[#f0b458]"
          >
            Create your library
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="#how"
            className="font-mono text-xs uppercase tracking-[0.16em] text-lp-text underline decoration-lp-line decoration-2 underline-offset-8 transition hover:decoration-signal"
          >
            See how it works
          </a>
        </div>
        <dl className="mt-14 grid max-w-md grid-cols-3 gap-4 border-t border-lp-line pt-5">
          {[
            ['Descriptions', 'in plain language'],
            ['Tags', 'searchable'],
            ['Colors', 'dominant, per image'],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="font-mono text-[11px] uppercase tracking-[0.16em] text-lp-text">{k}</dt>
              <dd className="mt-1 text-xs text-lp-dim">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* Composition: three sample pieces, one being analysed */}
      <div className="lg:col-span-6">
        <div className="relative mx-auto aspect-[5/6] w-full max-w-[560px]">
          <div className="absolute bottom-[9%] left-0 w-[40%] overflow-hidden border border-lp-line" style={{ aspectRatio: SIDE_A.ratio }}>
            <Artwork art={SIDE_A} label={false} />
          </div>
          <div className="absolute right-0 top-[10%] w-[28%] overflow-hidden border border-lp-line" style={{ aspectRatio: SIDE_B.ratio }}>
            <Artwork art={SIDE_B} label={false} />
          </div>

          <figure className="lp-ticks absolute left-[15%] top-[3%] z-10 w-[60%] overflow-hidden border border-lp-line bg-lp-raise" style={{ aspectRatio: art.ratio }}>
            <div key={art.id} className="lp-pop h-full w-full">
              <Artwork art={art} />
            </div>
            {scanning && <div key={`scan-${art.id}`} className="lp-scan" />}
            <figcaption className="absolute left-2.5 top-2.5 z-10 bg-black/65 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-lp-text">
              {art.file}.jpg
            </figcaption>
          </figure>

          <div className="absolute bottom-0 right-0 z-20 min-h-[34%] w-[64%] border border-lp-line bg-lp-raise p-3 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] sm:p-4">
            <div className="flex items-center justify-between">
              <Label className="!text-[10px]">Analysis</Label>
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-lp-dim">
                <span className={`h-1.5 w-1.5 rounded-full ${done ? 'bg-signal' : 'animate-pulse bg-signal/60'}`} />
                {done ? 'Done' : scanning ? 'Scanning' : 'Writing'}
              </span>
            </div>
            <p className="mt-2.5 min-h-[3.4em] text-[12px] leading-snug text-lp-text sm:text-[13px]" aria-live="off">
              {scanning ? <span className="text-lp-dim">Reading image&hellip;</span> : art.caption.slice(0, chars)}
              {phase === 'type' && <span className="lp-caret ml-0.5" />}
            </p>
            <div className="mt-2.5 flex min-h-[1.6rem] flex-wrap gap-1.5">
              {art.tags.slice(0, Math.min(tags, tagCount)).map((t) => (
                <span key={t} className="lp-pop border border-lp-line px-1.5 py-0.5 font-mono text-[10px] text-signal">
                  {t}
                </span>
              ))}
            </div>
            <div className={`mt-2.5 flex items-center gap-2 transition-opacity duration-500 ${tags >= tagCount ? 'opacity-100' : 'opacity-0'}`}>
              {art.colors.map((c) => (
                <span key={c} className="flex items-center gap-1.5 font-mono text-[10px] text-lp-dim">
                  <span className="h-3 w-3 border border-white/20" style={{ background: c }} />
                  <span className="hidden sm:inline">{c}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-6 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-lp-dim lg:text-right">
          Illustration &middot; sample artwork, not user data
        </p>
      </div>
    </section>
  )
}
