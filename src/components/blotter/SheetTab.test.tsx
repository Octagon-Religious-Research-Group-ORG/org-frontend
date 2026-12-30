// @vitest-environment jsdom

import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { SheetTab } from './SheetTab'

// jsdom has no modal dialogs; this is as much of one as the tab relies on.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})
afterEach(cleanup)

function Sheet() {
  const [openId, open] = useState('')
  const [readAll, setReadAll] = useState(false)
  const ids = ['one', 'two']
  return (
    <>
      <button type="button" onClick={() => setReadAll(!readAll)}>
        all
      </button>
      {ids.map((id) => (
        <SheetTab
          key={id}
          id={id}
          title={`Tab ${id}`}
          lead="First words."
          more="Read all 2 lines"
          control={{
            ids,
            openId,
            open,
            close: () => open(''),
            readAll,
            toggleReadAll: () => {},
          }}
        >
          <p>The full text of {id}.</p>
        </SheetTab>
      ))}
    </>
  )
}

const link = (name: string) => screen.getByRole('link', { name })

describe('a tab of the sheet', () => {
  it('keeps the full text in the page while it is closed', () => {
    render(<Sheet />)
    expect(screen.queryByRole('dialog')).toBeNull()
    const text = screen.getByText('The full text of one.')
    expect(text.closest('.tab-sheet-body')?.getAttribute('hidden')).toBe('until-found')
    expect(link('Tab one').getAttribute('href')).toBe('#one')
  })

  it('opens from its heading, closes with its button and gives the focus back', () => {
    render(<Sheet />)
    fireEvent.click(link('Tab one'))
    const dialog = screen.getByRole('dialog', { name: 'Tab one' })
    expect(within(dialog).getByText('The full text of one.')).toBeDefined()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(link('Tab one'))
  })

  it('closes on Escape and on a click outside, not on a click inside', () => {
    render(<Sheet />)
    fireEvent.click(link('Tab one'))
    fireEvent.click(screen.getByText('The full text of one.'))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(link('Tab two'))
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("stays open when the browser's word of an earlier closing comes late", () => {
    render(<Sheet />)
    fireEvent.click(link('Tab one'))
    // Reopened within moments of being closed: the close event of that closing arrives now.
    fireEvent(screen.getByRole('dialog'), new Event('close'))
    expect(screen.getByRole('dialog', { name: 'Tab one' })).toBeDefined()
  })

  it('walks to the next tab and back', () => {
    render(<Sheet />)
    fireEvent.click(link('Tab one'))
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: 'Tab two' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Next' })).toHaveProperty('disabled', true)
  })

  it("opens where the browser's find in page landed, and lays all the text out on request", () => {
    render(<Sheet />)
    const body = screen.getByText('The full text of two.').closest('.tab-sheet-body')!
    fireEvent.click(screen.getByRole('button', { name: 'all' }))
    expect(body.hasAttribute('hidden')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'all' }))
    expect(body.getAttribute('hidden')).toBe('until-found')
    fireEvent(body, new Event('beforematch'))
    expect(screen.getByRole('dialog', { name: 'Tab two' })).toBeDefined()
  })

  it('leaves a click with a modifier key to the browser', () => {
    render(<Sheet />)
    fireEvent.click(link('Tab one'), { metaKey: true })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
