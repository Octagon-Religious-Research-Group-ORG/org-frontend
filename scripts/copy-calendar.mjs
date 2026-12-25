/**
 * Copies the next dates of ORG's own gatherings from ORG's public calendar into the site, so that the Events and
 * ceremonies tab can list them without asking another site while a visitor reads. Run it, look at the change, commit:
 *
 *   node scripts/copy-calendar.mjs
 *
 * Partners' calls are left to the calendar itself. A gathering whose copied dates have all passed leaves the list.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'

const FEED =
  'https://octagon-religious-research-group-org.github.io/calendar/feeds/events.json'
const TARGET = fileURLToPath(
  new URL('../src/components/community/calendar-copy.ts', import.meta.url),
)

const response = await fetch(FEED)
if (!response.ok) throw new Error(`The calendar answered ${response.status}.`)
const feed = await response.json()
if (!String(feed.version).startsWith('1.')) {
  throw new Error(
    `This script reads version 1 of the feed, not ${feed.version}.`,
  )
}

const gatherings = feed.events
  .filter(
    (event) => event.status !== 'cancelled' && !event.tags.includes('partner'),
  )
  .map((event) => ({
    title: event.title,
    url: event.url,
    starts: event.next.map((time) => time.start),
  }))
  .filter((gathering) => gathering.starts.length)

const copy = { copied: feed.generated.slice(0, 10), gatherings }
const source = `import type { CopiedGathering } from './calendar'

// Written by scripts/copy-calendar.mjs from ORG's public calendar. Do not edit by hand.
export const CALENDAR_COPY: { copied: string; gatherings: CopiedGathering[] } = ${JSON.stringify(copy)}
`
writeFileSync(
  TARGET,
  await format(source, {
    ...(await resolveConfig(TARGET)),
    filepath: TARGET,
  }),
)
console.log(`${gatherings.length} gatherings copied to ${TARGET}`)
