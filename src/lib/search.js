import { supabase } from './supabase'
import { logError, logWarn } from '../utils/logger'

/**
 * Ids of the user's images whose tags or description contain `text`
 * (case-insensitive, plain substring).
 *
 * The matching runs in the database (function `search_image_ids`, see
 * supabase/search_image_ids.sql) so only the matching ids travel to the browser.
 * If that function is not installed yet, or the call fails, this falls back to the
 * previous approach (download tags and descriptions, match here) so search keeps working.
 */
export async function searchImageIds(userId, text) {
  const needle = (text || '').toLowerCase()
  if (!needle) return []

  try {
    const { data, error } = await supabase.rpc('search_image_ids', { search_text: text })
    if (error) throw error
    return Array.isArray(data) ? data : []
  } catch (error) {
    logWarn('Server-side search unavailable, searching in the browser instead', { error: error?.message })
  }

  const { data: metadata, error } = await supabase
    .from('image_metadata')
    .select('image_id, tags, description')
    .eq('user_id', userId)
  if (error) {
    logError('Error searching images', error, { userId })
    throw error
  }
  return (metadata || [])
    .filter((meta) => {
      const tagMatch = meta.tags && meta.tags.some((tag) => tag.toLowerCase().includes(needle))
      const descMatch = meta.description && meta.description.toLowerCase().includes(needle)
      return tagMatch || descMatch
    })
    .map((meta) => meta.image_id)
}
