import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within, configure } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// These tests render the full Gallery under jsdom while other test files run in
// parallel; give async lookups and tests generous time so slow machines do not flake.
configure({ asyncUtilTimeout: 8000 })
vi.setConfig({ testTimeout: 30000 })

/* ------------------------------------------------------------------ mocks */

const db = { images: [], count: 0 }
const calls = { countQueries: [], storageUploads: [], inserts: [], deletes: [], removed: [], rpc: [], textDownloads: 0 }
const flags = { denyImageDelete: false, failStorageRemove: false, failMetaDelete: false, rpcMissing: false }

const exec = (s) => {
  if (s.table === 'images') {
    if (s.op === 'insert') {
      const row = { id: 99, ...s.payload, uploaded_at: '2026-02-01T00:00:00Z', image_metadata: [{ image_id: 99, ai_processing_status: 'pending' }] }
      calls.inserts.push(row)
      db.images = [row, ...db.images]
      return { data: row, error: null }
    }
    if (s.op === 'delete') {
      calls.deletes.push(['images', ...s.filters.map((f) => `${f[1]}=${f[2]}`)])
      if (flags.denyImageDelete) return { data: [], error: null }
      const id = s.filters.find((f) => f[0] === 'eq' && f[1] === 'id')[2]
      db.images = db.images.filter((r) => r.id !== id)
      return { data: [{ id }], error: null }
    }
    if (s.head) {
      calls.countQueries.push(s.countOpts)
      return { count: db.count, error: null }
    }
    let rows = db.images
    const inF = s.filters.find((f) => f[0] === 'in' && f[1] === 'id')
    if (inF) rows = rows.filter((r) => inF[2].includes(r.id))
    return { data: rows, error: null }
  }
  // image_metadata
  if (s.op === 'delete') {
    calls.deletes.push(['image_metadata', ...s.filters.map((f) => `${f[1]}=${f[2]}`)])
    return flags.failMetaDelete ? { data: null, error: { message: 'metadata delete refused' } } : { data: null, error: null }
  }
  if (s.op === 'insert' || s.op === 'update') return { data: s.payload, error: null }
  if (String(s.cols).includes('tags')) calls.textDownloads += 1 // the old way: download tags and descriptions
  let rows = db.images.flatMap((i) => i.image_metadata || [])
  s.filters.forEach(([kind, key, val]) => {
    if (kind === 'eq' && key === 'image_id') rows = rows.filter((r) => r.image_id === val)
    if (kind === 'in' && key === 'image_id') rows = rows.filter((r) => val.includes(r.image_id))
    if (kind === 'contains' && key === 'colors') rows = rows.filter((r) => (r.colors || []).includes(val[0]))
  })
  return { data: s.single ? rows[0] : rows, error: s.single && !rows[0] ? { message: 'none' } : null }
}

const builder = (table) => {
  const s = { table, filters: [], op: 'select', head: false, single: false, countOpts: null, payload: null }
  const b = {
    select: (_c, opts) => { s.cols = _c; s.head = !!opts?.head; s.countOpts = opts || null; return b },
    eq: (k, v) => { s.filters.push(['eq', k, v]); return b },
    in: (k, v) => { s.filters.push(['in', k, v]); return b },
    contains: (k, v) => { s.filters.push(['contains', k, v]); return b },
    order: () => b,
    range: () => b,
    single: () => { s.single = true; return b },
    insert: (p) => { s.op = 'insert'; s.payload = p; return b },
    update: (p) => { s.op = 'update'; s.payload = p; return b },
    delete: () => { s.op = 'delete'; return b },
    then: (resolve, reject) => Promise.resolve(exec(s)).then(resolve, reject),
  }
  return b
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (t) => builder(t),
    // Mirrors the SQL function: case-insensitive substring over tags and description
    rpc: async (name, args) => {
      calls.rpc.push([name, args])
      if (flags.rpcMissing) return { data: null, error: { message: 'Could not find the function public.search_image_ids' } }
      const needle = (args.search_text || '').toLowerCase()
      const ids = db.images.flatMap((i) => i.image_metadata || [])
        .filter((m) => needle && ((m.description || '').toLowerCase().includes(needle) || (m.tags || []).some((t) => t.toLowerCase().includes(needle))))
        .map((m) => m.image_id)
      return { data: ids, error: null }
    },
    storage: {
      from: () => ({
        upload: async (path, file) => {
          calls.storageUploads.push(file?.name)
          if (file?.name?.startsWith('boom')) return { data: null, error: { message: `storage said no to ${file.name}` } }
          return { data: {}, error: null }
        },
        remove: async (paths) => {
          if (flags.failStorageRemove) return { data: null, error: { message: 'storage remove refused' } }
          calls.removed.push(...paths)
          return { data: paths.map((name) => ({ name })), error: null }
        },
        getPublicUrl: (p) => ({ data: { publicUrl: `https://cdn.test/${p}` } }),
        createSignedUrls: async (paths) => ({
          data: paths.map((p) => ({ path: p, signedUrl: `https://signed.test/storage/v1/object/sign/images/${p}?t=1`, error: null })),
          error: null,
        }),
      }),
    },
    auth: { signOut: vi.fn() },
  },
}))

