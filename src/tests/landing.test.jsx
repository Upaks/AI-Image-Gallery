import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// App imports the Supabase client, which needs env vars; mock it for routing tests.
const auth = { session: null }
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session: auth.session } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: vi.fn(),
    },
  },
}))
vi.mock('../pages/Gallery', () => ({ default: () => <div>GALLERY_PAGE</div> }))

import Landing from '../pages/Landing'
import App from '../App'
import { ARTWORKS, matchesQuery } from '../pages/landing/artworks'

// jsdom has no matchMedia (the existing ThemeContext needs it)
beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: false,
    media: q,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
})

describe('matchesQuery (mirrors the real gallery search)', () => {
  const dune = ARTWORKS.find((a) => a.id === 'dune-sun')
  it('matches tags and descriptions, case-insensitively, by substring', () => {
    expect(matchesQuery(dune, 'SUNSET')).toBe(true) // tag
    expect(matchesQuery(dune, 'layered')).toBe(true) // description
    expect(matchesQuery(dune, 'dun')).toBe(true) // substring
  })
  it('is plain text matching, not semantic', () => {
    expect(matchesQuery(dune, 'evening')).toBe(false)
    expect(matchesQuery(dune, 'sand')).toBe(false)
  })
  it('treats an empty query as everything', () => {
    expect(ARTWORKS.every((a) => matchesQuery(a, '  '))).toBe(true)
  })
})

describe('Landing page', () => {
  const renderLanding = () =>
    render(
      <MemoryRouter>
        <Landing />
      </MemoryRouter>,
    )

  it('renders the main sections and links into the app', () => {
    renderLanding()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/find any image/i)
    expect(screen.getAllByRole('link', { name: /sign in/i })[0]).toHaveAttribute('href', '/signin')
    expect(screen.getAllByRole('link', { name: /create your library/i })[0]).toHaveAttribute('href', '/signup')
    expect(screen.getAllByText(/sample data/i).length).toBeGreaterThan(0)
  })

  it('filters the sample library by text and by dominant color', () => {
    renderLanding()
    expect(screen.getByText(`${ARTWORKS.length} of ${ARTWORKS.length} sample images`)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/search the sample library/i), { target: { value: 'water' } })
    const expected = ARTWORKS.filter((a) => matchesQuery(a, 'water')).length
    expect(screen.getByText(`${expected} of ${ARTWORKS.length} sample images`)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/search the sample library/i), { target: { value: 'zzzz' } })
    expect(screen.getByText(/nothing in the samples matches/i)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('button', { name: /clear filters/i })[0])
    fireEvent.click(screen.getByRole('button', { name: /filter by dominant color teal/i }))
    const teal = ARTWORKS.filter((a) => a.colors.includes('#2f7f86')).length
    expect(screen.getByText(`${teal} of ${ARTWORKS.length} sample images`)).toBeInTheDocument()
  })

  it('shows caption and tags of the selected sample in the inspector', () => {
    renderLanding()
    const target = ARTWORKS[1]
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`Inspect ${target.file}`) }))
    const inspector = screen.getByLabelText(/selected image details/i)
    expect(inspector).toHaveTextContent(target.caption)
    target.tags.forEach((t) => expect(inspector).toHaveTextContent(t))
  })
})

describe('App routing', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('shows the landing page immediately (no spinner) to a signed-out visitor', () => {
    auth.session = null
    const { container } = render(<App />)
    // Synchronously available, before getSession resolves
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/find any image/i)
    expect(container.querySelector('.animate-spin')).toBeNull()
  })

  it('still waits for the session, then opens the Gallery, for a returning signed-in user', async () => {
    auth.session = { user: { id: 'u1', email: 'a@b.c' } }
    localStorage.setItem('sb-test-auth-token', '{}')
    const { container } = render(<App />)
    expect(container.querySelector('.animate-spin')).not.toBeNull()
    await waitFor(() => expect(screen.getByText('GALLERY_PAGE')).toBeInTheDocument())
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('keeps /signin and /signup reachable when signed out', () => {
    auth.session = null
    window.history.pushState({}, '', '/signin')
    render(<App />)
    expect(screen.getByText(/welcome back/i)).toBeInTheDocument()
  })

  it('redirects signed-in users away from /signin to the Gallery', async () => {
    auth.session = { user: { id: 'u1', email: 'a@b.c' } }
    localStorage.setItem('sb-test-auth-token', '{}')
    window.history.pushState({}, '', '/signin')
    render(<App />)
    await waitFor(() => expect(screen.getByText('GALLERY_PAGE')).toBeInTheDocument())
  })
})
