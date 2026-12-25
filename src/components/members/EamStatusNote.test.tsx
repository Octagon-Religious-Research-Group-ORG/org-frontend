// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as TrainingApi from '#/lib/eam-training-api'
import {
  EamStatusNote,
  statusSentence,
  useIsEntheogenApproved,
} from './EamStatusNote'

const mocks = vi.hoisted(() => ({
  auth: {
    isLoading: false,
    isAuthenticated: true,
    getToken: vi.fn<() => Promise<string | undefined>>(),
  },
  fetchEamStatus: vi.fn(),
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('#/lib/eam-training-api', async (original) => ({
  ...(await original<typeof TrainingApi>()),
  fetchEamStatus: mocks.fetchEamStatus,
}))

beforeEach(() => {
  mocks.auth.isLoading = false
  mocks.auth.isAuthenticated = true
  mocks.auth.getToken.mockReset().mockResolvedValue('tok')
  mocks.fetchEamStatus.mockReset().mockResolvedValue({ approved: false })
})
afterEach(cleanup)

function Gate() {
  return <p>{useIsEntheogenApproved() ? 'open' : 'shut'}</p>
}
const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('statusSentence', () => {
  it('never calls a member approved before an admin confirmed it', () => {
    expect(statusSentence({ approved: false })).toBeNull()
    expect(statusSentence({ approved: false, state: 'waiting' })).toContain(
      'still has to confirm',
    )
    expect(statusSentence({ approved: false, state: 'withdrawn' })).toContain(
      'You are not',
    )
    expect(statusSentence({ approved: false, state: 'approved' })).toContain(
      'on hold',
    )
  })

  it('says since when, when the server does', () => {
    expect(statusSentence({ approved: true, state: 'approved' })).toBe(
      'You are an Entheogen-approved Member.',
    )
    expect(
      statusSentence({
        approved: true,
        state: 'approved',
        decidedAt: '2026-12-24T10:00:00Z',
      }),
    ).toBe(
      'You are an Entheogen-approved Member, confirmed on Dec 24, 2026, 10:00 AM.',
    )
  })
})

describe('EamStatusNote', () => {
  it('shows the member their status', async () => {
    mocks.fetchEamStatus.mockResolvedValue({
      approved: true,
      state: 'approved',
    })
    render(<EamStatusNote />)
    expect(
      await screen.findByText('You are an Entheogen-approved Member.'),
    ).toBeTruthy()
    expect(mocks.fetchEamStatus).toHaveBeenCalledWith('tok')
  })

  it('stays away from a member who never took the test', async () => {
    const { container } = render(<EamStatusNote />)
    await settle()
    expect(container.innerHTML).toBe('')
  })
})

describe('useIsEntheogenApproved', () => {
  it('opens only on the server’s yes', async () => {
    mocks.fetchEamStatus.mockResolvedValue({
      approved: true,
      state: 'approved',
    })
    render(<Gate />)
    expect(screen.getByText('shut')).toBeTruthy()
    expect(await screen.findByText('open')).toBeTruthy()
  })

  it('stays shut signed out, while loading, without a token, on failure', async () => {
    mocks.auth.isAuthenticated = false
    render(<Gate />)
    cleanup()
    mocks.auth.isAuthenticated = true
    mocks.auth.isLoading = true
    render(<Gate />)
    cleanup()
    mocks.auth.isLoading = false
    mocks.auth.getToken.mockResolvedValueOnce(undefined)
    render(<Gate />)
    await settle()
    expect(mocks.fetchEamStatus).not.toHaveBeenCalled()
    cleanup()
    mocks.fetchEamStatus.mockRejectedValueOnce(new Error('offline'))
    render(<Gate />)
    await settle()
    expect(screen.getByText('shut')).toBeTruthy()
  })

  it('ignores an answer that comes after the page was left', async () => {
    let finish: (value: unknown) => void = () => undefined
    mocks.fetchEamStatus.mockReturnValue(
      new Promise((resolve) => (finish = resolve)),
    )
    const { unmount } = render(<Gate />)
    await settle()
    unmount()
    finish({ approved: true, state: 'approved' })
    await settle()
    expect(screen.queryByText('open')).toBeNull()
  })
})