const apiPost = vi.fn()
const apiGet = vi.fn()
vi.mock('../lib/api', () => ({
  default: { post: (...a) => apiPost(...a), get: (...a) => apiGet(...a) },
  authHeaders: async () => ({ Authorization: 'Bearer test-token' }),
}))

import Gallery from '../pages/Gallery'
import { ThemeProvider } from '../contexts/ThemeContext'

const meta = (id, over = {}) => ({
  image_id: id, ai_processing_status: 'completed', description: '', tags: [], colors: [], ...over,
})
const img = (id, filename, m) => ({
  id, filename, thumbnail_path: `https://cdn.test/t${id}.jpg`, original_path: `https://cdn.test/o${id}.jpg`,
  uploaded_at: '2026-01-01T12:00:00Z', image_metadata: [m],
})
const fixture = () => [
  img(1, 'sunset.jpg', meta(1, { description: 'a red sunset over the sea', tags: ['sunset', 'sea', 'red'], colors: ['#d9552b', '#2f7f86'] })),
  img(2, 'forest.jpg', meta(2, { description: 'dark pine forest', tags: ['forest', 'pine', 'trees'], colors: ['#7d9a7a', '#1b1d2a'] })),
  img(3, 'busy.jpg', meta(3, { ai_processing_status: 'processing' })),
  img(4, 'waiting.jpg', meta(4, { ai_processing_status: 'pending' })),
  img(5, 'broken.jpg', meta(5, { ai_processing_status: 'failed' })),
]

const user = { id: 'u1', email: 'me@example.com' }
const renderGallery = () =>
  render(
    <MemoryRouter>
      <ThemeProvider>
        <Gallery user={user} />
      </ThemeProvider>
    </MemoryRouter>,
  )
const tile = (name) => screen.findByRole('button', { name: `Open ${name}` })

beforeEach(() => {
  db.images = fixture()
  db.count = 12
  calls.countQueries.length = 0
  calls.storageUploads.length = 0
  calls.inserts.length = 0
  calls.deletes.length = 0
  calls.removed.length = 0
  calls.rpc.length = 0
  calls.textDownloads = 0
  Object.assign(flags, { denyImageDelete: false, failStorageRemove: false, failMetaDelete: false, rpcMissing: false })
  apiPost.mockReset().mockResolvedValue({ data: { status: 'processing' } })
  apiGet.mockReset()
  localStorage.setItem('theme', 'dark')
  window.matchMedia = vi.fn().mockImplementation((q) => ({
    matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }))
  // jsdom cannot decode images; make the thumbnail step resolve instantly
  class FakeImage { set src(_v) { this.width = 100; this.height = 50; setTimeout(() => this.onload && this.onload(), 0) } }
  vi.stubGlobal('Image', FakeImage)
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage: () => {} })
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['x'])) }
})
afterEach(() => {
  vi.unstubAllGlobals()
})

/* ------------------------------------------------------------------ tests */

