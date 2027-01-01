import { describe, it, expect, vi } from 'vitest'

// These tests never talk to Supabase; faking it keeps them independent of the .env file.
vi.mock('../lib/supabase', () => ({ supabase: {} }))
import { canRetryAnalysis, STALE_PROCESSING_MS } from '../components/workspace/status'
import { filesOfImage } from '../lib/imageActions'

const withStatus = (status, extra = {}) => ({ image_metadata: [{ ai_processing_status: status, ...extra }] })

describe('canRetryAnalysis', () => {
  const now = new Date('2026-03-01T12:00:00Z').getTime()

  it('allows waiting, not-started and failed images', () => {
    expect(canRetryAnalysis(withStatus('pending'), false, now)).toBe(true)
    expect(canRetryAnalysis(withStatus('pending'), true, now)).toBe(true)
    expect(canRetryAnalysis(withStatus('failed'), false, now)).toBe(true)
  })

  it('does not allow finished images', () => {
    expect(canRetryAnalysis(withStatus('completed'), false, now)).toBe(false)
    expect(canRetryAnalysis({ image_metadata: [] }, false, now)).toBe(false)
  })

  it('allows a running job only once it looks lost', () => {
    const fresh = new Date(now - 60 * 1000).toISOString()
    const old = new Date(now - STALE_PROCESSING_MS - 1000).toISOString()
    expect(canRetryAnalysis(withStatus('processing', { updated_at: fresh }), false, now)).toBe(false)
    expect(canRetryAnalysis(withStatus('processing', { updated_at: old }), false, now)).toBe(true)
    expect(canRetryAnalysis(withStatus('processing', { created_at: old }), false, now)).toBe(true)
    expect(canRetryAnalysis(withStatus('processing'), false, now)).toBe(false) // unknown age: do not guess
  })
})

describe('filesOfImage', () => {
  const base = 'https://p.supabase.co/storage/v1/object'
  it('reads paths from public and signed links, de-duplicated', () => {
    const files = filesOfImage({
      original_path: `${base}/sign/images/u1/a.jpg?token=abc`,
      thumbnail_path: `${base}/public/images/u1/thumbnails/b.jpg`,
    }, 'u1')
    expect(files).toEqual(['u1/a.jpg', 'u1/thumbnails/b.jpg'])
    expect(filesOfImage({ original_path: 'u1/a.jpg', thumbnail_path: 'u1/a.jpg' }, 'u1')).toEqual(['u1/a.jpg'])
  })
  it('ignores anything outside the user folder', () => {
    expect(filesOfImage({ original_path: `${base}/public/images/u2/a.jpg`, thumbnail_path: 'u1/../u2/a.jpg' }, 'u1')).toEqual([])
    expect(filesOfImage({ original_path: 'https://example.com/a.jpg', thumbnail_path: null }, 'u1')).toEqual([])
  })
})
