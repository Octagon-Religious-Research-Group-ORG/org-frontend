import { useId, useState } from 'react'
import {
  buttonStyle,
  dangerStyle,
  fieldStyle,
  labelStyle,
  primaryStyle,
} from '#/components/members/editor-styles'
import {
  fetchCourse,
  MAX_LESSON_BODY_LENGTH,
  MAX_LESSON_TITLE_LENGTH,
  MAX_OPTION_LENGTH,
  MAX_OPTIONS,
  MAX_QUESTION_LENGTH,
  MIN_OPTIONS,
  MIN_PASS_PERCENT,
  moveItem,
  publishCourse,
  removeItem,
  saveLesson,
  savePassPercent,
  saveQuestion,
  setTrainingOpen,
} from '#/lib/eam-training-api'
import type {
  Course,
  CourseQuestion,
  ItemKind,
  Lesson,
} from '#/lib/eam-training-api'
import {
  actionName,
  cardStyle,
  LoadState,
  noteStyle,
  sectionHeading,
  useAdminAction,
  useAdminLoad,
} from './admin-shared'
import { EamHolders } from './EamHolders'

export const TRAINING_EXPLAINED =
  'The training and test behind the Entheogen-approved status. Members see it only after you publish it and switch it on. Passing the test does not give the status by itself: an admin confirms each member. The status changes nothing else on the site.'

type Change = (write: (token: string) => Promise<Course>) => void

interface EditorProps {
  course: Course
  busy: boolean
  change: Change
  close: () => void
}

function LessonForm({
  course,
  busy,
  change,
  close,
  lesson,
}: EditorProps & { lesson?: Lesson }) {
  const [title, setTitle] = useState(lesson?.title ?? '')
  const [body, setBody] = useState(lesson?.body ?? '')
  const field = useId()
  return (
    <form
      className={`${cardStyle} mt-4`}
      onSubmit={(event) => {
        event.preventDefault()
        change((token) =>
          saveLesson(token, course.revision, {
            ...(lesson ? { id: lesson.id } : {}),
            title,
            body,
          }),
        )
      }}
    >
      <label htmlFor={`${field}-title`} className={labelStyle}>
        Lesson title
      </label>
      <input
        id={`${field}-title`}
        required
        className={fieldStyle}
        maxLength={MAX_LESSON_TITLE_LENGTH}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <label htmlFor={`${field}-body`} className={`${labelStyle} mt-4`}>
        Lesson text (a blank line starts a new paragraph)
      </label>
      <textarea
        id={`${field}-body`}
        required
        rows={12}
        className={fieldStyle}
        maxLength={MAX_LESSON_BODY_LENGTH}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <FormButtons busy={busy} close={close} label="Save lesson" />
    </form>
  )
}

