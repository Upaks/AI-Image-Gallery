import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { AuthShell, Heading, TextField, PasswordField, Alert, SubmitButton, SwitchLine } from './auth/AuthKit'
import { SignInArt } from './auth/AuthArt'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const handleSignIn = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) throw error

      navigate('/')
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell art={<SignInArt />}>
      <Heading eyebrow="Sign in" title="Welcome back.">
        Sign in to your AI Image Gallery
      </Heading>

      <form onSubmit={handleSignIn} className="mt-10 space-y-6">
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
          autoComplete="current-password"
          placeholder="••••••••"
          showPassword={showPassword}
          onToggle={() => setShowPassword(!showPassword)}
          hint={
            <p className="mt-2 text-right">
              <Link
                to="/forgot-password"
                className="font-mono text-[11px] uppercase tracking-[0.14em] text-lp-dim underline decoration-lp-line decoration-2 underline-offset-4 transition hover:text-signal hover:decoration-signal"
              >
                Forgot password?
              </Link>
            </p>
          }
        />

        <SubmitButton loading={loading} loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>

      <SwitchLine to="/signup" cta="Sign up">
        Don't have an account?
      </SwitchLine>
    </AuthShell>
  )
}
