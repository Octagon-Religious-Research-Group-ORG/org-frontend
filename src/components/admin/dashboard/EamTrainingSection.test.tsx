// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '#/lib/api'
import type * as TrainingApi from '#/lib/eam-training-api'
import { ADMINS_ONLY } from './admin-shared'
import { EamTrainingSection } from './EamTrainingSection'

const mocks = vi.hoisted(() => ({
  auth: {
    isLoading: false,
    isAuthenticated: true,
    getToken: vi.fn<() => Promise<string | undefined>>(),
  },
  fetchCourse: vi.fn(),
  saveLesson: vi.fn(),
  saveQuestion: vi.fn(),
  savePassPercent: vi.fn(),
  removeItem: vi.fn(),
  moveItem: vi.fn(),
  publishCourse: vi.fn(),
  setTrainingOpen: vi.fn(),
}))
vi.mock('#/lib/auth', () => ({ useOrgAuth: () => mocks.auth }))
vi.mock('#/lib/eam-training-api', async (original) => ({
  ...(await original<typeof TrainingApi>()),
  fetchCourse: mocks.fetchCourse,
  saveLesson: mocks.saveLesson,
  saveQuestion: mocks.saveQuestion,
  savePassPercent: mocks.savePassPercent,
  removeItem: mocks.removeItem,
  moveItem: mocks.moveItem,
  publishCourse: mocks.publishCourse,
  setTrainingOpen: mocks.setTrainingOpen,
}))
vi.mock('./EamHolders', () => ({ EamHolders: () => <p>holders stub</p> }))

// Synthetic: letters, not training.
const course = {
  revision: 7,
  open: false,
  passPercent: 80,
  lessons: [
    { id: 'l1', title: 'Lesson A', body: 'Text A' },
    { id: 'l2', title: 'Lesson B', body: 'Text B' },
  ],
  questions: [
    {
      id: 'q1',
      text: 'Question 1',
      options: [
        { id: 'a', text: 'Yes' },
        { id: 'b', text: 'No' },
      ],
      correctOptionId: 'b',
      lessonId: 'l2',
    },
  ],
  problems: [] as Array<string>,
}
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  mocks.auth.getToken.mockReset().mockResolvedValue('tok')
  mocks.fetchCourse.mockReset().mockResolvedValue(course)
  for (const write of [
    mocks.saveLesson,
    mocks.saveQuestion,
    mocks.savePassPercent,
    mocks.removeItem,
    mocks.moveItem,
    mocks.publishCourse,
    mocks.setTrainingOpen,
  ]) {
    write.mockReset().mockResolvedValue({ ...course, revision: 8 })
  }
})
afterEach(cleanup)

async function open() {
  const user = userEvent.setup()
  render(<EamTrainingSection />)
  await screen.findByText('holders stub')
  return user
}

