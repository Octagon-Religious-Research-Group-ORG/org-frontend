import { describe, expect, it } from 'vitest'
import {
  editableWebsitePages,
  getWebsitePageHref,
  WEBSITE_PAGE_LEDGER,
} from './website-pages'

describe('website page ledger', () => {
  it('lets the Membership guide be edited in the workbench', () => {
    expect(getWebsitePageHref('membership')).toBe('/membership')
  })

  it('uses the Members Community name, keeping the page id', () => {
    expect(
      WEBSITE_PAGE_LEDGER.find((entry) => entry.id === 'community')?.label,
    ).toBe('Members Community')
  })

  it('maps every managed page to a unique public URL', () => {
    expect(WEBSITE_PAGE_LEDGER).toHaveLength(10)
    expect(new Set(WEBSITE_PAGE_LEDGER.map((entry) => entry.href)).size).toBe(10)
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
    expect(ids(editableWebsitePages([]))).toHaveLength(9)
    expect(ids(editableWebsitePages([summary]))).toContain('events')
  })
})
