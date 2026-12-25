import { useId, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  buttonStyle,
  dangerStyle,
  fieldStyle,
  labelStyle,
  primaryStyle,
} from '#/components/members/editor-styles'
import { adminTime } from '#/lib/admin-api'
import {
  approveHolder,
  fetchHolders,
  MAX_WITHDRAW_REASON_LENGTH,
  withdrawHolder,
} from '#/lib/eam-training-api'
import type { EamState, Holder } from '#/lib/eam-training-api'
import {
  actionName,
  LoadState,
  Pager,
  useAdminAction,
  useAdminLoad,
} from './admin-shared'

const STATES: ReadonlyArray<{ id: EamState; label: string; empty: string }> = [
  {
    id: 'waiting',
    label: 'Waiting for you',
    empty: 'Nobody is waiting to be confirmed.',
  },
  {
    id: 'approved',
    label: 'Entheogen-approved',
    empty: 'No member holds the status.',
  },
  {
    id: 'withdrawn',
    label: 'Not confirmed or withdrawn',
    empty: 'None.',
  },
]

function HolderRow({
  holder,
  onChanged,
}: {
  holder: Holder
  onChanged: () => void
}) {
  const [withdrawing, setWithdrawing] = useState(false)
  const [reason, setReason] = useState('')
  const action = useAdminAction()
  const field = useId()
  const name = holder.page?.displayName ?? 'A member with no approved page'
  const verb = holder.state === 'waiting' ? 'Do not confirm…' : 'Withdraw…'
  return (
    <li className="py-4 text-sm">
      <p className="text-[#f6efd9] [overflow-wrap:anywhere]">
        {holder.page ? (
          <Link
            to="/$slug"
            params={{ slug: holder.page.slug }}
            className="text-[#78aea2]"
          >
            {name}
          </Link>
        ) : (
          name
        )}
      </p>
      <p className="mt-1 text-xs text-[#9f9676]">
        Passed version {holder.passedVersion} on {adminTime(holder.passedAt)}{' '}
        with {holder.score} of {holder.total}
        {holder.decidedAt
          ? ` · last decision ${adminTime(holder.decidedAt)}`
          : ''}
      </p>
      <div className="flex flex-wrap gap-3">
        {holder.state === 'waiting' && holder.page && (
          <button
            type="button"
            className={primaryStyle}
            aria-label={actionName('Confirm', name)}
            disabled={action.busy}
            onClick={() =>
              void action.run(
                (token) => approveHolder(token, holder.recordId),
                onChanged,
                onChanged,
              )
            }
          >
            Confirm
          </button>
        )}
        {holder.state !== 'withdrawn' && !withdrawing && (
          <button
            type="button"
            className={dangerStyle}
            aria-label={actionName(verb, name)}
            onClick={() => setWithdrawing(true)}
          >
            {verb}
          </button>
        )}
      </div>
      {withdrawing && (
        <form
          className="mt-3 max-w-xl"
          onSubmit={(event) => {
            event.preventDefault()
            void action.run(
              (token) => withdrawHolder(token, holder.recordId, reason),
              onChanged,
              onChanged,
            )
          }}
        >
          <label htmlFor={field} className={labelStyle}>
            Why (admins only, kept in the log)
          </label>
          <input
            id={field}
            required
            className={fieldStyle}
            maxLength={MAX_WITHDRAW_REASON_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className={dangerStyle}
              disabled={action.busy}
            >
              Save the decision
            </button>
            <button
              type="button"
              className={buttonStyle}
              onClick={() => setWithdrawing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {action.error && (
        <p role="alert" className="mt-2 text-xs text-[#f1a07a]">
          {action.error}
        </p>
      )}
    </li>
  )
}

/** Who passed, who holds the status, and the decision on each. */
export function EamHolders() {
  const [state, setState] = useState<EamState>('waiting')
  const [page, setPage] = useState(1)
  const list = useAdminLoad(
    (token) => fetchHolders(token, state, page),
    `${state}:${page}`,
  )
  const members = list.data?.members ?? []
  return (
    <section aria-labelledby="eam-holders-heading" className="mt-12">
      <h3
        id="eam-holders-heading"
        className="text-lg font-light text-[#f6efd9]"
      >
        Who passed
      </h3>
      <div role="group" aria-label="Show" className="flex flex-wrap gap-3">
        {STATES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === state}
            className={id === state ? primaryStyle : buttonStyle}
            onClick={() => {
              setState(id)
              setPage(1)
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <LoadState
        denied={list.denied}
        error={list.error}
        loading={!list.data}
        onRetry={list.reload}
      >
        {members.length === 0 && (
          <p className="mt-6 text-sm text-[#9f9676]">
            {STATES.find(({ id }) => id === state)?.empty}
          </p>
        )}
        <ul className="mt-4 flex flex-col divide-y divide-[rgba(236,226,196,0.12)]">
          {members.map((holder) => (
            <HolderRow
              key={`${holder.recordId}-${holder.state}`}
              holder={holder}
              onChanged={list.reload}
            />
          ))}
        </ul>
        <Pager
          page={page}
          hasMore={list.data?.hasMore ?? false}
          onPage={setPage}
        />
      </LoadState>
    </section>
  )
}