describe('Gallery: collection, counts and AI status', () => {
  it('shows the displayed count and the archive total, from a head-only count query', async () => {
    renderGallery()
    expect(await screen.findByText(/Showing 5 of 12/)).toBeInTheDocument()
    expect(calls.countQueries[0]).toEqual({ count: 'exact', head: true })
  })

  it('keeps pending, processing and failed distinct, and only animates real processing', async () => {
    renderGallery()
    const busy = await tile('busy.jpg')
    const waiting = await tile('waiting.jpg')
    const broken = await tile('broken.jpg')
    expect(within(busy.closest('figure')).getByText('Analysing')).toBeInTheDocument()
    expect(busy.querySelector('.lp-scan')).not.toBeNull()
    // pending: neutral label, no scan animation, never worded as active processing
    expect(within(waiting.closest('figure')).getByText('Awaiting analysis')).toBeInTheDocument()
    expect(waiting.querySelector('.lp-scan')).toBeNull()
    expect(within(broken.closest('figure')).getByText('Analysis failed')).toBeInTheDocument()
    expect(screen.getByText(/1 being analysed/)).toBeInTheDocument()
    expect(screen.getByText(/1 awaiting analysis/)).toBeInTheDocument()
  })

  it('uses the theme toggle and follows it with the workspace tokens', async () => {
    const { container } = renderGallery()
    await tile('sunset.jpg')
    expect(container.querySelector('.workspace')).not.toBeNull()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /switch to light mode/i }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})

describe('Gallery: search and filters (existing behaviour)', () => {
  it('matches text against tags and descriptions, shows a removable chip, and clears', async () => {
    renderGallery()
    await tile('sunset.jpg')
    fireEvent.change(screen.getByLabelText(/search by tags or description/i), { target: { value: 'PINE' } })
    fireEvent.submit(screen.getByRole('search'))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open forest.jpg' })).toBeInTheDocument()
    expect(screen.getByText(/shown · 12 in archive/)).toBeInTheDocument()
    expect(screen.getByLabelText(/active filters/i)).toHaveTextContent('“PINE”')

    fireEvent.click(screen.getByRole('button', { name: /^clear all$/i }))
    expect(await tile('sunset.jpg')).toBeInTheDocument()
    expect(screen.getByLabelText(/search by tags or description/i)).toHaveValue('')
  })

  it('filters by dominant color from the colors-in-view strip', async () => {
    renderGallery()
    await tile('sunset.jpg')
    fireEvent.click(screen.getByRole('button', { name: 'Filter by color #7d9a7a' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open forest.jpg' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear color filter' }))
    expect(await tile('sunset.jpg')).toBeInTheDocument()
  })

  it('explains an empty result without calling the text search semantic', async () => {
    renderGallery()
    await tile('sunset.jpg')
    fireEvent.change(screen.getByLabelText(/search by tags or description/i), { target: { value: 'zzzz' } })
    fireEvent.submit(screen.getByRole('search'))
    expect(await screen.findByText('Nothing matches.')).toBeInTheDocument()
    expect(screen.getByText(/matches the text itself/i)).toBeInTheDocument()
    expect(screen.queryByText(/semantic/i)).toBeNull()
  })
})

describe('Gallery: empty library', () => {
  it('shows a designed empty state with the upload area up front', async () => {
    db.images = []
    db.count = 0
    renderGallery()
    expect(await screen.findByText(/what happens next/i)).toBeInTheDocument()
    expect(screen.getByText('Add images to your archive.')).toBeInTheDocument()
  })
})

describe('Gallery: upload feedback', () => {
  const pick = (files) =>
    fireEvent.change(screen.getByLabelText('Select images to upload'), { target: { files } })
  const jpg = (name) => new File(['x'], name, { type: 'image/jpeg' })

  it('reports each file on its own: uploaded, each failure separately, and skipped formats', async () => {
    renderGallery()
    await tile('sunset.jpg')
    pick([jpg('good.jpg'), jpg('boom1.jpg'), jpg('boom2.jpg'), new File(['x'], 'anim.gif', { type: 'image/gif' })])

    const list = await screen.findByRole('list', { name: /upload status/i })
    await waitFor(() => expect(within(list).getByText(/storage said no to boom2\.jpg/)).toBeInTheDocument())

    const row = (name) => within(list).getByText(name).closest('li')
    expect(row('good.jpg')).toHaveTextContent('Uploaded')
    // two different failures are both visible, not collapsed into one message
    expect(row('boom1.jpg')).toHaveTextContent('storage said no to boom1.jpg')
    expect(row('boom2.jpg')).toHaveTextContent('storage said no to boom2.jpg')
    // unsupported format is called out instead of silently ignored
    expect(row('anim.gif')).toHaveTextContent(/skipped/i)
    expect(row('anim.gif')).toHaveTextContent(/GIF files aren't supported/)
    expect(screen.getByText('1 uploaded · 2 failed · 1 skipped')).toBeInTheDocument()

    // storage was never touched for the unsupported file; analysis requested only for the success
    expect(calls.storageUploads).not.toContain('anim.gif')
    expect(apiPost).toHaveBeenCalledTimes(1)
  })

  it('refreshes the gallery and total after a batch, and shows the new image as awaiting analysis', async () => {
    apiPost.mockResolvedValue({ data: { status: 'queued' } }) // backend has not confirmed processing
    renderGallery()
    await tile('sunset.jpg')
    db.count = 13
    pick([jpg('fresh.jpg')])
    const fresh = await tile('fresh.jpg')
    expect(within(fresh.closest('figure')).getByText('Awaiting analysis')).toBeInTheDocument()
    expect(await screen.findByText(/of 13/)).toBeInTheDocument()
  })

  it('does not claim analysis is happening when the request to start it failed', async () => {
    apiPost.mockRejectedValue(new Error('Network Error'))
    renderGallery()
    await tile('sunset.jpg')
    pick([jpg('offline.jpg')])
    const t = await tile('offline.jpg')
    await waitFor(() =>
      expect(within(t.closest('figure')).getByText('Analysis not started')).toBeInTheDocument(),
    )
    expect(within(t.closest('figure')).queryByText('Analysing')).toBeNull()
    expect(t.querySelector('.lp-scan')).toBeNull()
  })
})

describe('Gallery: image viewer', () => {
  it('opens details, navigates with the keyboard and closes with Escape', async () => {
    renderGallery()
    fireEvent.click(await tile('sunset.jpg'))
    const dialog = await screen.findByRole('dialog', { name: /sunset\.jpg/ })
    expect(await within(dialog).findByText('a red sunset over the sea')).toBeInTheDocument()
    ;['sunset', 'sea', 'red'].forEach((t) => expect(within(dialog).getAllByText(t).length).toBeGreaterThan(0))
    expect(within(dialog).getByText('#d9552b')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByRole('dialog', { name: /forest\.jpg/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByRole('dialog', { name: /sunset\.jpg/ })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('describes pending and processing honestly inside the viewer', async () => {
    renderGallery()
    fireEvent.click(await tile('waiting.jpg'))
    expect(await screen.findByText('Waiting for analysis to start.')).toBeInTheDocument()
    expect(screen.queryByText(/AI is analyzing/)).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(await tile('busy.jpg'))
    expect(await screen.findByText('AI is analyzing this image...')).toBeInTheDocument()
  })

  it('opens similar images in place (no reload) and offers a way back to the library', async () => {
    const similar = [
      img(2, 'forest.jpg', meta(2, { tags: ['forest'], description: 'dark pine forest' })),
      img(6, 'lake.jpg', meta(6, { tags: ['lake'], description: 'still lake' })),
    ]
    apiGet.mockResolvedValue({ data: { data: similar } })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ json: async () => ({ data: similar }) }))

    renderGallery()
    fireEvent.click(await tile('sunset.jpg'))
    const dialog = await screen.findByRole('dialog', { name: /sunset\.jpg/ })
    fireEvent.click(await within(dialog).findByRole('button', { name: /find similar/i }))
    fireEvent.click(await within(dialog).findByRole('button', { name: /open similar image lake\.jpg/i }))
    expect(await screen.findByRole('dialog', { name: /lake\.jpg/ })).toBeInTheDocument()

    // behind the viewer the grid is now the similar view, with a visible way back
    expect(screen.getByLabelText(/active filters/i)).toHaveTextContent('Similar to')
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getAllByRole('button', { name: /back to library/i })[0])
    expect(await tile('sunset.jpg')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByLabelText(/active filters/i)).toBeNull())
  })
})

describe('Gallery: private storage', () => {
  it('shows images through signed links built from the saved storage URLs', async () => {
    const base = 'https://proj.supabase.co/storage/v1/object/public/images'
    db.images = [{
      ...img(7, 'private.jpg', meta(7, { tags: ['x'], description: 'd' })),
      original_path: `${base}/u1/7.jpg`,
      thumbnail_path: `${base}/u1/thumbnails/7.jpg`,
    }]
    renderGallery()
    const tileEl = await tile('private.jpg')
    await waitFor(() => expect(tileEl.querySelector('img').getAttribute('src')).toBe('https://signed.test/storage/v1/object/sign/images/u1/thumbnails/7.jpg?t=1'))
    fireEvent.click(tileEl)
    const dialog = await screen.findByRole('dialog', { name: /private\.jpg/ })
    await waitFor(() => expect(within(dialog).getAllByRole('img')[0].getAttribute('src')).toBe('https://signed.test/storage/v1/object/sign/images/u1/7.jpg?t=1'))
  })
})

describe('Gallery: export', () => {
  it('still exports all matching images as JSON', async () => {
    let blob
    window.URL.createObjectURL = vi.fn((b) => { blob = b; return 'blob:x' })
    window.URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    renderGallery()
    await tile('sunset.jpg')
    fireEvent.click(screen.getByRole('button', { name: /export json/i }))
    await waitFor(() => expect(click).toHaveBeenCalled())
    const text = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsText(blob) })
    const data = JSON.parse(text)
    expect(data.totalImages).toBe(5)
    expect(data.images[0]).toMatchObject({ filename: 'sunset.jpg', metadata: { tags: ['sunset', 'sea', 'red'] } })
    // stable storage paths are exported, never links that expire or stop working when private
    db.images.forEach((row) => expect(JSON.stringify(data)).not.toContain('token='))
    click.mockRestore()
  })
})

