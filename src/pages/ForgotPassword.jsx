import { useState } from 'react'
import { Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { AuthShell, Heading, TextField, Alert, SubmitButton, SwitchLine } from './auth/AuthKit'
import { SignInArt } from './auth/AuthArt'
import { Label } from './landing/ui'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        // Where the emailed link brings the user back to. Must be listed under
        // Authentication > URL Configuration > Redirect URLs in Supabase.
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (error) throw error

      setSent(true)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthShell art={<SignInArt />}>
        <div role="status">
          <span className="inline-flex h-12 w-12 items-center justify-center border border-signal text-signal">
            <Mail className="h-6 w-6" />
          </span>
          <Label className="mt-8 block text-signal">Check your inbox</Label>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,5vw,4rem)] leading-[0.98] tracking-[-0.01em]">Link sent.</h1>
          {/* Deliberately generic: we do not reveal whether an account exists for this address */}
          <p className="mt-4 text-base leading-relaxed text-lp-dim">
            If an account exists for <span className="break-all text-lp-text">{email}</span>, we&rsquo;ve sent a link to
            reset its password. It can take a minute to arrive, so check your spam folder too.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="mt-8 font-mono text-xs uppercase tracking-[0.16em] text-signal underline decoration-signal/40 decoration-2 underline-offset-8 transition hover:decoration-signal"
          >
            Use a different email
          </button>
          <SwitchLine to="/signin" cta="Back to sign in">
            Remembered it?
          </SwitchLine>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell art={<SignInArt />}>
      <Heading eyebrow="Reset password" title="Forgot your password?">
        Enter your email and we&rsquo;ll send you a link to choose a new one.
      </Heading>

      <form onSubmit={handleSubmit} className="mt-10 space-y-6">
        {error && <Alert>{error}</Alert>}

        <TextField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="you@example.com"
        />

        <SubmitButton loading={loading} loadingText="Sending link...">
          Send reset link
        </SubmitButton>
      </form>

      <SwitchLine to="/signin" cta="Sign in">
        Remembered it?
      </SwitchLine>
    </AuthShell>
  )
}
