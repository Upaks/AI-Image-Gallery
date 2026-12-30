import { Link } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { Artwork, getArtwork } from '../landing/artworks'
import { GrainFilter, Label, Mark, useLandingChrome } from '../landing/ui'
import '../landing/landing.css'

const STRIP = ['dune-sun', 'arches', 'ridges', 'city-dusk'].map(getArtwork)

/**
 * Split-screen frame shared by Sign In and Sign Up: form on the left,
 * curated artwork on the right (passed as `art`). Uses the landing page's
 * tokens and is independent of the app's saved light/dark theme.
 */
export function AuthShell({ art, children }) {
  useLandingChrome()
  return (
    <div className="landing grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <GrainFilter />

      <div className="flex min-h-screen flex-col">
        {/* Slim artwork strip keeps the identity on small screens */}
        <div className="grid h-16 grid-cols-4 border-b border-lp-line lg:hidden" aria-hidden="true">
          {STRIP.map((a) => (
            <div key={a.id} className="overflow-hidden border-r border-lp-bg last:border-r-0">
              <Artwork art={a} label={false} />
            </div>
          ))}
        </div>

        <header className="flex items-center justify-between px-5 py-6 sm:px-10">
          <Link to="/" className="flex items-center gap-3">
            <Mark />
            <span className="font-mono text-xs font-medium uppercase tracking-[0.2em]">AI Image Gallery</span>
          </Link>
          <Link to="/" className="font-mono text-[11px] uppercase tracking-[0.16em] text-lp-dim transition hover:text-lp-text">
            &larr; Back to site
          </Link>
        </header>

        <main className="flex flex-1 items-center px-5 pb-12 pt-4 sm:px-10">
          <div className="lp-pop mx-auto w-full max-w-md">{children}</div>
        </main>

        <footer className="px-5 pb-6 sm:px-10">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-lp-dim">
            Artwork shown is illustrative sample content
          </p>
        </footer>
      </div>

      <aside className="relative hidden overflow-hidden border-l border-lp-line bg-lp-raise lg:block" aria-hidden="true">
        {art}
      </aside>
    </div>
  )
}

export function Heading({ eyebrow, title, children }) {
  return (
    <div>
      <Label className="text-signal">{eyebrow}</Label>
      <h1 className="mt-5 font-display text-[clamp(2.8rem,5vw,4rem)] leading-[0.98] tracking-[-0.01em]">{title}</h1>
      <p className="mt-4 text-base leading-relaxed text-lp-dim">{children}</p>
    </div>
  )
}

const inputClass =
  'w-full border border-lp-line bg-lp-bg px-4 py-3.5 font-mono text-sm text-lp-text placeholder-lp-dim/60 transition focus:border-signal disabled:opacity-60'

export function TextField({ id, label, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block">
        <Label>{label}</Label>
      </label>
      <input id={id} className={inputClass} {...props} />
    </div>
  )
}

export function PasswordField({ id, label, showPassword, onToggle, hint, ...props }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block">
        <Label>{label}</Label>
      </label>
      <div className="relative">
        <input id={id} type={showPassword ? 'text' : 'password'} className={`${inputClass} pr-12`} {...props} />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2.5 text-lp-dim transition hover:text-lp-text"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {hint}
    </div>
  )
}

export function Alert({ children }) {
  return (
    <div role="alert" className="flex items-start gap-3 border border-[#c0461f]/60 bg-[#c0461f]/10 px-3.5 py-3 text-sm text-[#f3b39c]">
      <span className="mt-0.5 shrink-0 bg-[#c0461f] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white">
        Error
      </span>
      <span className="break-words">{children}</span>
    </div>
  )
}

export function SubmitButton({ loading, loadingText, children }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="group flex w-full items-center justify-center gap-3 bg-signal px-6 py-4 text-sm font-semibold text-lp-bg transition hover:bg-[#f0b458] disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-lp-bg border-t-transparent" aria-hidden="true" />
      )}
      {loading ? loadingText : children}
    </button>
  )
}

export function SwitchLine({ children, to, cta }) {
  return (
    <p className="mt-8 border-t border-lp-line pt-6 text-sm text-lp-dim">
      {children}{' '}
      <Link to={to} className="font-medium text-signal underline decoration-signal/40 decoration-2 underline-offset-4 transition hover:decoration-signal">
        {cta}
      </Link>
    </p>
  )
}
