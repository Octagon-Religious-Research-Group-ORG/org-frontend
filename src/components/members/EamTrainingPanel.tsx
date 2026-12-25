import { useEffect, useRef, useState } from 'react'
import { fetchTraining, submitTest } from '#/lib/eam-training-api'
import type {
  Lesson,
  OpenTraining,
  TestQuestion,
  TestResult,
} from '#/lib/eam-training-api'
import { buttonStyle, primaryStyle } from './editor-styles'
import { statusSentence } from './EamStatusNote'
import { useMemberLoad } from './use-member-load'
import { useOwnerAction } from './use-owner-action'

const bodyStyle =
  'mt-3 whitespace-pre-wrap text-[15px] leading-7 text-[#d8ceb0] [overflow-wrap:anywhere]'
const headingStyle =
  'mt-6 text-lg font-light text-[#f6efd9] [overflow-wrap:anywhere]'

function LessonView({
  lesson,
  number,
  total,
}: {
  lesson: Lesson
  number: number
  total: number
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  // The next lesson is read from its top, by keyboard and screen reader too.
  const shown = useRef(lesson.id)
  useEffect(() => {
    if (shown.current === lesson.id) return
    shown.current = lesson.id
    heading.current?.focus()
  }, [lesson.id])
  return (
    <article>
      <p className="mt-6 text-xs uppercase tracking-[0.14em] text-[#b8ad8d]">
        Lesson {number} of {total}
      </p>
      <h3 ref={heading} tabIndex={-1} className={headingStyle}>
        {lesson.title}
      </h3>
      {lesson.body.split(/\n{2,}/).map((paragraph, at) => (
        <p key={at} className={bodyStyle}>
          {paragraph}
        </p>
      ))}
    </article>
  )
}

function Test({
  questions,
  busy,
  problem,
  onSend,
  onBack,
}: {
  questions: Array<TestQuestion>
  busy: boolean
  problem?: string
  onSend: (answers: Array<{ questionId: string; optionId: string }>) => void
  onBack: () => void
}) {
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const missing = questions.filter(({ id }) => !(id in chosen)).length
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSend(
          questions.map(({ id }) => ({ questionId: id, optionId: chosen[id] })),
        )
      }}
    >
      {questions.map((question, at) => (
        <fieldset key={question.id} className="mt-8">
          <legend className="whitespace-pre-wrap text-[15px] leading-7 text-[#f6efd9] [overflow-wrap:anywhere]">
            {at + 1}. {question.text}
          </legend>
          {question.options.map((option) => (
            <label
              key={option.id}
              className="mt-2 flex items-start gap-3 text-sm leading-6 text-[#d8ceb0] [overflow-wrap:anywhere]"
            >
              <input
                type="radio"
                className="mt-1.5"
                name={question.id}
                checked={chosen[question.id] === option.id}
                onChange={() =>
                  setChosen((old) => ({ ...old, [question.id]: option.id }))
                }
              />
              {option.text}
            </label>
          ))}
        </fieldset>
      ))}
      {missing > 0 && (
        <p className="mt-6 text-xs text-[#9f9676]">
          {missing === 1
            ? '1 question still to answer.'
            : `${missing} questions still to answer.`}
        </p>
      )}
      {problem && (
        <p role="alert" className="mt-4 text-sm text-[#f1a07a]">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          className={primaryStyle}
          disabled={busy || missing > 0}
        >
          Finish the test
        </button>
        <button
          type="button"
          className={buttonStyle}
          disabled={busy}
          onClick={onBack}
        >
          Back to the lessons
        </button>
      </div>
    </form>
  )
}

function Result({ result }: { result: TestResult }) {
  return (
    <div role="status" className="mt-6 text-sm leading-7 text-[#d8ceb0]">
      <p>
        {result.passed ? 'You passed' : 'Not passed this time'}: {result.score}{' '}
        of {result.total} right.
      </p>
      {result.readAgain.length > 0 && (
        <>
          <p className="mt-3">Worth reading again:</p>
          <ul className="list-disc pl-6">
            {result.readAgain.map((title, at) => (
              <li key={at}>{title}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function OpenPanel({ training }: { training: OpenTraining }) {
  const { lessons, questions, version, passPercent } = training
  const [at, setAt] = useState(0)
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<TestResult>()
  const action = useOwnerAction()
  const sentence = statusSentence(result?.status ?? training.status)
  const attemptsLeft = result?.attemptsLeft ?? training.attemptsLeft
  const done = training.passedThisVersion || result?.passed === true

  return (
    <section
      aria-labelledby="eam-training-heading"
      className="mt-12 border border-[rgba(236,226,196,0.16)] bg-[rgba(11,13,18,0.85)] p-6 sm:p-10"
    >
      <h2
        id="eam-training-heading"
        className="text-2xl font-light uppercase tracking-[0.06em] text-[#f6efd9]"
      >
        Safety training
      </h2>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#b8ad8d]">
        Read the lessons, then take the test. You pass with {passPercent}% of
        the answers right, and an ORG admin confirms each pass. ORG keeps your
        result, not which answers you gave.
      </p>
      {sentence && <p className="mt-4 text-sm text-[#9dcf83]">{sentence}</p>}
      {result && <Result result={result} />}
      {testing ? (
        <Test
          questions={questions}
          busy={action.busy}
          problem={action.problem}
          onBack={() => setTesting(false)}
          onSend={(answers) =>
            void (async () => {
              const marked = await action.run((token) =>
                submitTest(token, version, answers),
              )
              if (!marked) return
              setResult(marked)
              setTesting(false)
              setAt(0)
            })()
          }
        />
      ) : (
        <>
          <LessonView
            lesson={lessons[at]}
            number={at + 1}
            total={lessons.length}
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={buttonStyle}
              disabled={at === 0}
              onClick={() => setAt(at - 1)}
            >
              Previous lesson
            </button>
            {at < lessons.length - 1 ? (
              <button
                type="button"
                className={primaryStyle}
                onClick={() => setAt(at + 1)}
              >
                Next lesson
              </button>
            ) : (
              !done && (
                <button
                  type="button"
                  className={primaryStyle}
                  disabled={attemptsLeft === 0}
                  onClick={() => {
                    setResult(undefined)
                    setTesting(true)
                  }}
                >
                  Take the test
                </button>
              )
            )}
          </div>
          {!done && attemptsLeft === 0 && (
            <p className="mt-4 text-xs text-[#9f9676]">
              No tests left for now. You can take it again within 24 hours.
            </p>
          )}
        </>
      )}
    </section>
  )
}

/**
 * The training and test behind the Entheogen-approved status, under "Request
 * EaM". It shows nothing at all until an admin opens a training ORG wrote
 * and published, and then only to members with an approved page.
 */
export function EamTrainingPanel() {
  const training = useMemberLoad(fetchTraining)
  if (!training?.open || training.block) return null
  return <OpenPanel training={training} />
}
