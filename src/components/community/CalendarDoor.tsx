import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { keeps } from '#/components/arrival/remember'

/** ORG's calendar: its own repository, served from ORG's GitHub address. */
export const CALENDAR_URL =
  'https://octagon-religious-research-group-org.github.io/calendar/'

/** Kept for this visit only (sessionStorage), so the door shows once a visit. */
export const DOOR_KEY = 'org-calendar-door'

function seenThisVisit(): boolean {
  try {
    const seen = window.sessionStorage.getItem(DOOR_KEY) === 'seen'
    if (keeps()) window.sessionStorage.setItem(DOOR_KEY, 'seen')
    return seen
  } catch {
    // Storage refused: show the door, and keep nothing.
    return false
  }
}

/**
 * A small door at the top of the Community page, pointing to ORG's calendar. It shows once a visit, never takes
 * the keyboard's place, and closes with its button or with Escape while the keyboard is in it.
 */
export function CalendarDoor() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!seenThisVisit()) setOpen(true)
  }, [])

  if (!open) return null

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') setOpen(false)
  }

  return (
    <aside
      aria-labelledby="calendar-door-title"
      onKeyDown={onKeyDown}
      className="mb-10 flex flex-wrap items-start justify-between gap-4 border-l-2 border-[var(--accent)] bg-[rgba(236,226,196,0.05)] px-5 py-4"
    >
      <div className="min-w-0 max-w-[620px]">
        <p
          id="calendar-door-title"
          className="m-0 text-[11px] uppercase tracking-[0.34em] text-[var(--accent)]"
        >
          New: ORG&rsquo;s calendar
        </p>
        <p className="m-0 mt-2 text-[15px] leading-7 text-[#d8ceb0]">
          The ceremonies, meetings and partner calls below, in your own time
          zone, and in your own calendar app if you like.
        </p>
        <a
          href={CALENDAR_URL}
          className="mt-3 inline-block text-[#f1d78a] underline decoration-[rgba(241,215,138,0.35)] underline-offset-4 transition-colors hover:text-white"
        >
          Open the calendar
        </a>
      </div>
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label="Close the note about the calendar"
        className="border border-[rgba(212,162,74,0.4)] px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-[#b8ad8d] transition hover:border-[#d4a24a] hover:text-[#ece2c4] motion-reduce:transition-none"
      >
        Close
      </button>
    </aside>
  )
}
