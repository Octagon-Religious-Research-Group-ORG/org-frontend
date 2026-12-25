// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as TrainingApi from '#/lib/eam-training-api'
import { EamTrainingPanel } from './EamTrainingPanel'

const mocks = vi.hoisted(() => ({
  auth: {
    isLoading: false,
    isAuthenticated: true,
    getToken: vi.fn<() => Promise<string | undefined>>(),
  },
  fetchTraining: vi.fn(),
  submitTest: vi.fn(),
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('#/lib/eam-training-api', async (original) => ({
  ...(await original<typeof TrainingApi>()),
  fetchTraining: mocks.fetchTraining,
  submitTest: mocks.submitTest,
}))

// Synthetic: letters, not training.
const training = {
  open: true,
  version: 3,
  passPercent: 80,
  lessons: [
    { id: 'l1', title: 'Lesson A', body: 'First part\n\nSecond part' },
    { id: 'l2', title: 'Lesson B', body: 'Text B' },
  ],
  questions: ['q1', 'q2'].map((id) => ({
    id,
    text: `Question ${id}`,
    options: [
      { id: `${id}-a`, text: `${id} yes` },
      { id: `${id}-b`, text: `${id} no` },
    ],
  })),
  attemptsLeft: 3,
  status: { approved: false },
  passedThisVersion: false,
}
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  mocks.auth.getToken.mockReset().mockResolvedValue('tok')
  mocks.fetchTraining.mockReset().mockResolvedValue(training)
  mocks.submitTest.mockReset()
})
afterEach(cleanup)

/** Reads to the last lesson, starts the test and answers both questions. */
async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Next lesson' }))
  await user.click(button('Take the test'))
  await user.click(screen.getByLabelText('q1 yes'))
  expect(screen.getByText('1 question still to answer.')).toBeTruthy()
  await user.click(screen.getByLabelText('q2 no'))
}

describe('EamTrainingPanel', () => {
  it.each([
    ['closed', { open: false }],
    ['not for this reader', { open: true, block: 'needs-approved-page' }],
  ])('shows nothing when the training is %s', async (_why, answer) => {
    mocks.fetchTraining.mockResolvedValue(answer)
    const { container } = render(<EamTrainingPanel />)
    await new Promise((resolve) => setTimeout(resolve))
    expect(mocks.fetchTraining).toHaveBeenCalled()
    expect(container.innerHTML).toBe('')
  })

  it('leads through the lessons, focus and all, before the test', async () => {
    const user = userEvent.setup()
    render(<EamTrainingPanel />)
    expect(await screen.findByText('First part')).toBeTruthy()
    expect(screen.getByText('Second part')).toBeTruthy()
    expect(screen.getByText('Lesson 1 of 2')).toBeTruthy()
    // Opening the page takes nobody's focus.
    expect(document.activeElement).toBe(document.body)
    expect(screen.queryByRole('button', { name: 'Take the test' })).toBeNull()
    await user.click(button('Next lesson'))
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Lesson B' }),
    )
    await user.click(button('Previous lesson'))
    expect(screen.getByText('First part')).toBeTruthy()
  })

  it('sends the answers and says a pass still needs an admin', async () => {
    const user = userEvent.setup()
    mocks.submitTest.mockResolvedValue({
      passed: true,
      score: 2,
      total: 2,
      readAgain: [],
      attemptsLeft: 2,
      status: { approved: false, state: 'waiting' },
    })
    render(<EamTrainingPanel />)
    await answerAll(user)
    await user.click(button('Finish the test'))
    expect((await screen.findByRole('status')).textContent).toBe(
      'You passed: 2 of 2 right.',
    )
    expect(mocks.submitTest).toHaveBeenCalledWith('tok', 3, [
      { questionId: 'q1', optionId: 'q1-a' },
      { questionId: 'q2', optionId: 'q2-b' },
    ])
    expect(screen.getByText(/still has to confirm/)).toBeTruthy()
    await user.click(button('Next lesson'))
    expect(screen.queryByRole('button', { name: 'Take the test' })).toBeNull()
  })

  it('names the lessons to read again, and stops at the last try', async () => {
    const user = userEvent.setup()
    mocks.submitTest.mockResolvedValue({
      passed: false,
      score: 1,
      total: 2,
      readAgain: ['Lesson B'],
      attemptsLeft: 0,
      status: { approved: false },
    })
    render(<EamTrainingPanel />)
    await answerAll(user)
    await user.click(button('Finish the test'))
    const result = await screen.findByRole('status')
    expect(result.textContent).toContain('Not passed this time: 1 of 2 right.')
    expect(result.textContent).toContain('Lesson B')
    expect(screen.getByText(/No tests left for now/)).toBeTruthy()
    await user.click(button('Next lesson'))
    expect(button('Take the test')).toHaveProperty('disabled', true)
  })

  it('cannot be sent half answered, and can be left', async () => {
    const user = userEvent.setup()
    render(<EamTrainingPanel />)
    await user.click(await screen.findByRole('button', { name: 'Next lesson' }))
    await user.click(button('Take the test'))
    expect(screen.getByText('2 questions still to answer.')).toBeTruthy()
    expect(button('Finish the test')).toHaveProperty('disabled', true)
    await user.click(button('Back to the lessons'))
    expect(screen.getByText('Text B')).toBeTruthy()
  })

  it('keeps the answers when the server refuses, and says why', async () => {
    const user = userEvent.setup()
    mocks.submitTest.mockRejectedValue(new Error('The training was updated.'))
    render(<EamTrainingPanel />)
    await answerAll(user)
    await user.click(button('Finish the test'))
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The training was updated.',
    )
    expect(screen.getByLabelText('q1 yes')).toHaveProperty('checked', true)
  })

  it('offers no second test to a member who passed this version', async () => {
    mocks.fetchTraining.mockResolvedValue({
      ...training,
      lessons: [training.lessons[0]],
      passedThisVersion: true,
      status: { approved: true, state: 'approved' },
    })
    render(<EamTrainingPanel />)
    expect(
      await screen.findByText('You are an Entheogen-approved Member.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Take the test' })).toBeNull()
  })
})
