import { describe, it, expect, vi, beforeEach } from 'vitest'

const createSignedUrls = vi.fn()
vi.mock('../lib/supabase', () => ({
  supabase: { storage: { from: () => ({ createSignedUrls: (...a) => createSignedUrls(...a) }) } },
}))

import { storagePath, signImages, signPaths, _clearSignedUrlCache } from '../lib/storage'

const PUBLIC = 'https://proj.supabase.co/storage/v1/object/public/images'

const signAll = async (paths) => ({
  data: paths.map((p) => ({ path: p, signedUrl: `https://signed.test/${p}?token=1`, error: null })),
  error: null,
})

beforeEach(() => {
  _clearSignedUrlCache()
  createSignedUrls.mockReset().mockImplementation(signAll)
})

describe('storagePath', () => {
  it('reads the path out of public and signed storage URLs', () => {
    expect(storagePath(`${PUBLIC}/u1/a.jpg`)).toBe('u1/a.jpg')
    expect(storagePath(`${PUBLIC}/u1/thumbnails/t%20x.jpg`)).toBe('u1/thumbnails/t x.jpg')
    expect(storagePath('https://proj.supabase.co/storage/v1/object/sign/images/u1/a.jpg?token=abc')).toBe('u1/a.jpg')
  })
  it('passes plain paths through and ignores foreign URLs', () => {
    expect(storagePath('u1/a.jpg')).toBe('u1/a.jpg')
    expect(storagePath('https://elsewhere.test/photo.jpg')).toBeNull()
    expect(storagePath(null)).toBeNull()
  })
})

describe('signImages', () => {
  const img = (id) => ({
    id,
    filename: `${id}.jpg`,
    original_path: `${PUBLIC}/u1/${id}.jpg`,
    thumbnail_path: `${PUBLIC}/u1/thumbnails/${id}.jpg`,
  })

  it('replaces both links with signed ones using a single batched request', async () => {
    const out = await signImages([img(1), img(2)])
    expect(createSignedUrls).toHaveBeenCalledTimes(1)
    expect(createSignedUrls.mock.calls[0][0]).toHaveLength(4)
    expect(createSignedUrls.mock.calls[0][1]).toBe(3600)
    expect(out[0].original_path).toBe('https://signed.test/u1/1.jpg?token=1')
    expect(out[1].thumbnail_path).toBe('https://signed.test/u1/thumbnails/2.jpg?token=1')
    expect(out[0].filename).toBe('1.jpg') // other fields untouched
  })

  it('reuses signed links instead of asking again, and re-signs when forced', async () => {
    await signImages([img(1)])
    await signImages([img(1)])
    expect(createSignedUrls).toHaveBeenCalledTimes(1)
    await signImages([img(1)], { force: true })
    expect(createSignedUrls).toHaveBeenCalledTimes(2)
  })

  it('can re-sign an image that already carries a signed link', async () => {
    const [once] = await signImages([img(1)])
    const [twice] = await signImages([once], { force: true })
    expect(twice.original_path).toBe('https://signed.test/u1/1.jpg?token=1')
  })

  it('keeps the saved URL when a file cannot be signed', async () => {
    createSignedUrls.mockResolvedValue({
      data: [{ path: 'u1/9.jpg', signedUrl: null, error: 'Object not found' }],
      error: null,
    })
    const [out] = await signImages([{ id: 9, original_path: `${PUBLIC}/u1/9.jpg`, thumbnail_path: `${PUBLIC}/u1/9.jpg` }])
    expect(out.original_path).toBe(`${PUBLIC}/u1/9.jpg`)
  })

  it('keeps saved URLs if the signing request itself fails', async () => {
    createSignedUrls.mockRejectedValue(new Error('network'))
    const [out] = await signImages([img(1)])
    expect(out.original_path).toBe(`${PUBLIC}/u1/1.jpg`)
  })

  it('leaves non-storage URLs alone without calling Supabase', async () => {
    const [out] = await signImages([{ id: 1, original_path: 'https://cdn.test/o.jpg', thumbnail_path: 'https://cdn.test/t.jpg' }])
    expect(createSignedUrls).not.toHaveBeenCalled()
    expect(out.original_path).toBe('https://cdn.test/o.jpg')
  })

  it('returns an empty list untouched', async () => {
    expect(await signImages([])).toEqual([])
    expect(await signPaths([])).toEqual(new Map())
  })
})
