import type { WebsitePageId, WebsitePageSummary } from '#/lib/content-types'

export interface WebsitePageLedgerEntry {
  id: WebsitePageId
  label: string
  href: string
}

export const WEBSITE_PAGE_LEDGER: ReadonlyArray<WebsitePageLedgerEntry> = [
  { id: 'about', label: 'About Us', href: '/about' },
  { id: 'community', label: 'Members Community', href: '/community' },
  {
    id: 'events',
    label: 'Events and ceremonies',
    href: '/community?tab=events',
  },
  { id: 'beliefs', label: 'Beliefs', href: '/beliefs' },
  { id: 'infrastructure', label: 'Infrastructure', href: '/infrastructure' },
  { id: 'research', label: 'Research', href: '/research' },
  { id: 'legal', label: 'Legal', href: '/legal' },
  { id: 'future', label: 'Future Ideas', href: '/future-ideas' },
  {
    id: 'donations',
    label: 'Gifts & Contributions',
    href: '/gifts-contributions',
  },
  { id: 'membership', label: 'Membership', href: '/membership' },
]

export function getWebsitePageHref(pageId: WebsitePageId) {
  return WEBSITE_PAGE_LEDGER.find((entry) => entry.id === pageId)?.href
}

/**
 * The pages this back end can edit. Events and ceremonies needs a back end that knows its shape; until that one is
 * deployed the page is left out here, and the site shows the words it was built with.
 */
export function editableWebsitePages(summaries: WebsitePageSummary[]) {
  return WEBSITE_PAGE_LEDGER.filter(
    (entry) =>
      entry.id !== 'events' ||
      summaries.some((summary) => summary.pageId === 'events'),
  )
}
