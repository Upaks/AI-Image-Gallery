import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { AuthShell, Heading, PasswordField, Alert, SubmitButton } from './auth/AuthKit'
import { SignInArt } from './auth/AuthArt'
import { Label } from './landing/ui'

// Minimum matches Sign Up (Supabase enforces its own minimum as well)
const MIN_LENGTH = 6

export default function ResetPassword() {
  // 'checking' until we know whether the emailed link gave us a recovery session
  const [status, setStatus] = useState('checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()
  const timerRef = useRef(null)

  useEffect(() => {
    let active = true
    // getSession() waits for the client to process the tokens in the link's URL
    supabase.auth.getSession().then(({ data }) => {
      if (active) setStatus(data?.session ? 'ready' : 'invalid')
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (active && event === 'PASSWORD_RECOVERY') setStatus('ready')
    })
    return () => {
      active = false
      subscription.unsubscribe()
      clearTimeout(timerRef.current)
    }
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)

    if (password.length < MIN_LENGTH) {
      setError(`Password must be at least ${MIN_LENGTH} characters.`)
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error

      setDone(true)
      // The recovery link has already signed the user in, so continue to the gallery
      timerRef.current = setTimeout(() => navigate('/', { replace: true }), 2000)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (status === 'checking') {
    return (
      <AuthShell art={<SignInArt />}>
        <div role="status" aria-label="Checking your link" className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.16em] text-lp-dim">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-signal border-t-transparent" />
          Checking your link…
        </div>
      </AuthShell>
    )
  }

  if (status === 'invalid') {
    return (
      <AuthShell art={<SignInArt />}>
        <Heading eyebrow="Reset password" title="Link expired.">
          This password reset link is invalid or has already been used. Reset links only work once and expire after a
          while.
        </Heading>
        <Link
          to="/forgot-password"
          className="mt-8 inline-flex bg-signal px-6 py-4 text-sm font-semibold text-lp-bg transition hover:bg-[#f0b458]"
        >
          Request a new link
        </Link>
      </AuthShell>
    )
  }

  if (done) {
    return (
      <AuthShell art={<SignInArt />}>
        <div role="status">
          <span className="inline-flex h-12 w-12 items-center justify-center border border-signal text-signal">
            <Check className="h-6 w-6" />
          </span>
          <Label className="mt-8 block text-signal">Done</Label>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,5vw,4rem)] leading-[0.98] tracking-[-0.01em]">Password updated.</h1>
          <p className="mt-4 text-base text-lp-dim">Taking you to your gallery...</p>
          <div className="mt-8 h-px w-full bg-lp-line" aria-hidden="true">
            <div className="lp-progress h-px bg-signal" />
          </div>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell art={<SignInArt />}>
      <Heading eyebrow="Reset password" title="Choose a new password.">
        Pick something you haven&rsquo;t used before.
      </Heading>

      <form onSubmit={handleSubmit} className="mt-10 space-y-6">
        {error && <Alert>{error}</Alert>}

        <PasswordField
          id="password"
          label="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={MIN_LENGTH}
          autoComplete="new-password"
          placeholder="••••••••"
          showPassword={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
          hint={
            <p className="mt-2 flex items-center gap-2 font-mono text-[11px] text-lp-dim">
              <span className={`h-1.5 w-1.5 ${password.length >= MIN_LENGTH ? 'bg-signal' : 'bg-lp-line'}`} aria-hidden="true" />
              Minimum {MIN_LENGTH} characters
            </p>
          }
        />

        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
          autoComplete="new-password"
          placeholder="••••••••"
          showPassword={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
        />

        <SubmitButton loading={loading} loadingText="Updating password...">
          Update password
        </SubmitButton>
      </form>
    </AuthShell>
  )
}
