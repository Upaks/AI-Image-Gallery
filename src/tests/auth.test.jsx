import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'

const signInWithPassword = vi.fn()
const signUp = vi.fn()
vi.mock('../lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: (...a) => signInWithPassword(...a), signUp: (...a) => signUp(...a) } },
}))

import SignIn from '../pages/SignIn'
import SignUp from '../pages/SignUp'

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<div>HOME</div>} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
      </Routes>
    </MemoryRouter>,
  )

const fill = (email, password) => {
  fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: email } })
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: password } })
}

beforeEach(() => {
  signInWithPassword.mockReset()
  signUp.mockReset()
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }))
})
afterEach(() => vi.useRealTimers())

describe('Sign in page', () => {
  it('calls supabase.auth.signInWithPassword with the entered credentials, then goes to /', async () => {
    signInWithPassword.mockResolvedValue({ error: null })
    renderAt('/signin')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/welcome back/i)
    fill('me@example.com', 'hunter22')
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
    await waitFor(() => expect(screen.getByText('HOME')).toBeInTheDocument())
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'me@example.com', password: 'hunter22' })
  })

  it('shows a loading state while signing in', async () => {
    let resolve
    signInWithPassword.mockReturnValue(new Promise((r) => (resolve = r)))
    renderAt('/signin')
    fill('me@example.com', 'hunter22')
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
    const busy = await screen.findByRole('button', { name: /signing in/i })
    expect(busy).toBeDisabled()
    await act(async () => resolve({ error: null }))
  })

  it('shows the Supabase error message and stays on the page', async () => {
    signInWithPassword.mockResolvedValue({ error: new Error('Invalid login credentials') })
    renderAt('/signin')
    fill('me@example.com', 'wrongpass')
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials')
    expect(screen.queryByText('HOME')).toBeNull()
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeEnabled()
  })

  it('toggles password visibility and links to sign up', () => {
    renderAt('/signin')
    const pw = screen.getByLabelText(/^password$/i)
    expect(pw).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: /show password/i }))
    expect(pw).toHaveAttribute('type', 'text')
    fireEvent.click(screen.getByRole('button', { name: /hide password/i }))
    expect(pw).toHaveAttribute('type', 'password')
    expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/signup')
  })

  it('keeps native required validation on both fields', () => {
    renderAt('/signin')
    expect(screen.getByLabelText(/^email$/i)).toBeRequired()
    expect(screen.getByLabelText(/^password$/i)).toBeRequired()
  })
})

describe('Sign up page', () => {
  it('calls supabase.auth.signUp, shows success, then redirects to /signin after 2s', async () => {
    signUp.mockResolvedValue({ error: null })
    renderAt('/signup')
    fill('new@example.com', 'secret1')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    fireEvent.click(screen.getByRole('button', { name: /^create account$/i }))
    expect(await screen.findByText(/account created!/i)).toBeInTheDocument()
    expect(screen.getByText(/redirecting to sign in/i)).toBeInTheDocument()
    expect(signUp).toHaveBeenCalledWith({ email: 'new@example.com', password: 'secret1' })
    expect(screen.queryByText(/welcome back/i)).toBeNull()
    await act(async () => vi.advanceTimersByTime(2100))
    expect(await screen.findByText(/welcome back/i)).toBeInTheDocument()
  })

  it('shows the Supabase error message', async () => {
    signUp.mockResolvedValue({ error: new Error('User already registered') })
    renderAt('/signup')
    fill('dup@example.com', 'secret1')
    fireEvent.click(screen.getByRole('button', { name: /^create account$/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('User already registered')
  })

  it('keeps the 6 character minimum, the visibility toggle and the link back to sign in', () => {
    renderAt('/signup')
    const pw = screen.getByLabelText(/^password$/i)
    expect(pw).toHaveAttribute('minlength', '6')
    expect(pw).toBeRequired()
    expect(screen.getByText(/minimum 6 characters/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /show password/i }))
    expect(pw).toHaveAttribute('type', 'text')
    expect(screen.getByRole('link', { name: /^sign in$/i })).toHaveAttribute('href', '/signin')
  })
})
