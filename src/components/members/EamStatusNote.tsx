import { adminTime } from '#/lib/admin-api'
import { fetchEamStatus } from '#/lib/eam-training-api'
import type { EamTrainingStatus } from '#/lib/eam-training-api'
import { useMemberLoad } from './use-member-load'

/**
 * Whether the signed-in member holds the Entheogen-approved status, for a
 * gate that wants to ask. False until the server says yes, and after any
 * failure. This is only what the page shows: a gate that matters must also
 * be checked on the server (`EamRecordsService.isApproved`).
 */
export function useIsEntheogenApproved() {
  const status = useMemberLoad(fetchEamStatus)
  return status?.approved === true
}

/** The member's status in a sentence; null before a first pass. */
export function statusSentence(status: EamTrainingStatus): string | null {
  switch (status.state) {
    case undefined:
      return null
    case 'waiting':
      return 'You passed the test. An ORG admin still has to confirm it before you are an Entheogen-approved Member.'
    case 'withdrawn':
      return 'You are not an Entheogen-approved Member: an ORG admin did not confirm the status, or took it back. Please ask an admin about it.'
    case 'approved':
      if (!status.approved) {
        return 'Your Entheogen-approved status is on hold while your member page is not approved.'
      }
      return `You are an Entheogen-approved Member${status.decidedAt ? `, confirmed on ${adminTime(status.decidedAt)}` : ''}.`
  }
}

/** On the member's own profile: their status, seen by nobody else there. */
export function EamStatusNote() {
  const status = useMemberLoad(fetchEamStatus)
  const sentence = status && statusSentence(status)
  if (!sentence) return null
  return (
    <section
      aria-label="Entheogen-approved status"
      className="border border-[#ece2c4]/18 p-6"
    >
      <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#9f9676]">
        Entheogen-approved status
      </div>
      <p className="mt-3 text-sm leading-6 text-[#b8ad8d]">{sentence}</p>
    </section>
  )
}