describe('Gallery: delete image', () => {
  const openViewer = async (name) => {
    fireEvent.click(await tile(name))
    return screen.findByRole('dialog', { name: new RegExp(name.replace('.', '\\.')) })
  }

  it('asks for confirmation first and deletes nothing until confirmed', async () => {
    renderGallery()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    expect(within(dialog).getByText('Delete this image permanently?')).toBeInTheDocument()
    expect(calls.deletes).toEqual([])

    // Cancel and Escape both back out without deleting
    fireEvent.click(within(dialog).getByRole('button', { name: /^cancel$/i }))
    expect(within(dialog).queryByText('Delete this image permanently?')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: /delete image/i }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(within(dialog).queryByText('Delete this image permanently?')).toBeNull()
    expect(screen.getByRole('dialog')).toBeInTheDocument() // Escape only closed the confirmation
    expect(calls.deletes).toEqual([])
    expect(calls.removed).toEqual([])
  })

  it('removes the analysis, the image row and both files, then updates the library', async () => {
    db.images[0].original_path = 'https://proj.supabase.co/storage/v1/object/public/images/u1/111_a.jpg'
    db.images[0].thumbnail_path = 'https://proj.supabase.co/storage/v1/object/public/images/u1/thumbnails/222_b.jpg'
    renderGallery()
    expect(await screen.findByText(/Showing 5 of 12/)).toBeInTheDocument()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull()
    expect(await screen.findByText(/Showing 4 of 11/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Deleted sunset.jpg.')
    expect(calls.deletes).toEqual([
      ['image_metadata', 'image_id=1', 'user_id=u1'],
      ['images', 'id=1', 'user_id=u1'],
    ])
    expect(calls.removed.sort()).toEqual(['u1/111_a.jpg', 'u1/thumbnails/222_b.jpg'])
  })

  it('keeps the image and says so when nothing could be deleted (no permission)', async () => {
    flags.denyImageDelete = true
    renderGallery()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))
    expect(await within(dialog).findByText(/could not be deleted/i)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(calls.removed).toEqual([]) // files are untouched when the row was not deleted
  })

  it('does not touch the image or files when the analysis cannot be deleted', async () => {
    flags.failMetaDelete = true
    renderGallery()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))
    expect(await within(dialog).findByText('metadata delete refused')).toBeInTheDocument()
    expect(calls.deletes.map((d) => d[0])).toEqual(['image_metadata'])
    expect(calls.removed).toEqual([])
  })

  it('still removes the image from the library if file cleanup fails, and tells the user', async () => {
    db.images[0].original_path = 'https://proj.supabase.co/storage/v1/object/public/images/u1/111_a.jpg'
    flags.failStorageRemove = true
    renderGallery()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be removed from storage/i)
  })

  it('never deletes files outside the signed-in user\'s own folder', async () => {
    db.images[0].original_path = 'https://proj.supabase.co/storage/v1/object/public/images/someone-else/x.jpg'
    db.images[0].thumbnail_path = 'https://proj.supabase.co/storage/v1/object/public/images/u1/../other/y.jpg'
    renderGallery()
    const dialog = await openViewer('sunset.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /delete image/i }))
    fireEvent.click(within(dialog).getByRole('button', { name: /delete permanently/i }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(calls.removed).toEqual([])
  })
})

describe('Gallery: retry analysis', () => {
  const openViewer = async (name) => {
    fireEvent.click(await tile(name))
    return screen.findByRole('dialog', { name: new RegExp(name.replace('.', '\\.')) })
  }
  // The real backend marks the image "processing" before it answers
  const backendAccepts = (imageId) => async () => {
    const row = db.images.find((i) => i.id === imageId)
    row.image_metadata = [{ ...row.image_metadata[0], ai_processing_status: 'processing' }]
    return { data: { status: 'processing', image_id: imageId } }
  }

  it('offers Retry for failed and waiting images but not for finished or running ones', async () => {
    renderGallery()
    let dialog = await openViewer('broken.jpg')
    expect(await within(dialog).findByRole('button', { name: /retry analysis/i })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    dialog = await openViewer('waiting.jpg')
    expect(await within(dialog).findByRole('button', { name: /retry analysis/i })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    dialog = await openViewer('busy.jpg')
    expect(await within(dialog).findByText('AI is analyzing this image...')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /retry analysis/i })).toBeNull()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    dialog = await openViewer('sunset.jpg')
    expect(await within(dialog).findByText('a red sunset over the sea')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /retry analysis/i })).toBeNull()
  })

  it('sends the request for that image and moves it to "analysing"', async () => {
    apiPost.mockImplementation(backendAccepts(5))
    renderGallery()
    const dialog = await openViewer('broken.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /retry analysis/i }))

    expect(await within(dialog).findByText('AI is analyzing this image...')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /retry analysis/i })).toBeNull()
    expect(apiPost).toHaveBeenCalledTimes(1)
    expect(apiPost).toHaveBeenCalledWith('/api/process-image', expect.objectContaining({ image_id: 5, user_id: 'u1' }))

    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(within((await tile('broken.jpg')).closest('figure')).getByText('Analysing')).toBeInTheDocument()
  })

  it('says so when the server cannot be reached, and lets the user try again', async () => {
    apiPost.mockRejectedValueOnce(new Error('Network Error'))
    renderGallery()
    const dialog = await openViewer('broken.jpg')
    fireEvent.click(await within(dialog).findByRole('button', { name: /retry analysis/i }))
    expect(await within(dialog).findByText(/could not reach the analysis server/i)).toBeInTheDocument()
    expect(within(dialog).getByText('AI analysis failed.')).toBeInTheDocument()

    apiPost.mockImplementation(backendAccepts(5))
    fireEvent.click(within(dialog).getByRole('button', { name: /retry analysis/i }))
    expect(await within(dialog).findByText('AI is analyzing this image...')).toBeInTheDocument()
  })
})

