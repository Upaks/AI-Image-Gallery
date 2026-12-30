import { useEffect, useRef, useState } from 'react'

/** True when the visitor has asked the OS to reduce motion. */
export function usePrefersReducedMotion() {
  const supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  const [reduced, setReduced] = useState(
    () => supported && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    if (!supported) return undefined
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [supported])
  return reduced
}

/** Fades/slides children in once, the first time they scroll into view. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', children, ...rest }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    if (seen || !ref.current) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen])

  return (
    <Tag
      ref={ref}
      className={`lp-reveal ${seen ? 'is-in' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** Small aperture-style brand mark. */
export function Mark() {
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center border border-signal" aria-hidden="true">
      <span className="h-1.5 w-1.5 bg-signal" />
    </span>
  )
}

/** Mono, uppercase label used for archive-style annotations. */
export function Label({ children, className = '' }) {
  return (
    <span className={`font-mono text-[11px] uppercase tracking-[0.18em] text-lp-dim ${className}`}>{children}</span>
  )
}

/** Shared film-grain filter referenced by every sample artwork (filter="url(#lp-grain)"). */
export function GrainFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
      <filter id="lp-grain" x="0" y="0" width="1" height="1">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </svg>
  )
}

/**
 * Keeps a page visually independent of the app's saved light/dark theme:
 * paints the whole viewport (including overscroll) dark and restores it on leave.
 */
export function useLandingChrome({ smooth = false } = {}) {
  useEffect(() => {
    const html = document.documentElement
    const prevBg = html.style.backgroundColor
    const prevScheme = html.style.colorScheme
    html.style.backgroundColor = '#0e0d0c'
    html.style.colorScheme = 'dark'
    if (smooth) html.classList.add('lp-smooth')
    return () => {
      html.style.backgroundColor = prevBg
      html.style.colorScheme = prevScheme
      if (smooth) html.classList.remove('lp-smooth')
    }
  }, [smooth])
}
