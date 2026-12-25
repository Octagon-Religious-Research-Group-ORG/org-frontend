import { memberRequest } from './membership-api'

/** The server's limits; a longer text is refused there too. */
export const MAX_LESSON_TITLE_LENGTH = 160
export const MAX_LESSON_BODY_LENGTH = 20_000
export const MAX_QUESTION_LENGTH = 1_000
export const MAX_OPTION_LENGTH = 500
export const MIN_OPTIONS = 2
export const MAX_OPTIONS = 6
export const MIN_PASS_PERCENT = 50
export const MAX_WITHDRAW_REASON_LENGTH = 500

export type EamState = 'waiting' | 'approved' | 'withdrawn'

/** The member's own status; `approved` is the one thing a gate reads. */
export interface EamTrainingStatus {
  approved: boolean
  /** Absent before a first pass. */
  state?: EamState
  passedAt?: string
  decidedAt?: string
}

export interface Lesson {
  id: string
  title: string
  body: string
}

export interface TestOption {
  id: string
  text: string
}

/** A question as a member gets it: the server never sends the right answer. */
export interface TestQuestion {
  id: string
  text: string
  options: Array<TestOption>
}

export interface OpenTraining {
  open: true
  block?: undefined
  version: number
  passPercent: number
  lessons: Array<Lesson>
  questions: Array<TestQuestion>
  attemptsLeft: number
  status: EamTrainingStatus
  passedThisVersion: boolean
}

export type Training =
  { open: false } | { open: true; block: 'needs-approved-page' } | OpenTraining

export interface TestResult {
  passed: boolean
  score: number
  total: number
  /** Titles of the lessons behind the wrong answers. */
  readAgain: Array<string>
  attemptsLeft: number
  status: EamTrainingStatus
}

export function fetchTraining(token: string) {
  return memberRequest<Training>('/me/eam-training', { token })
}

export function fetchEamStatus(token: string) {
  return memberRequest<EamTrainingStatus>('/me/eam-training/status', { token })
}

export function submitTest(
  token: string,
  version: number,
  answers: Array<{ questionId: string; optionId: string }>,
) {
  return memberRequest<TestResult>('/me/eam-training/attempts', {
    method: 'POST',
    token,
    body: JSON.stringify({ version, answers }),
  })
}

/** A question as the admin editor gets it. */
export interface CourseQuestion extends TestQuestion {
  correctOptionId: string
  lessonId?: string
}

export interface Course {
  /** What each change is based on; a stale one is refused. */
  revision: number
  open: boolean
  publishedVersion?: number
  passPercent: number
  lessons: Array<Lesson>
  questions: Array<CourseQuestion>
  /** What still stops it being published. */
  problems: Array<string>
}

export type ItemKind = 'lessons' | 'questions'

const ADMIN = '/admin/eam-training'

function send(
  token: string,
  method: 'PUT' | 'POST' | 'DELETE',
  path: string,
  body?: object,
) {
  return memberRequest<Course>(`${ADMIN}${path}`, {
    method,
    token,
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
}

const itemPath = (kind: ItemKind, id: string) =>
  `/draft/${kind}/${encodeURIComponent(id)}`

export function fetchCourse(token: string) {
  return memberRequest<Course>(ADMIN, { token })
}

export function saveLesson(
  token: string,
  baseRevision: number,
  lesson: { id?: string; title: string; body: string },
) {
  return send(token, 'PUT', '/draft/lessons', { baseRevision, ...lesson })
}

export function saveQuestion(
  token: string,
  baseRevision: number,
  question: {
    id?: string
    text: string
    options: Array<string>
    correct: number
    lessonId?: string
  },
) {
  return send(token, 'PUT', '/draft/questions', { baseRevision, ...question })
}

export function savePassPercent(
  token: string,
  baseRevision: number,
  passPercent: number,
) {
  return send(token, 'PUT', '/draft/pass-percent', {
    baseRevision,
    passPercent,
  })
}

export function removeItem(
  token: string,
  baseRevision: number,
  kind: ItemKind,
  id: string,
) {
  return send(
    token,
    'DELETE',
    `${itemPath(kind, id)}?baseRevision=${baseRevision}`,
  )
}

export function moveItem(
  token: string,
  baseRevision: number,
  kind: ItemKind,
  id: string,
  direction: 'up' | 'down',
) {
  return send(token, 'POST', `${itemPath(kind, id)}/move`, {
    baseRevision,
    direction,
  })
}

export function publishCourse(token: string, baseRevision: number) {
  return send(token, 'POST', '/publish', { baseRevision })
}

export function setTrainingOpen(token: string, open: boolean) {
  return send(token, 'PUT', '/open', { open })
}

/** One member's training record, for admins. */
export interface Holder {
  recordId: string
  state: EamState
  userId: string
  page?: { slug: string; displayName: string }
  passedAt: string
  passedVersion: number
  score: number
  total: number
  decidedAt?: string
}

export function fetchHolders(token: string, state: EamState, page: number) {
  return memberRequest<{ members: Array<Holder>; hasMore: boolean }>(
    `${ADMIN}/members?state=${state}&page=${page}`,
    { token },
  )
}

export function approveHolder(token: string, recordId: string) {
  return memberRequest<{ state: EamState }>(
    `${ADMIN}/members/${encodeURIComponent(recordId)}/approve`,
    { method: 'POST', token },
  )
}

export function withdrawHolder(
  token: string,
  recordId: string,
  reason: string,
) {
  return memberRequest<{ state: EamState }>(
    `${ADMIN}/members/${encodeURIComponent(recordId)}/withdraw`,
    { method: 'POST', token, body: JSON.stringify({ reason }) },
  )
}
