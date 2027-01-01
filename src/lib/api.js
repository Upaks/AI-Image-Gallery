import axios from 'axios'
import { supabase } from './supabase'

// Get API base URL from environment variable
// In development: uses Vite proxy (empty string = relative URL)
// In production: points to Railway backend URL
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

// Create axios instance with base URL
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300000, // 5 minutes timeout for AI processing (model download can take time on first run)
})

/**
 * Authorization header for the signed-in user. The backend verifies this Supabase access
 * token and acts for the user in it, rather than trusting a user_id sent by the browser.
 * getSession() refreshes an expired token automatically. Returns {} when signed out.
 */
export async function authHeaders() {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

api.interceptors.request.use(async (config) => {
  const headers = await authHeaders()
  if (headers.Authorization) {
    config.headers = config.headers || {}
    config.headers.Authorization = headers.Authorization
  }
  return config
})

export default api
