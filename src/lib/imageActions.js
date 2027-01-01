import { supabase } from './supabase'
import api from './api'
import { BUCKET, storagePath } from './storage'

/**
 * Storage paths that belong to an image (original + thumbnail).
 * Only paths inside the user's own folder are ever returned, so a malformed row can
 * never cause a delete somewhere else.
 */
export function filesOfImage(image, userId) {
  const paths = [image?.original_path, image?.thumbnail_path]
    .map((value) => storagePath(value))
    .filter((p) => typeof p === 'string' && p.startsWith(`${userId}/`) && !p.includes('..'))
  return [...new Set(paths)]
}

/**
 * Permanently delete an image: its AI analysis, its database row, then its files.
 *
 * Order matters. The database rows go first because they are what the user sees; if
 * that fails nothing has been lost and the image simply stays. Files are removed last
 * and a failure there is reported (not thrown): the image is already gone from the
 * library, only unreachable files are left behind.
 *
 * Returns { filesRemoved: boolean }.
 */
export async function deleteImage(image, userId) {
  const { error: metaError } = await supabase
    .from('image_metadata')
    .delete()
    .eq('image_id', image.id)
    .eq('user_id', userId)
  if (metaError) throw metaError

  // .select() returns the rows that were really deleted; row-level security can
  // silently delete nothing, and we must not pretend it worked.
  const { data: removedRows, error: imageError } = await supabase
    .from('images')
    .delete()
    .eq('id', image.id)
    .eq('user_id', userId)
    .select('id')
  if (imageError) throw imageError
  if (!removedRows || removedRows.length === 0) {
    throw new Error('The image could not be deleted. It may already be gone, or you may not have permission.')
  }

  const paths = filesOfImage(image, userId)
  if (paths.length === 0) return { filesRemoved: true }
  try {
    const { data, error } = await supabase.storage.from(BUCKET).remove(paths)
    if (error) throw error
    return { filesRemoved: (data?.length ?? 0) >= paths.length }
  } catch {
    return { filesRemoved: false }
  }
}

/**
 * Ask the backend to analyse an image again. The backend re-checks that the image is
 * the signed-in user's. Resolves with the backend's status ("processing" when it
 * accepted the job); rejects when the request itself did not go through.
 */
export async function retryAnalysis(image, userId) {
  const response = await api.post('/api/process-image', {
    image_id: image.id,
    user_id: userId,
    image_url: image.original_path,
  })
  return response?.data?.status
}
