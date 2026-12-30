import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { AuthShell, Heading, TextField, PasswordField, Alert, SubmitButton, SwitchLine } from './auth/AuthKit'
import { SignUpArt } from './auth/AuthArt'
import { Label } from './landing/ui'

export default function SignUp() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const navigate = useNavigate()

  const handleSignUp = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
      })

      if (error) throw error

      setSuccess(true)
      setTimeout(() => {
        navigate('/signin')
      }, 2000)
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <AuthShell art={<SignUpArt />}>
        <div role="status">
          <span className="inline-flex h-12 w-12 items-center justify-center border border-signal text-signal">
            <Check className="h-6 w-6" />
          </span>
          <Label className="mt-8 block text-signal">Done</Label>
          <h1 className="mt-4 font-display text-[clamp(2.8rem,5vw,4rem)] leading-[0.98] tracking-[-0.01em]">Account created!</h1>
          <p className="mt-4 text-base text-lp-dim">Redirecting to sign in...</p>
          <div className="mt-8 h-px w-full bg-lp-line" aria-hidden="true">
            <div className="lp-progress h-px bg-signal" />
          </div>
        </div>
      </AuthShell>
    )
  }

  const longEnough = password.length >= 6

  return (
    <AuthShell art={<SignUpArt />}>
      <Heading eyebrow="Create account" title="Start your library.">
        Start organizing your images with AI
      </Heading>

      <form onSubmit={handleSignUp} className="mt-10 space-y-6">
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

        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          autoComplete="new-password"
          placeholder="••••••••"
          showPassword={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
          hint={
            <p className="mt-2 flex items-center gap-2 font-mono text-[11px] text-lp-dim">
              <span className={`h-1.5 w-1.5 ${longEnough ? 'bg-signal' : 'bg-lp-line'}`} aria-hidden="true" />
              Minimum 6 characters
            </p>
          }
        />

        <SubmitButton loading={loading} loadingText="Creating account...">
          Create account
        </SubmitButton>
      </form>

      <SwitchLine to="/signin" cta="Sign in">
        Already have an account?
      </SwitchLine>
    </AuthShell>
  )
}
