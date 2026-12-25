// @vitest-environment jsdom

import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_WEBSITE_PAGES,
  getDefaultWebsiteContent,
} from '#/lib/content-defaults'
import type {
  EventsPageContent,
  ReferencePageContent,
} from '#/lib/content-types'
import { CommunityTabs } from './CommunityTabs'
import { EMPTY_PLACE } from './EventsPanel'
import { readingBlocks } from './community-tabs'
import type { CommunitySelection } from './community-tabs'

const page = DEFAULT_WEBSITE_PAGES.community as ReferencePageContent
const defaults = () => getDefaultWebsiteContent('events') as EventsPageContent

function Harness({
  events = defaults(),
  start = {},
  onSelect,
}: {
  events?: EventsPageContent
  start?: CommunitySelection
  onSelect?: (next: CommunitySelection) => void
}) {
  const [selection, setSelection] = useState(start)
  return (
    <CommunityTabs
      page={page}
      events={events}
      now={Date.parse('2026-12-25T12:00:00Z')}
      selection={selection}
      onSelect={(next) => {
        onSelect?.(next)
        setSelection(next)
      }}
    >
      {readingBlocks(page.blocks, events, selection).map((block) => (
        <p key={block.id}>{block.text}</p>
      ))}
    </CommunityTabs>
  )
}

const tab = (name: string | RegExp) => screen.getByRole('tab', { name })

describe('CommunityTabs', () => {
  afterEach(cleanup)

  it('opens on Events and ceremonies, with its kinds and the calendar', () => {
    render(<Harness />)
    expect(tab('Events and ceremonies').getAttribute('aria-selected')).toBe(
      'true',
    )
    expect(
      screen
        .getAllByRole('tab', { name: / ceremonies$/ })
        .map((item) => item.textContent),
    ).toEqual([
      'Events and ceremonies',
      'Entheogen vapor ceremonies',
      'Subcutaneous ceremonies',
      'Sober ceremonies',
    ])
    expect(
      screen
        .getByRole('link', { name: 'Open ORG’s calendar' })
        .getAttribute('href'),
    ).toContain('/calendar/')
    expect(
      screen.getByRole('link', { name: /Monthly Meditation/ }),
    ).toBeTruthy()
  })

  it('says plainly where ORG has not written yet', () => {
    render(<Harness start={{ tab: 'events', kind: 'subcutaneous' }} />)
    expect(screen.getAllByText(EMPTY_PLACE)).toHaveLength(3)
  })

  it('gives each tab an address and opens it with a click', () => {
    const onSelect = vi.fn()
    render(<Harness onSelect={onSelect} />)
    expect(tab('Voting').getAttribute('href')).toBe('/community?tab=voting')
    fireEvent.click(tab('Voting'), { metaKey: true })
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(tab('Voting'))
    expect(onSelect).toHaveBeenCalledWith({ tab: 'voting', q: undefined })
    expect(screen.getByRole('tabpanel').textContent).toContain(
      'Member-only Voting Seniority',
    )
  })

  it('moves with the arrow keys, Home and End, and opens with Space', () => {
    const onSelect = vi.fn()
    render(<Harness onSelect={onSelect} />)
    const first = tab('Events and ceremonies')
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(tab('Meetings and gatherings'))
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(tab('Resources for members'))
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'End' })
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.keyDown(document.activeElement!, { key: ' ' })
    expect(onSelect).toHaveBeenCalledWith({ tab: 'resources', q: undefined })
    expect(tab('Resources for members').tabIndex).toBe(0)
    expect(tab('Events and ceremonies').tabIndex).toBe(-1)
  })

  it('shows no hidden kind or entry, and survives an empty tab', () => {
    const events = defaults()
    events.kinds[0].entries[0].hidden = true
    events.kinds[1].hidden = true
    const { unmount } = render(<Harness events={events} />)
    expect(screen.queryByRole('tab', { name: /Subcutaneous/ })).toBeNull()
    expect(
      screen.queryByRole('heading', { name: /Monthly Meditation/ }),
    ).toBeNull()
    unmount()
    events.kinds.forEach((kind) => (kind.hidden = true))
    render(<Harness events={events} />)
    expect(screen.getByText(EMPTY_PLACE)).toBeTruthy()
  })

  it('counts a searched word on each tab', () => {
    render(<Harness start={{ q: 'peyotism' }} />)
    const holding = tab(/Churches and organizations/)
    expect(holding.getAttribute('aria-selected')).toBe('true')
    expect(holding.textContent).toContain('1 match')
    expect(holding.getAttribute('href')).toBe(
      '/community?tab=organizations&q=peyotism',
    )
  })

  it('never turns an unsafe address into a button', () => {
    const events = defaults()
    events.kinds[0].entries[0].linkLabel = 'Ask'
    events.kinds[0].entries[0].linkHref = 'javascript:alert(1)'
    events.kinds[0].entries[1].linkHref = 'https://example.org/'
    render(<Harness events={events} />)
    expect(screen.queryByRole('link', { name: 'Ask' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Open the link' })).toBeTruthy()
  })
})
