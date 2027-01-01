import { supabase } from './supabase'

/**
 * Signed links for images in the private "images" bucket.
 *
 * The database keeps the URLs that were saved at upload time. Rather than change those
 * rows, we read the storage PATH out of them and ask Supabase for a short-lived signed
 * link when images are shown. Signing also works while the bucket is still public, so
 * this can ship before the bucket is switched to private.
 */

export const BUCKET = 'images'
const SIGNED_URL_TTL = 3600 // seconds
const REFRESH_MARGIN = 10 * 60 * 1000 // re-sign when fewer than 10 minutes remain

const cache = new Map() // storage path -> { url, expiresAt }

const STORAGE_URL = /\/storage\/v1\/object\/(?:public|sign|authenticated)\/images\/([^?#]+)/

/** The storage path inside a saved/public/signed URL (or a plain path). Null for anything else. */
export function storagePath(value) {
  if (!value || typeof value !== 'string') return null
  const match = value.match(STORAGE_URL)
  if (match) {
    try {
      return decodeURIComponent(match[1])
    } catch {
      return match[1]
    }
  }
  return /^https?:\/\//i.test(value) ? null : value // already a plain path
}

/** Map of storage path -> signed URL. Uses one batched request for everything not cached. */
export async function signPaths(paths, { force = false } = {}) {
  const now = Date.now()
  const unique = [...new Set(paths.filter(Boolean))]
  const needed = unique.filter((p) => force || !cache.has(p) || cache.get(p).expiresAt - now < REFRESH_MARGIN)

  if (needed.length > 0) {
    try {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(needed, SIGNED_URL_TTL)
      if (!error && Array.isArray(data)) {
        data.forEach((item) => {
          if (item.signedUrl && !item.error) {
            cache.set(item.path, { url: item.signedUrl, expiresAt: now + SIGNED_URL_TTL * 1000 })
          }
        })
      }
    } catch {
      // fall through: anything we could not sign keeps its original URL
    }
  }

  const signed = new Map()
  unique.forEach((p) => {
    const hit = cache.get(p)
    if (hit) signed.set(p, hit.url)
  })
  return signed
}

/**
 * Returns the images with thumbnail_path / original_path replaced by signed links.
 * If a file cannot be signed it keeps its saved URL (which works while the bucket is public).
 */
export async function signImages(images, options) {
  if (!Array.isArray(images) || images.length === 0) return images
  const keyed = images.map((img) => ({
    img,
    thumb: storagePath(img.thumbnail_path),
    orig: storagePath(img.original_path),
  }))
  const signed = await signPaths(keyed.flatMap(({ thumb, orig }) => [thumb, orig]), options)
  return keyed.map(({ img, thumb, orig }) => ({
    ...img,
    thumbnail_path: (thumb && signed.get(thumb)) || img.thumbnail_path,
    original_path: (orig && signed.get(orig)) || img.original_path,
  }))
}

/** Test helper */
export const _clearSignedUrlCache = () => cache.clear()
