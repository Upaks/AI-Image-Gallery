import { useEffect, useState } from 'react'
import { WkLabel } from './ui'

const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files')

/**
 * Window-wide drag and drop. Appears while files are dragged anywhere over the
 * page and hands the dropped files to `onFiles`. Because the overlay covers the
 * whole window it is the single drop target (the upload panel has no drop
 * handler of its own, so files are never added twice).
 */
export default function DropOverlay({ onFiles }) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const onEnter = (e) => {
      if (hasFiles(e)) setActive(true)
    }
    const hide = () => setActive(false)
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragend', hide)
    window.addEventListener('drop', hide)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragend', hide)
      window.removeEventListener('drop', hide)
    }
  }, [])

  if (!active) return null

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-wk-bg/90 p-6"
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={(e) => {
        // Only hide when the pointer actually leaves the window
        if (e.clientX <= 0 || e.clientY <= 0 || e.clientX >= window.innerWidth || e.clientY >= window.innerHeight) {
          setActive(false)
        }
      }}
      onDrop={(e) => {
        e.preventDefault()
        setActive(false)
        onFiles(Array.from(e.dataTransfer.files || []))
      }}
      role="dialog"
      aria-label="Drop files to upload"
    >
      <div className="lp-ticks relative flex h-full w-full max-w-5xl flex-col items-center justify-center border border-dashed border-wk-accent text-center">
        <WkLabel className="!text-wk-accent">Release to upload</WkLabel>
        <p className="mt-5 font-display text-[clamp(2.4rem,6vw,4.5rem)] leading-none">Drop to add to your archive.</p>
        <p className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-wk-dim">JPEG · PNG</p>
      </div>
    </div>
  )
}
