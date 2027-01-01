import { describe, it, expect, vi, beforeEach } from 'vitest'

const getSession = vi.fn()
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: (...a) => getSession(...a) } } }))

import api, { authHeaders } from '../lib/api'

// Capture what axios would send without making a network request
const sent = []
const adapter = async (config) => {
  sent.push(config)
  return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
}

beforeEach(() => {
  sent.length = 0
  getSession.mockReset()
})

describe('backend requests carry the signed-in user\'s access token', () => {
  it('adds a bearer Authorization header when there is a session', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'abc.def.ghi' } } })
    await api.post('/api/process-image', { image_id: 1 }, { adapter })
    expect(sent[0].headers.Authorization).toBe('Bearer abc.def.ghi')
  })

  it('sends no Authorization header when signed out', async () => {
    getSession.mockResolvedValue({ data: { session: null } })
    await api.get('/api/similar/1', { adapter })
    expect(sent[0].headers.Authorization).toBeUndefined()
  })

  it('still sends the request if reading the session throws', async () => {
    getSession.mockRejectedValue(new Error('storage unavailable'))
    await expect(api.get('/api/similar/1', { adapter })).resolves.toBeTruthy()
    expect(sent[0].headers.Authorization).toBeUndefined()
  })

  it('exposes the same header for plain fetch() calls', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    expect(await authHeaders()).toEqual({ Authorization: 'Bearer tok' })
    getSession.mockResolvedValue({ data: { session: null } })
    expect(await authHeaders()).toEqual({})
  })
})
