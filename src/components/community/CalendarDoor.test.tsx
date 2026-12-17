// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CALENDAR_URL, CalendarDoor, DOOR_KEY } from './CalendarDoor'

describe('CalendarDoor', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
  })

  // No vitest globals here, so Testing Library does not unmount between tests by itself.
  afterEach(() => {
    cleanup()
  })

  it('points to the calendar on the first view of a visit', () => {
    render(<CalendarDoor />)
    const link = screen.getByRole('link', { name: 'Open the calendar' })
    expect(link.getAttribute('href')).toBe(CALENDAR_URL)
    expect(window.sessionStorage.getItem(DOOR_KEY)).toBe('seen')
  })

  it('does not show again in the same visit', () => {
    window.sessionStorage.setItem(DOOR_KEY, 'seen')
    render(<CalendarDoor />)
    expect(screen.queryByRole('link', { name: 'Open the calendar' })).toBeNull()
  })

  it('closes with its button and with Escape', () => {
    const { unmount } = render(<CalendarDoor />)
    fireEvent.click(screen.getByRole('button', { name: /Close the note/ }))
    expect(screen.queryByRole('link', { name: 'Open the calendar' })).toBeNull()
    unmount()
    window.sessionStorage.clear()
    render(<CalendarDoor />)
    fireEvent.keyDown(screen.getByRole('link', { name: 'Open the calendar' }), {
      key: 'Escape',
    })
    expect(screen.queryByRole('link', { name: 'Open the calendar' })).toBeNull()
  })
})
