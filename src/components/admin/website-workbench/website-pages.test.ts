import { describe, expect, it } from 'vitest'
import {
  editableWebsitePages,
  getWebsitePageHref,
  WEBSITE_PAGE_LEDGER,
} from './website-pages'

describe('website page ledger', () => {
  it('maps every managed page to a unique public URL', () => {
    expect(WEBSITE_PAGE_LEDGER).toHaveLength(9)
    expect(new Set(WEBSITE_PAGE_LEDGER.map((entry) => entry.href)).size).toBe(9)
    for (const entry of WEBSITE_PAGE_LEDGER) {
      expect(getWebsitePageHref(entry.id)).toBe(entry.href)
    }
  })

  it('offers Events and ceremonies only when the back end can store it', () => {
    const summary = {
      pageId: 'events' as const,
      title: 'Events and ceremonies',
      publishedRevision: 1,
      draftRevision: null,
      updatedAt: '2026-12-24T00:00:00.000Z',
    }
    const ids = (pages: ReturnType<typeof editableWebsitePages>) =>
      pages.map((page) => page.id)

    expect(ids(editableWebsitePages([]))).not.toContain('events')
    expect(ids(editableWebsitePages([]))).toHaveLength(8)
    expect(ids(editableWebsitePages([summary]))).toContain('events')
  })
})