describe('EamTrainingSection', () => {
  it('says it is off, and why the sample cannot be published', async () => {
    mocks.fetchCourse.mockResolvedValue({
      ...course,
      problems: ['Replace everything marked [SAMPLE].'],
    })
    await open()
    expect(screen.getByText(/The training is OFF/).textContent).toContain(
      'Nothing is published yet.',
    )
    expect(screen.getByText('Replace everything marked [SAMPLE].')).toBeTruthy()
    expect(button('Publish the training')).toHaveProperty('disabled', true)
    expect(button('Switch it on')).toHaveProperty('disabled', true)
  })

  it('publishes, then switches on and off', async () => {
    const published = { ...course, revision: 8, publishedVersion: 1 }
    mocks.publishCourse.mockResolvedValue(published)
    mocks.setTrainingOpen.mockResolvedValueOnce({ ...published, open: true })
    const user = await open()
    await user.click(button('Publish the training'))
    expect(mocks.publishCourse).toHaveBeenCalledWith('tok', 7)
    expect(await screen.findByText(/Version 1 is published/)).toBeTruthy()
    await user.click(button('Switch it on'))
    expect(mocks.setTrainingOpen).toHaveBeenCalledWith('tok', true)
    expect(await screen.findByText(/The training is ON/)).toBeTruthy()
    await user.click(button('Switch it off'))
    expect(mocks.setTrainingOpen).toHaveBeenLastCalledWith('tok', false)
  })

  it('adds and edits a lesson, on the newest revision', async () => {
    const user = await open()
    await user.click(button('Add a lesson'))
    await user.click(button('Cancel'))
    await user.click(button('Add a lesson'))
    await user.type(screen.getByLabelText('Lesson title'), 'New')
    await user.type(screen.getByLabelText(/^Lesson text/), 'Words')
    await user.click(button('Save lesson'))
    expect(mocks.saveLesson).toHaveBeenCalledWith('tok', 7, {
      title: 'New',
      body: 'Words',
    })
    await user.click(
      await screen.findByRole('button', { name: 'Edit Lesson A' }),
    )
    await user.type(screen.getByLabelText('Lesson title'), '!')
    await user.click(button('Save lesson'))
    expect(mocks.saveLesson).toHaveBeenLastCalledWith('tok', 8, {
      id: 'l1',
      title: 'Lesson A!',
      body: 'Text A',
    })
  })

  it('adds a question only once a right answer is marked', async () => {
    const user = await open()
    await user.click(button('Add a question'))
    await user.type(screen.getByLabelText('Question'), 'New?')
    await user.type(screen.getByLabelText('Option 1'), 'One')
    await user.type(screen.getByLabelText('Option 2'), 'Two')
    await user.click(button('Add an option'))
    await user.type(screen.getByLabelText('Option 3'), 'Three')
    await user.click(button('Save question'))
    expect(mocks.saveQuestion).not.toHaveBeenCalled()
    // Marking an option and removing it leaves none marked.
    await user.click(screen.getByLabelText('Option 3 is right'))
    await user.click(button('Remove the last option'))
    expect(button('Remove the last option')).toHaveProperty('disabled', true)
    await user.click(button('Save question'))
    expect(mocks.saveQuestion).not.toHaveBeenCalled()
    await user.click(screen.getByLabelText('Option 1 is right'))
    await user.click(button('Save question'))
    expect(mocks.saveQuestion).toHaveBeenCalledWith('tok', 7, {
      text: 'New?',
      options: ['One', 'Two'],
      correct: 0,
    })
  })

  it('opens a question with what it holds, and keeps the mark when another option goes', async () => {
    const user = await open()
    await user.click(button('Edit Question 1'))
    expect(screen.getByLabelText('Option 2 is right')).toHaveProperty(
      'checked',
      true,
    )
    await user.click(button('Add an option'))
    await user.click(button('Remove the last option'))
    await user.selectOptions(
      screen.getByLabelText('Lesson to read again after a wrong answer'),
      'Lesson A',
    )
    await user.click(button('Save question'))
    expect(mocks.saveQuestion).toHaveBeenCalledWith('tok', 7, {
      id: 'q1',
      text: 'Question 1',
      options: ['Yes', 'No'],
      correct: 1,
      lessonId: 'l1',
    })
  })

  it('moves, and removes only on a second press', async () => {
    const user = await open()
    expect(button('Move up Lesson A')).toHaveProperty('disabled', true)
    await user.click(button('Move down Lesson A'))
    expect(mocks.moveItem).toHaveBeenCalledWith(
      'tok',
      7,
      'lessons',
      'l1',
      'down',
    )
    await user.click(button('Move up Lesson B'))
    expect(mocks.moveItem).toHaveBeenLastCalledWith(
      'tok',
      8,
      'lessons',
      'l2',
      'up',
    )
    await user.click(button('Remove Question 1…'))
    expect(mocks.removeItem).not.toHaveBeenCalled()
    await user.click(button('Remove for good Question 1'))
    expect(mocks.removeItem).toHaveBeenCalledWith('tok', 8, 'questions', 'q1')
  })

  it('saves the pass mark', async () => {
    const user = await open()
    const field = screen.getByLabelText('Pass mark, in percent')
    await user.clear(field)
    await user.type(field, '90')
    await user.click(button('Save pass mark'))
    expect(mocks.savePassPercent).toHaveBeenCalledWith('tok', 7, 90)
  })

  it('shows why a change was refused and keeps the form open', async () => {
    mocks.saveLesson.mockRejectedValue(
      new ApiError('The training was changed in another window.', 409),
    )
    const user = await open()
    await user.click(button('Edit Lesson A'))
    await user.click(button('Save lesson'))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'another window',
    )
    expect(screen.getByLabelText('Lesson title')).toBeTruthy()
  })

  it('shows nothing of it to anyone who is not an admin', async () => {
    mocks.fetchCourse.mockRejectedValue(new ApiError('Forbidden', 403))
    render(<EamTrainingSection />)
    const section = screen.getByRole('region', { name: 'EaM training' })
    expect((await within(section).findByRole('alert')).textContent).toBe(
      ADMINS_ONLY,
    )
    expect(screen.queryByText('holders stub')).toBeNull()
  })
})
