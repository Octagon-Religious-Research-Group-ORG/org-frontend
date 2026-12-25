import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  approveHolder,
  fetchCourse,
  fetchEamStatus,
  fetchHolders,
  fetchTraining,
  moveItem,
  publishCourse,
  removeItem,
  saveLesson,
  savePassPercent,
  saveQuestion,
  setTrainingOpen,
  submitTest,
  withdrawHolder,
} from './eam-training-api'

const mocks = vi.hoisted(() => ({ memberRequest: vi.fn() }))
vi.mock('./membership-api', () => ({ memberRequest: mocks.memberRequest }))

beforeEach(() => mocks.memberRequest.mockReset().mockResolvedValue('answer'))

const sent = (path: string, method?: string, body?: object) =>
  expect(mocks.memberRequest).toHaveBeenLastCalledWith(path, {
    token: 'tok',
    ...(method ? { method } : {}),
    ...(body ? { body: JSON.stringify(body) } : {}),
  })

describe('eam-training-api', () => {
  it('reads the training and the status, and sends a test', async () => {
    await expect(fetchTraining('tok')).resolves.toBe('answer')
    sent('/me/eam-training')
    await fetchEamStatus('tok')
    sent('/me/eam-training/status')
    const answers = [{ questionId: 'q', optionId: 'o' }]
    await submitTest('tok', 2, answers)
    sent('/me/eam-training/attempts', 'POST', { version: 2, answers })
  })

  it('edits the course on the revision the admin saw', async () => {
    await fetchCourse('tok')
    sent('/admin/eam-training')
    const lesson = { title: 'T', body: 'B' }
    await saveLesson('tok', 1, lesson)
    sent('/admin/eam-training/draft/lessons', 'PUT', {
      baseRevision: 1,
      ...lesson,
    })
    const question = { text: 'Q', options: ['a', 'b'], correct: 1 }
    await saveQuestion('tok', 2, question)
    sent('/admin/eam-training/draft/questions', 'PUT', {
      baseRevision: 2,
      ...question,
    })
    await savePassPercent('tok', 3, 90)
    sent('/admin/eam-training/draft/pass-percent', 'PUT', {
      baseRevision: 3,
      passPercent: 90,
    })
    await removeItem('tok', 4, 'lessons', 'a/b')
    sent('/admin/eam-training/draft/lessons/a%2Fb?baseRevision=4', 'DELETE')
    await moveItem('tok', 5, 'questions', 'q1', 'up')
    sent('/admin/eam-training/draft/questions/q1/move', 'POST', {
      baseRevision: 5,
      direction: 'up',
    })
    await publishCourse('tok', 6)
    sent('/admin/eam-training/publish', 'POST', { baseRevision: 6 })
    await setTrainingOpen('tok', true)
    sent('/admin/eam-training/open', 'PUT', { open: true })
  })

  it('lists and decides members', async () => {
    await fetchHolders('tok', 'waiting', 2)
    sent('/admin/eam-training/members?state=waiting&page=2')
    await approveHolder('tok', 'r1')
    sent('/admin/eam-training/members/r1/approve', 'POST')
    await withdrawHolder('tok', 'r1', 'why')
    sent('/admin/eam-training/members/r1/withdraw', 'POST', { reason: 'why' })
  })
})
