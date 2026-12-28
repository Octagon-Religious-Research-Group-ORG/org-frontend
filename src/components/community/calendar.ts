export interface CopiedGathering {
  title: string
  /** The gathering's own page on ORG's calendar. */
  url: string
  /** The starts the calendar's feed listed on the day of the copy, in UTC. */
  starts: string[]
}

export interface UpcomingGathering {
  title: string
  url: string
  start: string
}

/** The next time of each gathering, soonest first. One whose copied times are all past is left out. */
export function upcomingGatherings(
  now: number,
  gatherings: ReadonlyArray<CopiedGathering>,
  limit = 5,
): UpcomingGathering[] {
  return gatherings
    .flatMap(({ title, url, starts }) => {
      const start = starts.find((value) => Date.parse(value) > now)
      return start ? [{ title, url, start }] : []
    })
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, limit)
}

// Some versions of the formatter put a narrow space before AM and PM; the server's and the browser's may differ.
function plainSpaces(value: string) {
  return value.replace(/[\u202f\u00a0]/g, ' ')
}

export function easternTime(start: string): string {
  return plainSpaces(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(start)),
  )
}

export function copiedOn(day: string): string {
  return plainSpaces(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'UTC',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(`${day}T00:00:00Z`)),
  )
}
