// @vitest-environment jsdom

import { useState } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebsiteContentForm } from '#/components/admin/WebsiteContentForm'
import { getDefaultWebsiteContent } from '#/lib/content-defaults'
import type { EventsPageContent, WebsitePageContent } from '#/lib/content-types'

let latest: EventsPageContent

function Harness() {
  const [content, setContent] = useState<WebsitePageContent>(() =>
    getDefaultWebsiteContent('events'),
  )
  latest = content as EventsPageContent
  return <WebsiteContentForm content={content} onChange={setContent} />
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }))
const kindIds = () => latest.kinds.map((kind) => kind.id)

describe('EventsContentEditor', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Harness />)
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('adds a sub-tab with an address of its own, then an entry in it', () => {
    fireEvent.change(screen.getByLabelText('Name of a new sub-tab'), {
      target: { value: 'Fire Circle' },
    })
    press('Add sub-tab')
    press('Add an entry to Fire Circle')

    expect(latest.kinds.at(-1)).toMatchObject({
      id: 'fire-circle',
      label: 'Fire Circle',
      hidden: false,
      entries: [{ title: 'New entry', what: '', who: '', ask: '' }],
    })
  })

  it('reorders and hides sub-tabs and entries without losing their words', () => {
    const before = latest
    press('Move sub-tab Sober ceremonies up')
    expect(kindIds()).toEqual(['vapor', 'sober', 'subcutaneous'])
    press('Hide sub-tab Sober ceremonies')
    press('Move entry In-Person Ceremonies up')
    press('Hide entry In-Person Ceremonies')

    expect(latest.kinds[1]).toEqual({ ...before.kinds[2], hidden: true })
    expect(latest.kinds[0].entries[0]).toEqual({
      ...before.kinds[0].entries[1],
      hidden: true,
    })
    expect(screen.getAllByText('Hidden from the site')).toHaveLength(2)
    press('Show sub-tab Sober ceremonies')
    expect(latest.kinds[1].hidden).toBe(false)
  })

  it('edits the words, the mark and the button', () => {
    fireEvent.change(screen.getAllByLabelText('What it is')[0], {
      target: { value: 'New words' },
    })
    fireEvent.change(screen.getAllByLabelText('Mark')[0], {
      target: { value: 'fire' },
    })
    fireEvent.change(screen.getAllByLabelText('Button address (optional)')[0], {
      target: { value: 'https://example.org' },
    })
    expect(latest.kinds[0]).toMatchObject({ id: 'vapor', mark: 'fire' })
    expect(latest.kinds[0].entries[0]).toMatchObject({
      what: 'New words',
      linkHref: 'https://example.org',
    })
  })

  it('asks before it removes, and keeps the last sub-tab', () => {
    vi.mocked(window.confirm).mockReturnValueOnce(false)
    press('Remove sub-tab Sober ceremonies')
    expect(kindIds()).toHaveLength(3)
    press('Remove sub-tab Sober ceremonies')
    press('Remove sub-tab Subcutaneous ceremonies')
    press('Remove entry In-Person Ceremonies')
    expect(kindIds()).toEqual(['vapor'])
    expect(latest.kinds[0].entries).toHaveLength(1)
    expect(
      screen
        .getByRole('button', {
          name: 'Remove sub-tab Entheogen vapor ceremonies',
        })
        .hasAttribute('disabled'),
    ).toBe(true)
  })
})
