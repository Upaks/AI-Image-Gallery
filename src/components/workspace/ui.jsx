import { useEffect } from 'react'
import '../../pages/landing/landing.css' // shared keyframes (scan line, pop, caret)
import './workspace.css'

/** Mono, uppercase label used for archive-style annotations (theme aware). */
export function WkLabel({ children, className = '' }) {
  return (
    <span className={`font-mono text-[11px] uppercase tracking-[0.18em] text-wk-dim ${className}`}>{children}</span>
  )
}

/** Paints the page background (incl. overscroll) to match the active theme. */
export function useWorkspaceChrome(isDark) {
  useEffect(() => {
    const html = document.documentElement
    const prevBg = html.style.backgroundColor
    html.style.backgroundColor = isDark ? '#0e0d0c' : '#f3eee4'
    return () => {
      html.style.backgroundColor = prevBg
    }
  }, [isDark])
}

/** Short-lived status message shown at the bottom of the screen. */
export function Toast({ notice, onDismiss }) {
  useEffect(() => {
    if (!notice) return undefined
    const t = setTimeout(onDismiss, notice.kind === 'error' ? 7000 : 4000)
    return () => clearTimeout(t)
  }, [notice, onDismiss])

  if (!notice) return null
  return (
    <div
      role={notice.kind === 'error' ? 'alert' : 'status'}
      className="wk-toast fixed bottom-6 left-1/2 z-[60] flex max-w-[calc(100vw-2rem)] items-start gap-3 border border-wk-line bg-wk-raise px-4 py-3 text-sm shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)]"
    >
      <span
        className={`mt-0.5 shrink-0 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${
          notice.kind === 'error' ? 'bg-[#c0461f] text-white' : 'bg-signal text-[#0e0d0c]'
        }`}
      >
        {notice.kind === 'error' ? 'Error' : 'Done'}
      </span>
      <span className="break-words">{notice.text}</span>
      <button type="button" onClick={onDismiss} className="ml-2 font-mono text-xs text-wk-dim hover:text-wk-text" aria-label="Dismiss">
        ✕
      </button>
    </div>
  )
}
