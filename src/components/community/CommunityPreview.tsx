import { useState } from 'react'
import { DEFAULT_WEBSITE_PAGES } from '#/lib/content-defaults'
import { DEFAULT_EVENTS_PAGE } from '#/lib/events-content'
import type {
  EventsPageContent,
  ReferencePageContent,
} from '#/lib/content-types'
import { CommunityDocument } from './CommunityDocument'
import type { CommunitySelection } from './community-tabs'

/**
 * The workbench's preview of either half of the Community page. The half being edited is the draft; the other half is
 * the text the site was built with. Its tabs change here only, never the workbench's address.
 */
export function CommunityPreview({
  content,
}: {
  content: EventsPageContent | ReferencePageContent
}) {
  const editingEvents = content.kind === 'events'
  const [selection, setSelection] = useState<CommunitySelection>({
    tab: editingEvents ? 'events' : 'gatherings',
  })
  const [now] = useState(() => Date.now())
  const page = editingEvents
    ? (DEFAULT_WEBSITE_PAGES.community as ReferencePageContent)
    : content
  return (
    <CommunityDocument
      page={page}
      events={editingEvents ? content : DEFAULT_EVENTS_PAGE}
      now={now}
      selection={selection}
      onSelect={setSelection}
    />
  )
}
