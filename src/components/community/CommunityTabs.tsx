import type {
  EventsPageContent,
  ReferencePageContent,
} from '#/lib/content-types'
import type { ReactNode } from 'react'
import { eventsTexts } from '#/lib/search'
import { EventsPanel } from './EventsPanel'
import { TabList } from './TabList'
import {
  EVENTS_TAB,
  activeTab,
  countMatches,
  readingTabs,
  selectionHref,
} from './community-tabs'
import type { CommunitySelection } from './community-tabs'
import './community.css'

function Matches({ count }: { count: number }) {
  if (!count) return null
  return (
    <span className="cm-count">
      {count} {count === 1 ? 'match' : 'matches'}
    </span>
  )
}

export function CommunityTabs({
  page,
  events,
  now,
  selection,
  onSelect,
  children,
}: {
  page: ReferencePageContent
  events: EventsPageContent
  /** The moment the page was opened: gatherings before it are over. */
  now: number
  selection: CommunitySelection
  onSelect: (next: CommunitySelection) => void
  /** The active section's own text, as every other page of the site sets it. */
  children: ReactNode
}) {
  const tabs = readingTabs(page.blocks)
  const active = activeTab(tabs, events, selection)
  const { q } = selection

  const items = [
    {
      id: EVENTS_TAB,
      label: events.title,
      matches: countMatches(eventsTexts(events), q),
    },
    ...tabs.map((tab) => ({
      id: tab.id,
      label: tab.label,
      matches: countMatches(
        tab.blocks.map((block) => block.text),
        q,
      ),
    })),
  ]

  return (
    <div className="cm-root">
      <TabList
        name="community"
        label="Community"
        className="cm-tabs"
        active={active}
        onSelect={(tab) => onSelect({ tab, q })}
        items={items.map((item) => ({
          id: item.id,
          href: selectionHref({ tab: item.id, q }),
          className: 'cm-tab',
          content: (
            <>
              {item.label}
              <Matches count={item.matches} />
            </>
          ),
        }))}
      />
      <div
        id="community-panel"
        role="tabpanel"
        aria-labelledby={`community-tab-${active}`}
        className="cm-panel"
      >
        {active === EVENTS_TAB ? (
          <EventsPanel
            events={events}
            now={now}
            selection={selection}
            onSelect={onSelect}
          />
        ) : (
          children
        )}
      </div>
    </div>
  )
}
