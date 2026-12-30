import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useTheme } from '../contexts/ThemeContext'
import { LogOut, ChevronDown, Moon, Sun } from 'lucide-react'

export default function UserMenu({ user }) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/signin')
  }

  const initial = (user.email || '?').trim().charAt(0).toUpperCase()

  return (
    <div className="relative" ref={menuRef}>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Light / dark toggle */}
        <button
          onClick={toggleTheme}
          className="p-2.5 text-wk-dim transition hover:text-wk-text"
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        {/* Account button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          className="flex items-center gap-2.5 border border-wk-line px-2.5 py-1.5 transition hover:border-wk-dim"
        >
          <span className="flex h-6 w-6 items-center justify-center bg-signal font-mono text-xs font-medium text-[#0e0d0c]">
            {initial}
          </span>
          <span className="hidden max-w-[160px] truncate font-mono text-xs text-wk-text sm:block">{user.email}</span>
          <ChevronDown className="h-3.5 w-3.5 text-wk-dim" />
        </button>
      </div>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 min-w-[200px] max-w-[90vw] border border-wk-line bg-wk-raise shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)]"
        >
          <div className="border-b border-wk-line px-4 py-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-wk-dim">Signed in as</p>
            <p className="mt-1 truncate text-sm text-wk-text" title={user.email}>
              {user.email}
            </p>
          </div>
          <button
            role="menuitem"
            onClick={toggleTheme}
            className="flex w-full items-center gap-3 px-4 py-3 text-sm text-wk-text transition hover:bg-wk-bg"
          >
            {isDark ? (
              <>
                <Sun className="h-4 w-4" />
                <span>Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="h-4 w-4" />
                <span>Dark Mode</span>
              </>
            )}
          </button>
          <button
            role="menuitem"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 border-t border-wk-line px-4 py-3 text-sm text-wk-text transition hover:bg-wk-bg"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  )
}