function QuestionForm({
  course,
  busy,
  change,
  close,
  question,
}: EditorProps & { question?: CourseQuestion }) {
  const [text, setText] = useState(question?.text ?? '')
  const [options, setOptions] = useState(
    question?.options.map((option) => option.text) ?? ['', ''],
  )
  // A new question has no right answer until the admin marks one.
  const [correct, setCorrect] = useState(
    question?.options.findIndex(({ id }) => id === question.correctOptionId) ??
      -1,
  )
  const [lessonId, setLessonId] = useState(question?.lessonId ?? '')
  const field = useId()
  return (
    <form
      className={`${cardStyle} mt-4`}
      onSubmit={(event) => {
        event.preventDefault()
        change((token) =>
          saveQuestion(token, course.revision, {
            ...(question ? { id: question.id } : {}),
            text,
            options,
            correct,
            ...(lessonId ? { lessonId } : {}),
          }),
        )
      }}
    >
      <label htmlFor={`${field}-text`} className={labelStyle}>
        Question
      </label>
      <textarea
        id={`${field}-text`}
        required
        rows={3}
        className={fieldStyle}
        maxLength={MAX_QUESTION_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <fieldset className="mt-4">
        <legend className={labelStyle}>Options: mark the right one</legend>
        {options.map((option, at) => (
          <div key={at} className="flex items-center gap-3">
            <input
              type="radio"
              required
              name={`${field}-correct`}
              aria-label={`Option ${at + 1} is right`}
              checked={correct === at}
              onChange={() => setCorrect(at)}
            />
            <input
              required
              aria-label={`Option ${at + 1}`}
              className={fieldStyle}
              maxLength={MAX_OPTION_LENGTH}
              value={option}
              onChange={(event) =>
                setOptions(
                  options.map((old, i) =>
                    i === at ? event.target.value : old,
                  ),
                )
              }
            />
          </div>
        ))}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={buttonStyle}
            disabled={options.length === MAX_OPTIONS}
            onClick={() => setOptions([...options, ''])}
          >
            Add an option
          </button>
          <button
            type="button"
            className={buttonStyle}
            disabled={options.length === MIN_OPTIONS}
            onClick={() => {
              const last = options.length - 1
              setOptions(options.slice(0, last))
              if (correct === last) setCorrect(-1)
            }}
          >
            Remove the last option
          </button>
        </div>
      </fieldset>
      <label htmlFor={`${field}-lesson`} className={`${labelStyle} mt-4`}>
        Lesson to read again after a wrong answer
      </label>
      <select
        id={`${field}-lesson`}
        className={fieldStyle}
        value={lessonId}
        onChange={(event) => setLessonId(event.target.value)}
      >
        <option value="">None</option>
        {course.lessons.map((lesson) => (
          <option key={lesson.id} value={lesson.id}>
            {lesson.title}
          </option>
        ))}
      </select>
      <FormButtons busy={busy} close={close} label="Save question" />
    </form>
  )
}

function FormButtons({
  busy,
  close,
  label,
}: {
  busy: boolean
  close: () => void
  label: string
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <button type="submit" className={primaryStyle} disabled={busy}>
        {label}
      </button>
      <button
        type="button"
        className={buttonStyle}
        disabled={busy}
        onClick={close}
      >
        Cancel
      </button>
    </div>
  )
}

function Items({
  kind,
  course,
  busy,
  change,
  onEdit,
}: Omit<EditorProps, 'close'> & {
  kind: ItemKind
  onEdit: (id: string) => void
}) {
  const [removing, setRemoving] = useState('')
  const items =
    kind === 'lessons'
      ? course.lessons.map(({ id, title }) => ({ id, name: title }))
      : course.questions.map(({ id, text }) => ({ id, name: text }))
  const button = (
    label: string,
    name: string,
    onClick: () => void,
    disabled = false,
  ) => (
    <button
      type="button"
      className={label.startsWith('Remove') ? dangerStyle : buttonStyle}
      aria-label={actionName(label, name)}
      disabled={busy || disabled}
      onClick={onClick}
    >
      {label}
    </button>
  )
  return (
    <ol className="mt-4 flex flex-col divide-y divide-[rgba(236,226,196,0.12)]">
      {items.map(({ id, name }, at) => (
        <li key={id} className="py-4">
          <p className="text-sm text-[#f6efd9] [overflow-wrap:anywhere]">
            {at + 1}. {name}
          </p>
          <div className="flex flex-wrap gap-3">
            {button('Edit', name, () => onEdit(id))}
            {button(
              'Move up',
              name,
              () =>
                change((token) =>
                  moveItem(token, course.revision, kind, id, 'up'),
                ),
              at === 0,
            )}
            {button(
              'Move down',
              name,
              () =>
                change((token) =>
                  moveItem(token, course.revision, kind, id, 'down'),
                ),
              at === items.length - 1,
            )}
            {removing === id
              ? button('Remove for good', name, () =>
                  change((token) =>
                    removeItem(token, course.revision, kind, id),
                  ),
                )
              : button('Remove…', name, () => setRemoving(id))}
          </div>
        </li>
      ))}
    </ol>
  )
}

function PassMark({ course, busy, change }: Omit<EditorProps, 'close'>) {
  const [value, setValue] = useState(String(course.passPercent))
  const field = useId()
  return (
    <form
      className="mt-10 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        change((token) =>
          savePassPercent(token, course.revision, Number(value)),
        )
      }}
    >
      <div>
        <label htmlFor={field} className={labelStyle}>
          Pass mark, in percent
        </label>
        <input
          id={field}
          type="number"
          required
          min={MIN_PASS_PERCENT}
          max={100}
          step={1}
          className={fieldStyle}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      <button type="submit" className={buttonStyle} disabled={busy}>
        Save pass mark
      </button>
    </form>
  )
}

