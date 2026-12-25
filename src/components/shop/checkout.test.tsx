// @vitest-environment jsdom
// The confirmation page (src/routes/offerings.checkout.tsx) and the lines that
// are no longer offered. Synthetic data only.

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type * as Api from '#/lib/api'
import type * as Router from '@tanstack/react-router'
import { Route } from '#/routes/offerings.checkout'

const mocks = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  navigate: vi.fn(),
  auth: { getToken: () => Promise.resolve('tok') },
  removeItem: vi.fn(),
}))
vi.mock('#/lib/api', async (original) => ({
  ...(await original<typeof Api>()),
  apiRequest: mocks.apiRequest,
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('#/lib/cart', () => ({
  useCart: () => ({
    cart,
    loading: false,
    refresh: () => Promise.resolve(),
    removeItem: mocks.removeItem,
  }),
}))
vi.mock('./MemberGate', () => ({
  MemberGate: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('./ShopShell', () => ({
  ShopShell: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof Router>()),
  Link: ({ children }: { children: ReactNode }) => <a href="/x">{children}</a>,
  useNavigate: () => mocks.navigate,
}))

let cart: Record<string, unknown> = {}

const profile = {
  preferredName: 'Sample Member',
  email: 'member@example.test',
  membershipType: 'private',
  contactMethod: 'email',
  contactHandle: 'member@example.test',
  shippingAddress: {
    recipientName: 'Sample Member',
    line1: '1 Example St',
    city: 'Nashville',
    state: 'TN',
    postalCode: '37201',
  },
}

const Page = Route.options.component!
// The router splits a page from its route; have it here before the clock runs.
beforeAll(() => Page.preload?.())
const record = () => screen.findByRole('button', { name: 'Record request' })
const orders = () =>
  mocks.apiRequest.mock.calls.filter(([path]) => path === '/orders')

beforeEach(() => {
  cart = {
    id: 'cart',
    items: [
      { itemId: '1', productName: 'Sample', imageUrl: '/offerings/a.webp' },
    ],
    unavailableItems: [],
    suggestedItemsCents: 1000,
    suggestedShippingCents: 1500,
    suggestedTotalCents: 2500,
  }
  mocks.navigate.mockReset().mockResolvedValue(undefined)
  mocks.removeItem.mockReset().mockResolvedValue(undefined)
  mocks.apiRequest
    .mockReset()
    .mockImplementation((path: string) =>
      Promise.resolve(path === '/me' ? profile : { _id: 'order-1' }),
    )
})
afterEach(cleanup)

it('says what is missing and goes there, then records the request', async () => {
  const user = userEvent.setup()
  render(<Page />)
  await user.click(await record())
  expect(screen.getByRole('alert').textContent).toMatch(/Tick the box/)
  const box = screen.getByRole('checkbox')
  expect(document.activeElement).toBe(box)
  expect(orders()).toHaveLength(0)

  await user.keyboard(' ')
  await user.click(await record())
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalled())
  expect(JSON.parse(orders()[0][1].body)).toEqual({
    declaredDonationCents: 2500,
  })
})

it('lets the donation be left blank', async () => {
  const user = userEvent.setup()
  render(<Page />)
  const amount =
    await screen.findByLabelText<HTMLInputElement>(/Intended donation/)
  expect(amount.value).toBe('25.00')
  await user.clear(amount)
  expect(amount.value).toBe('')
  await user.click(screen.getByRole('checkbox'))
  await user.click(await record())
  await waitFor(() => expect(orders()).toHaveLength(1))
  expect(JSON.parse(orders()[0][1].body)).toEqual({})
})

it('keeps the focus when the details open and close', async () => {
  const user = userEvent.setup()
  render(<Page />)
  await user.click(
    await screen.findByRole('button', {
      name: 'Edit member and shipping details',
    }),
  )
  expect(document.activeElement?.textContent).toBe('Your details')
  await user.click(await record())
  expect(screen.getByRole('alert').textContent).toMatch(/Save your member/)
  await user.click(
    screen.getByRole('button', { name: 'Keep them as they were' }),
  )
  expect(document.activeElement?.textContent).toBe('Member and shipping')
})

it('stops at a line that is no longer offered until it is removed', async () => {
  const user = userEvent.setup()
  cart = {
    ...cart,
    unavailableItems: [{ itemId: '9', productSlug: 'old-tool', quantity: 2 }],
  }
  render(<Page />)
  expect(await screen.findByText('2 × old tool')).toBeTruthy()
  await user.click(screen.getByRole('checkbox'))
  await user.click(await record())
  expect(screen.getByRole('alert').textContent).toMatch(/no longer offered/)
  expect(orders()).toHaveLength(0)
  await user.click(screen.getByRole('button', { name: 'Remove old tool' }))
  expect(mocks.removeItem).toHaveBeenCalledWith('9')
  mocks.removeItem.mockRejectedValue(new Error('Synthetic fault'))
  await user.click(screen.getByRole('button', { name: 'Remove old tool' }))
  expect(await screen.findByText('Synthetic fault')).toBeTruthy()
})
