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
