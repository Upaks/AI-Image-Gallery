import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act, configure } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

configure({ asyncUtilTimeout: 8000 })
vi.setConfig({ testTimeout: 30000 })

const auth = {
  session: null,
  listener: null,
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signInWithPassword: vi.fn(),
}
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: auth.session } })),
      onAuthStateChange: vi.fn((cb) => {
        auth.listener = cb
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      resetPasswordForEmail: (...a) => auth.resetPasswordForEmail(...a),
      updateUser: (...a) => auth.updateUser(...a),
      signInWithPassword: (...a) => auth.signInWithPassword(...a),
      signOut: vi.fn(),
    },
  },
}))
vi.mock('../pages/Gallery', () => ({ default: () => <div>GALLERY_PAGE</div> }))

import SignIn from '../pages/SignIn'
import ForgotPassword from '../pages/ForgotPassword'
import ResetPassword from '../pages/ResetPassword'
import App from '../App'

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div>HOME</div>} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
    </MemoryRouter>,
  )

beforeEach(() => {
  auth.session = null
  auth.listener = null
  auth.resetPasswordForEmail.mockReset().mockResolvedValue({ error: null })
  auth.updateUser.mockReset().mockResolvedValue({ error: null })
  localStorage.clear()
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }))
})
afterEach(() => vi.useRealTimers())

describe('Sign in -> Forgot password', () => {
  it('links to the reset page', () => {
    renderAt('/signin')
    expect(screen.getByRole('link', { name: /forgot password/i })).toHaveAttribute('href', '/forgot-password')
  })
})

describe('Forgot password page', () => {
  it('asks Supabase for a reset email that returns to /reset-password, and answers generically', async () => {
    renderAt('/forgot-password')
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'me@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByRole('heading', { name: /link sent/i })).toBeInTheDocument()
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('me@example.com', {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    // does not reveal whether the account exists
    expect(screen.getByText(/if an account exists/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /use a different email/i }))
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument()
  })

  it('shows Supabase errors such as rate limits', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: new Error('Email rate limit exceeded') })
    renderAt('/forgot-password')
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: 'me@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email rate limit exceeded')
  })
})

describe('Reset password page', () => {
  const fillAndSubmit = (pw, confirm) => {
    fireEvent.change(screen.getByLabelText(/^new password$/i), { target: { value: pw } })
    fireEvent.change(screen.getByLabelText(/^confirm new password$/i), { target: { value: confirm } })
    fireEvent.submit(screen.getByRole('button', { name: /update password/i }).closest('form'))
  }

  it('explains an invalid or used link when there is no recovery session', async () => {
    renderAt('/reset-password')
    expect(await screen.findByRole('heading', { name: /link expired/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /request a new link/i })).toHaveAttribute('href', '/forgot-password')
  })

  it('shows the form once the recovery event arrives', async () => {
    renderAt('/reset-password')
    await screen.findByRole('heading', { name: /link expired/i })
    // (a late PASSWORD_RECOVERY event still unlocks the form)
    await act(async () => auth.listener('PASSWORD_RECOVERY', {}))
    expect(await screen.findByRole('heading', { name: /choose a new password/i })).toBeInTheDocument()
  })

  it('checks the two passwords match and the minimum length before calling Supabase', async () => {
    auth.session = { user: { id: 'u1' } }
    renderAt('/reset-password')
    await screen.findByRole('heading', { name: /choose a new password/i })
    fillAndSubmit('secret12', 'different')
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not match/i)
    fillAndSubmit('abc', 'abc')
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 6/i)
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('updates the password, confirms, and continues to the gallery', async () => {
    auth.session = { user: { id: 'u1' } }
    renderAt('/reset-password')
    await screen.findByRole('heading', { name: /choose a new password/i })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    fillAndSubmit('secret12', 'secret12')
    expect(await screen.findByRole('heading', { name: /password updated/i })).toBeInTheDocument()
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'secret12' })
    await act(async () => vi.advanceTimersByTime(2100))
    expect(await screen.findByText('HOME')).toBeInTheDocument()
  })

  it('shows Supabase errors', async () => {
    auth.session = { user: { id: 'u1' } }
    auth.updateUser.mockResolvedValue({ error: new Error('New password should be different from the old password.') })
    renderAt('/reset-password')
    await screen.findByRole('heading', { name: /choose a new password/i })
    fillAndSubmit('secret12', 'secret12')
    expect(await screen.findByRole('alert')).toHaveTextContent(/different from the old password/i)
  })
})

describe('App routing for password recovery', () => {
  it('keeps a recovered (signed-in) user on /reset-password instead of redirecting to the gallery', async () => {
    auth.session = { user: { id: 'u1', email: 'a@b.c' } }
    localStorage.setItem('sb-test-auth-token', '{}')
    window.history.pushState({}, '', '/reset-password')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /choose a new password/i })).toBeInTheDocument()
    expect(screen.queryByText('GALLERY_PAGE')).toBeNull()
  })

  it('shows forgot-password to signed-out visitors and bounces signed-in users to the gallery', async () => {
    window.history.pushState({}, '', '/forgot-password')
    const first = render(<App />)
    expect(await screen.findByRole('heading', { name: /forgot your password/i })).toBeInTheDocument()
    first.unmount()

    auth.session = { user: { id: 'u1', email: 'a@b.c' } }
    localStorage.setItem('sb-test-auth-token', '{}')
    window.history.pushState({}, '', '/forgot-password')
    render(<App />)
    await waitFor(() => expect(screen.getByText('GALLERY_PAGE')).toBeInTheDocument())
  })
})