function Editor({ loaded }: { loaded: Course }) {
  const [course, setCourse] = useState(loaded)
  /** `lessons:new`, `questions:<id>`, or nothing open. */
  const [editing, setEditing] = useState('')
  const action = useAdminAction()
  const close = () => setEditing('')
  const change: Change = (write) =>
    void action.run(async (token) => {
      setCourse(await write(token))
      close()
    }, close)
  const shared = { course, busy: action.busy, change, close }

  return (
    <>
      <div className={`${cardStyle} mt-6`}>
        <p className="text-sm text-[#f6efd9]">
          {course.open
            ? 'The training is ON: members with an approved page see it.'
            : 'The training is OFF: no member sees it.'}{' '}
          {course.publishedVersion
            ? `Version ${course.publishedVersion} is published; changes below reach members only when you publish again.`
            : 'Nothing is published yet.'}
        </p>
        {course.problems.map((problem) => (
          <p key={problem} className="mt-2 text-sm text-[#d8b26a]">
            {problem}
          </p>
        ))}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={primaryStyle}
            disabled={action.busy || course.problems.length > 0}
            onClick={() =>
              change((token) => publishCourse(token, course.revision))
            }
          >
            Publish the training
          </button>
          <button
            type="button"
            className={buttonStyle}
            disabled={action.busy || !course.publishedVersion}
            onClick={() =>
              change((token) => setTrainingOpen(token, !course.open))
            }
          >
            {course.open ? 'Switch it off' : 'Switch it on'}
          </button>
        </div>
        {action.error && (
          <p role="alert" className="mt-3 text-sm text-[#f1a07a]">
            {action.error}
          </p>
        )}
      </div>

      <h3 className="mt-10 text-lg font-light text-[#f6efd9]">Lessons</h3>
      <Items
        {...shared}
        kind="lessons"
        onEdit={(id) => setEditing(`lessons:${id}`)}
      />
      {editing.startsWith('lessons:') ? (
        <LessonForm
          key={editing}
          {...shared}
          lesson={course.lessons.find(({ id }) => editing === `lessons:${id}`)}
        />
      ) : (
        <button
          type="button"
          className={buttonStyle}
          onClick={() => setEditing('lessons:new')}
        >
          Add a lesson
        </button>
      )}

      <h3 className="mt-10 text-lg font-light text-[#f6efd9]">Questions</h3>
      <Items
        {...shared}
        kind="questions"
        onEdit={(id) => setEditing(`questions:${id}`)}
      />
      {editing.startsWith('questions:') ? (
        <QuestionForm
          key={editing}
          {...shared}
          question={course.questions.find(
            ({ id }) => editing === `questions:${id}`,
          )}
        />
      ) : (
        <button
          type="button"
          className={buttonStyle}
          onClick={() => setEditing('questions:new')}
        >
          Add a question
        </button>
      )}

      <PassMark {...shared} />
    </>
  )
}

/** The EaM training: the editor, the switch, and who passed. */
export function EamTrainingSection() {
  const load = useAdminLoad(fetchCourse, 'eam-training')
  return (
    <section aria-labelledby="eam-training-admin-heading">
      <h2 id="eam-training-admin-heading" className={sectionHeading}>
        EaM training
      </h2>
      <p className={noteStyle}>{TRAINING_EXPLAINED}</p>
      <LoadState
        denied={load.denied}
        error={load.error}
        loading={!load.data}
        onRetry={load.reload}
      >
        {load.data && <Editor loaded={load.data} />}
        <EamHolders />
      </LoadState>
    </section>
  )
}
