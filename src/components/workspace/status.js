/**
 * Maps what the app actually knows about an image to a display state.
 *
 * - "pending": the browser created the metadata row at upload time. The backend
 *   never writes "pending", so this only means the backend has not acknowledged
 *   the analysis request (it may still be in flight, or it may never have arrived).
 *   We deliberately do NOT show this as active processing.
 * - "processing": the backend wrote this, so it has received the request.
 * - "failed": the backend recorded a failure.
 * - "notStarted": this browser session saw the analysis request itself fail
 *   (network/HTTP error), so we know it was not started. Session-only knowledge.
 */
export function analysisState(image, startFailed = false) {
  const status = image?.image_metadata?.[0]?.ai_processing_status
  if (status === 'processing') return 'processing'
  if (status === 'pending') return startFailed ? 'notStarted' : 'pending'
  if (status === 'failed') return 'failed'
  return 'ready'
}

export const STATE_LABEL = {
  processing: 'Analysing',
  pending: 'Awaiting analysis',
  notStarted: 'Analysis not started',
  failed: 'Analysis failed',
}

export const STATE_HINT = {
  processing: 'The AI is analysing this image now.',
  pending: 'The backend has not confirmed it started analysing this image yet.',
  notStarted: 'The request to start analysis did not go through from this browser. The image is saved.',
  failed: 'The AI could not analyse this image.',
}
