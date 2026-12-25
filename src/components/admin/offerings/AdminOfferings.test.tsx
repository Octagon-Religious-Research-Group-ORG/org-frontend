// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '#/lib/api'
import type * as CatalogApi from '#/lib/catalog-api'
import { MAX_OFFERING_PICTURE_BYTES } from '#/lib/catalog-api'
import { ADMINS_ONLY } from '#/components/admin/dashboard/admin-shared'
import { AdminOfferings } from './AdminOfferings'

const mocks = vi.hoisted(() => ({
  auth: { getToken: vi.fn() },
  api: {
    fetchCatalog: vi.fn(),
    addOffering: vi.fn(),
    updateOffering: vi.fn(),
    setAvailability: vi.fn(),
    orderOfferings: vi.fn(),
    addCategory: vi.fn(),
    renameCategory: vi.fn(),
    orderCategories: vi.fn(),
    uploadOfferingPicture: vi.fn(),
  },
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('#/lib/catalog-api', async (original) => ({
  ...(await original<typeof CatalogApi>()),
  ...mocks.api,
}))
vi.mock('@tanstack/react-router', async () => ({
  Link: (await import('#/components/admin/dashboard/test-helpers')).FakeLink,
}))

const offering = (slug: string, category: string, change: object = {}) => ({
  _id: slug,
  slug,
  name: `Sample ${slug}`,
  category,
  summary: 'Short',
  description: 'Long',
  specifications: [],
  imageUrl: `/offerings/${slug}.webp`,
  imageAlt: 'A sample',
  availability: 'active',
  revision: 1,
  variants: [{ id: 'standard', label: 'Standard', options: {} }],
  ...change,
})
const CATALOG = {
  offerings: [
    offering('a', 'tools'),
    offering('x', 'models', {
      availability: 'paused',
      variants: [
        { id: 'one', label: 'One', options: {} },
        { id: 'two', label: 'Two', options: {} },
      ],
    }),
    offering('b', 'tools'),
  ],
  categories: [
    { slug: 'tools', name: 'Tools' },
    { slug: 'models', name: 'Models' },
    { slug: 'empty', name: 'Empty' },
  ],
}

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name })
const field = (name: string | RegExp) =>
  screen.getByLabelText<HTMLInputElement>(name)
const news = () => screen.findByRole('status')

async function open() {
  const user = userEvent.setup()
  render(<AdminOfferings />)
  await screen.findByRole('button', { name: 'Add an offering' })
  return user
}

beforeEach(() => {
  mocks.auth.getToken.mockReset().mockResolvedValue('tok')
  for (const mock of Object.values(mocks.api)) {
    mock.mockReset().mockResolvedValue({})
  }
  // A fresh object each time, as a real answer is.
  mocks.api.fetchCatalog.mockImplementation(() =>
    Promise.resolve(structuredClone(CATALOG)),
  )
})
afterEach(cleanup)

describe('the list of offerings', () => {
  it('shows nothing to an account that is not an admin', async () => {
    mocks.api.fetchCatalog.mockRejectedValue(new ApiError('No.', 403))
    render(<AdminOfferings />)
    expect(await screen.findByText(ADMINS_ONLY)).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('groups them by category, with the empty ones said to be off the page', async () => {
    await open()
    const tools = within(screen.getByRole('region', { name: 'Tools' }))
    expect(tools.getAllByRole('listitem')).toHaveLength(2)
    expect(
      screen.getByText('Paused (not on the page) · 2 options'),
    ).toBeTruthy()
    expect(
      within(screen.getByRole('region', { name: 'Empty' })).getByText(
        /this tab is not on the page/,
      ),
    ).toBeTruthy()
  })

  it('pauses one, offers another, and moves the focus to the news', async () => {
    const user = await open()
    await user.click(button('Pause Sample a'))
    expect(mocks.api.setAvailability).toHaveBeenCalledWith('tok', 'a', 'paused')
    const said = await news()
    expect(said.textContent).toBe('Sample a: Paused (not on the page).')
    expect(document.activeElement).toBe(said)
    await waitFor(() => expect(mocks.api.fetchCatalog).toHaveBeenCalledTimes(2))
    await user.click(button('Made to order Sample x'))
    expect(mocks.api.setAvailability).toHaveBeenLastCalledWith(
      'tok',
      'x',
      'made-to-order',
    )
  })

  it('moves one past its neighbour in the same category, saved in one go', async () => {
    const user = await open()
    expect(button('Move up Sample a').disabled).toBe(true)
    expect(button('Move down Sample b').disabled).toBe(true)
    await user.click(button('Move down Sample a'))
    // Nothing else can change the list while an order waits to be saved.
    expect(button('Edit Sample a').disabled).toBe(true)
    await user.click(button('Put it back'))
    expect(button('Edit Sample a').disabled).toBe(false)
    await user.click(button('Move up Sample b'))
    expect(mocks.api.orderOfferings).not.toHaveBeenCalled()
    await user.click(button('Save this order'))
    expect(mocks.api.orderOfferings).toHaveBeenCalledWith('tok', [
      'b',
      'x',
      'a',
    ])
    expect(await screen.findByText('The order is saved.')).toBeTruthy()
  })

  it('shows a refusal and reads the list again', async () => {
    const user = await open()
    mocks.api.setAvailability.mockRejectedValue(new ApiError('Changed.', 409))
    await user.click(button('Pause Sample a'))
    expect((await screen.findByRole('alert')).textContent).toBe('Changed.')
    expect(mocks.api.fetchCatalog).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('the offering form', () => {
  it('says what is missing, uploads a picture, then adds the offering', async () => {
    const user = await open()
    await user.click(button('Add an offering'))
    expect(document.activeElement?.textContent).toBe('Add an offering')
    await user.click(button('Save the offering'))
    const problems = await screen.findByRole('alert')
    expect(problems.textContent).toContain('Give the offering a name.')
    expect(document.activeElement).toBe(problems)
    expect(mocks.api.addOffering).not.toHaveBeenCalled()

    mocks.api.uploadOfferingPicture.mockResolvedValue({
      imageUrl: '/offering-pictures/abc',
    })
    await user.upload(
      field(/^Picture/),
      new File(['x'], 'a.png', { type: 'image/png' }),
    )
    await user.type(field(/^What the picture shows/), 'A sample')
    expect(
      screen.getByRole('img', { name: 'A sample' }).getAttribute('src'),
    ).toMatch(/\/api\/v1\/offering-pictures\/abc$/)
    await user.type(field('Name'), 'New one')
    await user.selectOptions(field(/^Category/), 'models')
    await user.selectOptions(field('On the page'), 'active')
    await user.type(field(/^Short line/), 'Short')
    await user.type(field('Description'), 'Long')
    await user.type(field(/^Specifications/), 'One')
    await user.type(field('Option 1: name'), 'Small')
    await user.type(field('Suggested, in $'), '5')
    await user.type(field(/^Details for ORG/), 'size: S')
    await user.click(button('Save the offering'))

    expect(mocks.api.addOffering).toHaveBeenCalledWith('tok', {
      name: 'New one',
      category: 'models',
      availability: 'active',
      summary: 'Short',
      description: 'Long',
      specifications: ['One'],
      imageUrl: '/offering-pictures/abc',
      imageAlt: 'A sample',
      variants: [
        {
          label: 'Small',
          suggestedDonationCents: 500,
          options: [{ name: 'size', value: 'S' }],
        },
      ],
    })
    expect((await news()).textContent).toBe('New one is saved.')
  })

  it('edits one with its revision: options added, moved and removed', async () => {
    const user = await open()
    await user.click(button('Edit Sample x'))
    await user.click(button('Move down One'))
    await user.click(button('Move up One'))
    await user.click(button('Remove One'))
    expect(button('Remove Two').disabled).toBe(true)
    await user.click(button('Add an option'))
    await user.type(field('Option 2: name'), 'Three')
    await user.click(button('Save the offering'))
    const [, slug, revision, input] = mocks.api.updateOffering.mock.calls[0]
    expect([slug, revision]).toEqual(['x', 1])
    expect(input.variants).toEqual([
      { id: 'two', label: 'Two', options: [] },
      { label: 'Three', options: [] },
    ])
  })

  it('keeps the form and its words when a save is refused', async () => {
    const user = await open()
    await user.click(button('Edit Sample a'))
    mocks.api.updateOffering.mockRejectedValue(new ApiError('Changed.', 409))
    await user.type(field('Name'), '!')
    await user.click(button('Save the offering'))
    expect((await screen.findByRole('alert')).textContent).toBe('Changed.')
    expect(field('Name').value).toBe('Sample a!')
  })

  it('asks before leaving changes behind', async () => {
    const user = await open()
    await user.click(button('Edit Sample a'))
    await user.click(button('Back to the list'))
    expect(document.activeElement?.textContent).toBe('Offerings')
    await user.click(button('Edit Sample a'))
    await user.type(field('Name'), '!')
    await user.click(button('Back to the list'))
    expect((await news()).textContent).toBe('Your changes are not saved.')
    await user.click(button('Leave without saving'))
    expect(button('Edit Sample a')).toBeTruthy()
    expect(mocks.api.updateOffering).not.toHaveBeenCalled()
  })

  it('refuses a picture that is too large, and shows what the server refused', async () => {
    const user = await open()
    await user.click(button('Add an offering'))
    const large = new File(['x'], 'big.png', { type: 'image/png' })
    Object.defineProperty(large, 'size', {
      value: MAX_OFFERING_PICTURE_BYTES + 1,
    })
    await user.upload(field(/^Picture/), large)
    expect(screen.getByRole('alert').textContent).toMatch(/over 5 MB/)
    expect(mocks.api.uploadOfferingPicture).not.toHaveBeenCalled()

    mocks.api.uploadOfferingPicture.mockRejectedValue(new Error('Not one.'))
    await user.upload(
      field(/^Picture/),
      new File(['x'], 'a.png', { type: 'image/png' }),
    )
    expect(await screen.findByText('Not one.')).toBeTruthy()
    // Choosing nothing (a cancelled dialog) changes nothing.
    fireEvent.change(field(/^Picture/), { target: { files: [] } })
    expect(screen.getByText('Not one.')).toBeTruthy()
  })

  it('does not save while a picture is on its way', async () => {
    const user = await open()
    await user.click(button('Edit Sample a'))
    let arrive = (_answer: { imageUrl: string }) => {}
    mocks.api.uploadOfferingPicture.mockReturnValue(
      new Promise((resolve) => (arrive = resolve)),
    )
    await user.upload(
      field(/^Picture/),
      new File(['x'], 'a.png', { type: 'image/png' }),
    )
    expect((await news()).textContent).toBe('Uploading…')
    expect(button('Save the offering').disabled).toBe(true)
    arrive({ imageUrl: '/offering-pictures/abc' })
    await waitFor(() =>
      expect(button('Save the offering').disabled).toBe(false),
    )
  })

  it('shows that it is saving, and opens with no category at all', async () => {
    mocks.api.fetchCatalog.mockResolvedValue({ offerings: [], categories: [] })
    const user = await open()
    await user.click(button('Add an offering'))
    expect(field(/^Category/).value).toBe('')
    cleanup()
    mocks.api.fetchCatalog.mockResolvedValue(structuredClone(CATALOG))
    const again = await open()
    mocks.api.updateOffering.mockReturnValue(new Promise(() => {}))
    await again.click(button('Edit Sample a'))
    await again.click(button('Save the offering'))
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeTruthy()
  })
})

describe('the categories', () => {
  it('adds, renames and moves one', async () => {
    const user = await open()
    expect(button('Add it').disabled).toBe(true)
    await user.type(field('A new category'), ' Prints ')
    await user.click(button('Add it'))
    expect(mocks.api.addCategory).toHaveBeenCalledWith('tok', 'Prints')
    expect((await news()).textContent).toBe('Prints is added.')
    expect(field('A new category').value).toBe('')

    expect(button('Rename Tools').disabled).toBe(true)
    await user.type(field('Tab 1'), ' and jigs')
    await user.click(button('Rename Tools'))
    expect(mocks.api.renameCategory).toHaveBeenCalledWith(
      'tok',
      'tools',
      'Tools and jigs',
    )
    expect(await screen.findByText('Tools is now Tools and jigs.')).toBeTruthy()

    await user.click(button('Move down Tools'))
    expect(mocks.api.orderCategories).toHaveBeenLastCalledWith('tok', [
      'models',
      'tools',
      'empty',
    ])
    await screen.findByText('The order of the tabs is saved.')
    await waitFor(() => expect(button('Move up Empty').disabled).toBe(false))
    await user.click(button('Move up Empty'))
    expect(mocks.api.orderCategories).toHaveBeenLastCalledWith('tok', [
      'tools',
      'empty',
      'models',
    ])
  })

  it('shows a refusal', async () => {
    const user = await open()
    mocks.api.addCategory.mockRejectedValue(new Error('Already there.'))
    await user.type(field('A new category'), 'Tools')
    await user.click(button('Add it'))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Already there.',
    )
    expect(field('A new category').value).toBe('Tools')
  })
})
