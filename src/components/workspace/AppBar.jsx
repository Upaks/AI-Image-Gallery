import { Upload } from 'lucide-react'
import { Mark } from '../../pages/landing/ui'
import UserMenu from '../UserMenu'

export default function AppBar({ user, onUploadClick, uploading }) {
  return (
    <header className="sticky top-0 z-30 border-b border-wk-line bg-wk-bg/95">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-8">
        <div className="flex items-center gap-3">
          <Mark />
          <span className="font-mono text-xs font-medium uppercase tracking-[0.2em]">
            <span className="hidden sm:inline">AI Image Gallery</span>
            <span className="sm:hidden">AI Gallery</span>
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <button
            type="button"
            onClick={onUploadClick}
            className="flex items-center gap-2 bg-signal px-4 py-2.5 text-sm font-semibold text-[#0e0d0c] transition hover:bg-[#f0b458]"
          >
            <Upload className={`h-4 w-4 ${uploading ? 'animate-pulse' : ''}`} />
            <span>{uploading ? 'Uploading…' : 'Upload'}</span>
          </button>
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  )
}
