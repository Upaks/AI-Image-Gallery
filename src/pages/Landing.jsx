import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Hero from './landing/Hero'
import HowItWorks from './landing/HowItWorks'
import Showcase from './landing/Showcase'
import { ARTWORKS, Artwork, getArtwork } from './landing/artworks'
import { Label, Mark, Reveal } from './landing/ui'
import './landing/landing.css'

const STRIP = ['dune-sun', 'arches', 'ridges', 'city-dusk', 'pine-light', 'orbit'].map(getArtwork)

export default function Landing() {
  // Keep the page visually independent of the app's saved light/dark theme:
  // paint the whole viewport (including overscroll) and restore on leave.
  useEffect(() => {
    const html = document.documentElement
    const prevBg = html.style.backgroundColor
    const prevScheme = html.style.colorScheme
    html.style.backgroundColor = '#0e0d0c'
    html.style.colorScheme = 'dark'
    html.classList.add('lp-smooth')
    return () => {
      html.style.backgroundColor = prevBg
      html.style.colorScheme = prevScheme
      html.classList.remove('lp-smooth')
    }
  }, [])

  return (
    <div className="landing min-h-screen">
      {/* Shared film-grain filter used by every sample artwork */}
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <filter id="lp-grain" x="0" y="0" width="1" height="1">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
      </svg>

      <header className="sticky top-0 z-40 border-b border-lp-line bg-lp-bg/95">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8" aria-label="Primary">
          <Link to="/" className="flex items-center gap-3">
            <Mark />
            <span className="font-mono text-xs font-medium uppercase tracking-[0.2em]">AI Image Gallery</span>
          </Link>
          <div className="flex items-center gap-5 sm:gap-8">
            <a href="#how" className="hidden font-mono text-xs uppercase tracking-[0.16em] text-lp-dim transition hover:text-lp-text md:inline">
              How it works
            </a>
            <a href="#showcase" className="hidden font-mono text-xs uppercase tracking-[0.16em] text-lp-dim transition hover:text-lp-text md:inline">
              Try it
            </a>
            <Link to="/signin" className="font-mono text-xs uppercase tracking-[0.16em] text-lp-text transition hover:text-signal">
              Sign in
            </Link>
            <Link
              to="/signup"
              className="border border-signal px-3.5 py-2 font-mono text-xs uppercase tracking-[0.14em] text-signal transition hover:bg-signal hover:text-lp-bg"
            >
              Get started
            </Link>
          </div>
        </nav>
      </header>

      <main>
        <Hero />
        <HowItWorks />
        <Showcase />

        {/* Final call to action */}
        <section className="border-t border-lp-line">
          <div className="grid h-24 grid-cols-6 sm:h-36" aria-hidden="true">
            {STRIP.map((a) => (
              <div key={a.id} className="overflow-hidden border-r border-lp-bg last:border-r-0">
                <Artwork art={a} label={false} />
              </div>
            ))}
          </div>
          <div className="mx-auto max-w-7xl px-5 py-24 text-center sm:px-8 sm:py-32">
            <Reveal>
              <Label className="text-signal">Your turn</Label>
              <h2 className="mx-auto mt-6 max-w-4xl font-display text-[clamp(2.8rem,7vw,6rem)] leading-[0.96] tracking-[-0.01em]">
                Stop scrolling. <em className="italic">Start searching.</em>
              </h2>
              <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-lp-dim sm:text-lg">
                Create an account, upload your images and let the gallery describe, tag and color-read them for you.
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
                <Link
                  to="/signup"
                  className="group inline-flex items-center gap-3 bg-signal px-7 py-4 text-sm font-semibold text-lp-bg transition hover:bg-[#f0b458]"
                >
                  Create your library
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/signin"
                  className="font-mono text-xs uppercase tracking-[0.16em] text-lp-text underline decoration-lp-line decoration-2 underline-offset-8 transition hover:decoration-signal"
                >
                  I already have an account
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="border-t border-lp-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <Mark />
            <span className="font-mono text-xs uppercase tracking-[0.2em]">AI Image Gallery</span>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-lp-dim">
            Artwork on this page is illustrative: {ARTWORKS.length} generated samples, not user images.
          </p>
          <div className="flex items-center gap-6 font-mono text-xs uppercase tracking-[0.16em] text-lp-dim">
            <Link to="/signin" className="transition hover:text-lp-text">
              Sign in
            </Link>
            <Link to="/signup" className="transition hover:text-lp-text">
              Sign up
            </Link>
            <span>&copy; {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
