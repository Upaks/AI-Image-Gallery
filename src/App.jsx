import { useState, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { ThemeProvider } from './contexts/ThemeContext'
import SignIn from './pages/SignIn'
import SignUp from './pages/SignUp'
import Gallery from './pages/Gallery'
import Landing from './pages/Landing'
import ForgotPassword from './pages/ForgotPassword'
import ResetPassword from './pages/ResetPassword'
import './App.css'
import './components/workspace/workspace.css'

// Supabase keeps a signed-in session in localStorage (sb-<ref>-auth-token) and can also
// receive one through the URL after an email link. If neither is present the visitor is
// certainly signed out, so there is nothing to wait for and no spinner is needed.
function mayHaveSession() {
  try {
    const { hash, search } = window.location
    if (/access_token|refresh_token|error_description/.test(hash) || /[?&]code=/.test(search)) return true
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && /^sb-.+-auth-token/.test(key)) return true
    }
    return false
  } catch {
    return true // storage unavailable: fall back to waiting for Supabase
  }
}

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [waitForSession] = useState(mayHaveSession)

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  if (loading && waitForSession) {
    return (
      <ThemeProvider>
        <div className="workspace min-h-screen flex items-center justify-center" role="status" aria-label="Loading">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-wk-accent border-t-transparent"></div>
        </div>
      </ThemeProvider>
    )
  }

  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route
            path="/signin"
            element={user ? <Navigate to="/" replace /> : <SignIn />}
          />
          <Route
            path="/signup"
            element={user ? <Navigate to="/" replace /> : <SignUp />}
          />
          <Route
            path="/forgot-password"
            element={user ? <Navigate to="/" replace /> : <ForgotPassword />}
          />
          {/* The emailed link signs the user in (recovery session), so this route must not redirect them away */}
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/"
            element={user ? <Gallery user={user} /> : <Landing />}
          />
        </Routes>
      </Router>
    </ThemeProvider>
  )
}

export default App

