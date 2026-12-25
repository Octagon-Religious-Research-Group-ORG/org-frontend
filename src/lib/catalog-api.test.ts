import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import type * as Api from './api'
import {
  addCategory,
  addOffering,
  fetchCatalog,
  orderCategories,
  orderOfferings,
  renameCategory,
  setAvailability,
  updateOffering,
  uploadOfferingPicture,
} from './catalog-api'
import type { OfferingInput } from './catalog-api'
import { CATALOG_DAILY_LIMIT } from './membership-api'

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }))
vi.mock('./api', async (original) => ({
  ...(await original<typeof Api>()),
  apiRequest: mocks.apiRequest,
}))

const input = { name: 'Sample' } as OfferingInput

beforeEach(() => {
  mocks.apiRequest.mockReset().mockResolvedValue({})
})

describe('catalogue calls', () => {
  it.each([
    ['fetchCatalog', () => fetchCatalog('tok'), '', undefined, undefined],
    ['addOffering', () => addOffering('tok', input), '/items', 'POST', input],
    [
      'updateOffering',
      () => updateOffering('tok', 'a b', 3, input),
      '/items/a%20b',
      'PUT',
      { ...input, baseRevision: 3 },
    ],
    [
      'setAvailability',
      () => setAvailability('tok', 'a', 'paused'),
      '/items/a/availability',
      'PUT',
      { availability: 'paused' },
    ],
    [
      'orderOfferings',
      () => orderOfferings('tok', ['b', 'a']),
      '/item-order',
      'PUT',
      { slugs: ['b', 'a'] },
    ],
    [
      'addCategory',
      () => addCategory('tok', 'New'),
      '/categories',
      'POST',
      { name: 'New' },
    ],
    [
      'renameCategory',
      () => renameCategory('tok', 'a', 'New'),
      '/categories/a',
      'PUT',
      { name: 'New' },
    ],
    [
      'orderCategories',
      () => orderCategories('tok', ['b']),
      '/category-order',
      'PUT',
      { slugs: ['b'] },
    ],
  ])('%s', async (_name, call, path, method, body) => {
    await call()
    const [sentPath, options] = mocks.apiRequest.mock.calls[0]
    expect(sentPath).toBe(`/admin/offerings${path}`)
    expect(options.token).toBe('tok')
    expect(options.method).toBe(method)
    expect(options.body && JSON.parse(options.body)).toEqual(body)
  })

  it('sends a picture as a file', async () => {
    const picture = new File(['x'], 'a.png', { type: 'image/png' })
    await uploadOfferingPicture('tok', picture)
    const [path, options] = mocks.apiRequest.mock.calls[0]
    expect(path).toBe('/admin/offerings/pictures')
    expect((options.body as FormData).get('picture')).toBeInstanceOf(File)
  })

  it('keeps the server’s own words when the day’s changes are used up', async () => {
    const refusal = new ApiError(
      'Come back tomorrow.',
      429,
      CATALOG_DAILY_LIMIT,
    )
    mocks.apiRequest.mockRejectedValue(refusal)
    await expect(fetchCatalog('tok')).rejects.toBe(refusal)
  })
})
