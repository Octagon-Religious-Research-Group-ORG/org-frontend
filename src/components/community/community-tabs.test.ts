import { describe, expect, it } from 'vitest'
import { DEFAULT_WEBSITE_PAGES } from '#/lib/content-defaults'
import { DEFAULT_EVENTS_PAGE } from '#/lib/events-content'
import type { ReferencePageContent } from '#/lib/content-types'
import { copiedOn, easternTime, upcomingGatherings } from './calendar'
import {
  activeKind,
  activeTab,
  readSelection,
  readingBlocks,
  readingTabs,
  selectionHref,
  selectionSearch,
  visibleKinds,
} from './community-tabs'

const community = DEFAULT_WEBSITE_PAGES.community as ReferencePageContent
const tabs = readingTabs(community.blocks)

describe('the reading tabs', () => {
  it('takes the sections the page has, in its order, and loses no row', () => {
    expect(tabs.map((tab) => tab.id)).toEqual([
      'gatherings',
      'joining',
      'voting',
      'organizations',
      'resources',
    ])
    expect(tabs.flatMap((tab) => tab.blocks)).toEqual(community.blocks)
    expect(tabs.at(-1)?.blocks[0].text).toMatch(/Vaporizer Rentals/)
  })

  it('keeps every row when the sections have been rewritten', () => {
    const rewritten = community.blocks.map((block) => ({
      ...block,
      text: 'Changed',
    }))
    expect(readingTabs(rewritten)).toEqual([
      expect.objectContaining({ id: 'gatherings', blocks: rewritten }),
    ])
    expect(readingTabs([])).toEqual([])
  })
})

describe('the text of the open tab', () => {
  const read = (tab: string) =>
    readingBlocks(community.blocks, DEFAULT_EVENTS_PAGE, { tab })

  it('is that section alone, word for word, and nothing for events', () => {
    expect(read('events')).toEqual([])
    expect(read('voting')).toEqual([
      { ...tabs[2].blocks[0], kind: 'paragraph' },
    ])
    expect(read('organizations').map((block) => block.text)).toEqual(
      tabs[3].blocks.map((block) => block.text),
    )
  })
})

describe("a partner's form", () => {
  const texts = (id: string) =>
    tabs
      .find((tab) => tab.id === id)
      ?.blocks.map((block) => block.text)
      .join('\n') ?? ''

  it('stands with that partner, and How to join sends nobody to it', () => {
    expect(texts('joining')).toMatch(
      /^How To Join\? See \[Membership\]\(https:\/\/www\.icloud\.com\/pages\//,
    )
    expect(texts('joining')).not.toMatch(/forms\.gle|docs\.google/)
    expect(texts('organizations')).toMatch(
      /\[Entheo Community Membership Application\]\(https:\/\/forms\.gle\//,
    )
  })
})

describe('which tab opens', () => {
  it('follows the address, and falls back to Events and ceremonies', () => {
    expect(activeTab(tabs, DEFAULT_EVENTS_PAGE, { tab: 'voting' })).toBe(
      'voting',
    )
    expect(activeTab(tabs, DEFAULT_EVENTS_PAGE, { tab: 'nowhere' })).toBe(
      'events',
    )
    expect(activeTab(tabs, DEFAULT_EVENTS_PAGE, {})).toBe('events')
  })

  it('opens the tab and the kind that hold a searched word', () => {
    expect(activeTab(tabs, DEFAULT_EVENTS_PAGE, { q: 'peyotism' })).toBe(
      'organizations',
    )
    expect(activeTab(tabs, DEFAULT_EVENTS_PAGE, { q: 'when2meet' })).toBe(
      'events',
    )
    const kinds = visibleKinds(DEFAULT_EVENTS_PAGE)
    expect(activeKind(kinds, { q: 'when2meet' })?.id).toBe('sober')
    expect(activeKind(kinds, { kind: 'subcutaneous' })?.id).toBe('subcutaneous')
    expect(activeKind(kinds, { kind: 'gone' })?.id).toBe('vapor')
    expect(activeKind([], {})).toBeUndefined()
  })

  it('writes and reads the same address', () => {
    expect(selectionHref({ tab: 'events', kind: 'sober' })).toBe(
      '/community?tab=events&kind=sober',
    )
    expect(selectionHref({})).toBe('/community')
    expect(selectionSearch({ tab: 'voting', q: undefined })).toEqual({
      tab: 'voting',
    })
    expect(readSelection({ tab: 'events', kind: 7, q: '' })).toEqual({
      tab: 'events',
      kind: '7',
      q: undefined,
    })
  })
})

describe('the copied calendar', () => {
  const gatherings = [
    {
      title: 'Later',
      url: 'b',
      starts: ['2027-01-01T00:00:00Z', '2027-03-01T00:00:00Z'],
    },
    { title: 'Sooner', url: 'a', starts: ['2027-02-01T00:00:00Z'] },
    { title: 'Over', url: 'c', starts: ['2026-01-01T00:00:00Z'] },
  ]

  it('lists the next time of each gathering and drops what is over', () => {
    const now = Date.parse('2027-01-15T00:00:00Z')
    expect(upcomingGatherings(now, gatherings).map((g) => g.title)).toEqual([
      'Sooner',
      'Later',
    ])
    expect(upcomingGatherings(now, gatherings, 1)).toHaveLength(1)
    expect(
      upcomingGatherings(Date.parse('2028-01-01T00:00:00Z'), gatherings),
    ).toEqual([])
  })

  it('writes the time in Eastern time, with plain spaces', () => {
    expect(easternTime('2027-01-04T01:50:00Z')).toBe('Sun, Jan 3, 8:50 PM')
    expect(copiedOn('2026-12-24')).toBe('December 24, 2026')
  })
})