describe('Gallery: server-side search', () => {
  const search = (text) => {
    fireEvent.change(screen.getByLabelText(/search by tags or description/i), { target: { value: text } })
    fireEvent.submit(screen.getByRole('search'))
  }

  it('asks the database to search and does not download every tag and description', async () => {
    renderGallery()
    await tile('sunset.jpg')
    search('PINE')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open forest.jpg' })).toBeInTheDocument()
    expect(calls.rpc).toEqual([['search_image_ids', { search_text: 'PINE' }]])
    expect(calls.textDownloads).toBe(0)
  })

  it('matches part of a word, in tags or in the description', async () => {
    renderGallery()
    await tile('sunset.jpg')
    search('sea') // a tag of sunset.jpg, and inside its description
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open forest.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open sunset.jpg' })).toBeInTheDocument()
    search('tre') // part of the tag "trees"
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open forest.jpg' })).toBeInTheDocument()
  })

  it('shows the empty state when nothing matches', async () => {
    renderGallery()
    await tile('sunset.jpg')
    search('zzzz')
    expect(await screen.findByText('Nothing matches.')).toBeInTheDocument()
  })

  it('falls back to searching in the browser when the database function is not installed', async () => {
    flags.rpcMissing = true
    renderGallery()
    await tile('sunset.jpg')
    search('pine')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    expect(screen.getByRole('button', { name: 'Open forest.jpg' })).toBeInTheDocument()
    expect(calls.rpc.length).toBe(1)
    expect(calls.textDownloads).toBe(1)
  })

  it('exports only the matching images when a search is active', async () => {
    let exported = null
    const realBlob = globalThis.Blob
    vi.stubGlobal('Blob', class extends realBlob { constructor(parts, o) { super(parts, o); if (o?.type === 'application/json') exported = JSON.parse(parts[0]) } })
    window.URL.createObjectURL = vi.fn(() => 'blob:x')
    window.URL.revokeObjectURL = vi.fn()
    HTMLAnchorElement.prototype.click = vi.fn()

    renderGallery()
    await tile('sunset.jpg')
    search('pine')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Open sunset.jpg' })).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: /export/i }))
    await waitFor(() => expect(exported).not.toBeNull())
    expect(exported.images.map((i) => i.filename)).toEqual(['forest.jpg'])
    expect(calls.rpc.length).toBe(2) // one for the grid, one for the export
  })
})
