import type { ReactNode } from 'react'
import { renderLinkedText } from '#/components/ReferencePage'
import type { EventEntry, EventsPageContent } from '#/lib/content-types'
import { CALENDAR_URL } from './CalendarDoor'
import { EventRosette } from './EventRosette'
import { TabList } from './TabList'
import { CALENDAR_COPY } from './calendar-copy'
import { copiedOn, easternTime, upcomingGatherings } from './calendar'
import {
  EVENTS_TAB,
  activeKind,
  countMatches,
  selectionHref,
  visibleKinds,
} from './community-tabs'
import type { CommunitySelection } from './community-tabs'

export const EMPTY_PLACE = 'ORG’s own words go here.'

function Said({
  heading,
  text,
  searchTerm,
}: {
  heading: string
  text: string
  searchTerm?: string
}) {
  const match = countMatches([text], searchTerm) > 0
  return (
    <div
      className={`cm-said${match ? ' search-match' : ''}`}
      {...(match ? { 'data-search-match': 'true' } : {})}
    >
      <h4>{heading}</h4>
      {text ? (
        text
          .split('\n')
          .filter((line) => line.trim())
          .map((line, index) => (
            <p key={index}>{renderLinkedText(line, searchTerm)}</p>
          ))
      ) : (
        <p className="cm-empty">{EMPTY_PLACE}</p>
      )}
    </div>
  )
}

function EntryCard({
  entry,
  searchTerm,
}: {
  entry: EventEntry
  searchTerm?: string
}) {
  // The back end refuses any other address; this keeps a preview of an unsaved one safe too.
  const link: ReactNode = /^https?:\/\//i.test(entry.linkHref) ? (
    <a
      className="cm-button"
      href={entry.linkHref}
      target="_blank"
      rel="noopener noreferrer"
    >
      {entry.linkLabel || 'Open the link'}
    </a>
  ) : null
  return (
    <article className="cm-card">
      <h3>{renderLinkedText(entry.title, searchTerm)}</h3>
      <div className="cm-card-body">
        <Said heading="What it is" text={entry.what} searchTerm={searchTerm} />
        <Said
          heading="Who it is for"
          text={entry.who}
          searchTerm={searchTerm}
        />
        <Said heading="How to ask" text={entry.ask} searchTerm={searchTerm} />
      </div>
      {link}
    </article>
  )
}

export function EventsPanel({
  events,
  now,
  selection,
  onSelect,
}: {
  events: EventsPageContent
  now: number
  selection: CommunitySelection
  onSelect: (next: CommunitySelection) => void
}) {
  const kinds = visibleKinds(events)
  const active = activeKind(kinds, selection)
  const upcoming = upcomingGatherings(now, CALENDAR_COPY.gatherings)
  const { q } = selection
  const gatherings = { tab: 'gatherings', q }

  return (
    <div className="cm-events">
      <h2 className="cm-title">{events.title}</h2>
      <p className="cm-subtitle">{events.subtitle}</p>

      {active ? (
        <>
          <TabList
            name="events"
            label={events.title}
            className="cm-kinds"
            active={active.id}
            onSelect={(kind) => onSelect({ tab: EVENTS_TAB, kind, q })}
            items={kinds.map((kind) => ({
              id: kind.id,
              href: selectionHref({ tab: EVENTS_TAB, kind: kind.id, q }),
              className: `cm-kind cm-hue-${kind.mark}`,
              content: (
                <>
                  <EventRosette mark={kind.mark} />
                  <span>{kind.label}</span>
                </>
              ),
            }))}
          />
          <div
            id="events-panel"
            role="tabpanel"
            aria-labelledby={`events-tab-${active.id}`}
            className={`cm-cards cm-hue-${active.mark}`}
          >
            {active.entries.length ? (
              active.entries.map((entry) => (
                <EntryCard key={entry.id} entry={entry} searchTerm={q} />
              ))
            ) : (
              <p className="cm-card cm-empty">{EMPTY_PLACE}</p>
            )}
          </div>
        </>
      ) : (
        <p className="cm-card cm-empty">{EMPTY_PLACE}</p>
      )}

      <section className="cm-calendar" aria-labelledby="cm-calendar-title">
        <div>
          <h3 id="cm-calendar-title">Next on ORG’s calendar</h3>
          {upcoming.length ? (
            <ul>
              {upcoming.map((gathering) => (
                <li key={gathering.url}>
                  <time dateTime={gathering.start}>
                    {easternTime(gathering.start)}
                  </time>
                  <a href={gathering.url}>{gathering.title}</a>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="cm-note">
            {upcoming.length
              ? `Eastern time, copied from the calendar on ${copiedOn(CALENDAR_COPY.copied)}. The calendar itself is always the newer of the two.`
              : 'The calendar shows every gathering in your own time zone.'}
          </p>
        </div>
        <a className="cm-button" href={CALENDAR_URL}>
          Open ORG’s calendar
        </a>
      </section>

      <p className="cm-note">
        ORG’s full text on its gatherings is under{' '}
        <a
          href={selectionHref(gatherings)}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            onSelect(gatherings)
          }}
        >
          Meetings and gatherings
        </a>
        . Questions go to ORG, by the ways on <a href="/about">About Us</a>.
      </p>
    </div>
  )
}
