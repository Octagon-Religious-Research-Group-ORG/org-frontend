import type { ReactNode } from 'react'
import { ReferencePage } from '#/components/ReferencePage'
import type {
  EventsPageContent,
  ReferencePageContent,
} from '#/lib/content-types'
import { CommunityTabs } from './CommunityTabs'
import { readingBlocks } from './community-tabs'
import type { CommunitySelection } from './community-tabs'

/** The whole Community page. A section's text is still set by ReferencePage, so it looks like every other page. */
export function CommunityDocument({
  page,
  events,
  now,
  selection,
  onSelect,
  notice,
  gate = (tabs) => tabs,
}: {
  page: ReferencePageContent
  events: EventsPageContent
  now: number
  selection: CommunitySelection
  onSelect: (next: CommunitySelection) => void
  notice?: ReactNode
  /** What stands around the tabs, given the tabs: the Members Community entry. The title always shows. */
  gate?: (tabs: ReactNode) => ReactNode
}) {
  return (
    <ReferencePage
      page={{ ...page, blocks: readingBlocks(page.blocks, events, selection) }}
      notice={notice}
      wrapContent={(body) =>
        gate(
          <CommunityTabs
            page={page}
            events={events}
            now={now}
            selection={selection}
            onSelect={onSelect}
          >
            {body}
          </CommunityTabs>,
        )
      }
    />
  )
}
