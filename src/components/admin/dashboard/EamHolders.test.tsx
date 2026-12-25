// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as TrainingApi from '#/lib/eam-training-api'
import { EamHolders } from './EamHolders'

const mocks = vi.hoisted(() => ({
  auth: {
    isLoading: false,
    isAuthenticated: true,
    getToken: vi.fn<() => Promise<string | undefined>>(),
  },
  fetchHolders: vi.fn(),
  approveHolder: vi.fn(),
  withdrawHolder: vi.fn(),
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('@tanstack/react-router', async () => ({
  Link: (await import('./test-helpers')).FakeLink,
}))
vi.mock('#/lib/eam-training-api', async (original) => ({
  ...(await original<typeof TrainingApi>()),
  fetchHolders: mocks.fetchHolders,
  approveHolder: mocks.approveHolder,
  withdrawHolder: mocks.withdrawHolder,
}))

const holder = {
  recordId: 'r1',
  state: 'waiting',
  userId: 'user_1',
  page: { slug: 'ana', displayName: 'Ana Example' },
  passedAt: '2026-12-24T10:00:00Z',
  passedVersion: 2,
  score: 9,
  total: 10,
}
const list = (...members: Array<object>) => ({ members, hasMore: false })
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  mocks.auth.getToken.mockReset().mockResolvedValue('tok')
  mocks.fetchHolders.mockReset().mockResolvedValue(list(holder))
  mocks.approveHolder.mockReset().mockResolvedValue({ state: 'approved' })
  mocks.withdrawHolder.mockReset().mockResolvedValue({ state: 'withdrawn' })
})
afterEach(cleanup)

describe('EamHolders', () => {
  it('starts with who is waiting, and confirms one', async () => {
    const user = userEvent.setup()
    render(<EamHolders />)
    const link = await screen.findByRole('link', { name: 'Ana Example' })
    expect(link.getAttribute('href')).toBe('/ana')
    expect(
      screen.getByText(
        'Passed version 2 on Dec 24, 2026, 10:00 AM with 9 of 10',
      ),
    ).toBeTruthy()
    expect(mocks.fetchHolders).toHaveBeenCalledWith('tok', 'waiting', 1)
    mocks.fetchHolders.mockResolvedValue(list())
    await user.click(button('Confirm Ana Example'))
    expect(mocks.approveHolder).toHaveBeenCalledWith('tok', 'r1')
    expect(
      await screen.findByText('Nobody is waiting to be confirmed.'),
    ).toBeTruthy()
  })

  it('lists who holds the status, and withdraws it with a reason', async () => {
    const user = userEvent.setup()
    render(<EamHolders />)
    await screen.findByText('Ana Example')
    mocks.fetchHolders.mockResolvedValue({
      members: [
        { ...holder, state: 'approved', decidedAt: '2026-12-25T10:00:00Z' },
      ],
      hasMore: true,
    })
    await user.click(button('Entheogen-approved'))
    expect(await screen.findByText(/last decision Dec 25, 2026/)).toBeTruthy()
    expect(
      screen.queryByRole('button', { name: 'Confirm Ana Example' }),
    ).toBeNull()
    await user.click(button('Withdraw Ana Example…'))
    await user.click(button('Cancel'))
    await user.click(button('Withdraw Ana Example…'))
    await user.type(
      screen.getByLabelText('Why (admins only, kept in the log)'),
      'Asked to',
    )
    await user.click(button('Save the decision'))
    expect(mocks.withdrawHolder).toHaveBeenCalledWith('tok', 'r1', 'Asked to')
    await user.click(await screen.findByRole('button', { name: 'Older' }))
    expect(mocks.fetchHolders).toHaveBeenLastCalledWith('tok', 'approved', 2)
  })

  it('offers no confirmation for a member whose page is gone', async () => {
    mocks.fetchHolders.mockResolvedValue(list({ ...holder, page: undefined }))
    render(<EamHolders />)
    expect(
      await screen.findByText('A member with no approved page'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Confirm/ })).toBeNull()
    expect(
      button('Do not confirm A member with no approved page…'),
    ).toBeTruthy()
  })

  it('leaves a withdrawn record alone, and says why a decision failed', async () => {
    const user = userEvent.setup()
    mocks.approveHolder.mockRejectedValue(new Error('Reload the list.'))
    render(<EamHolders />)
    await user.click(
      await screen.findByRole('button', { name: 'Confirm Ana Example' }),
    )
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Reload the list.',
    )
    mocks.fetchHolders.mockResolvedValue(
      list({ ...holder, state: 'withdrawn' }),
    )
    await user.click(button('Not confirmed or withdrawn'))
    await screen.findByText('Ana Example')
    expect(screen.queryByRole('button', { name: /Ana Example/ })).toBeNull()
  })
})
