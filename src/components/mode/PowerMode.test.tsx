// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PowerMode } from './PowerMode'

const place = vi.hoisted(() => ({ pathname: '/about' }))
vi.mock('@tanstack/react-router', () => ({ useLocation: () => place }))

let frames: Array<FrameRequestCallback> = []
let now = 0
let reduced = false
let hidden = false

/** Lets `seconds` pass, a second at a time. */
function pass(seconds: number) {
  act(() => {
    for (let i = 0; i < seconds; i++) {
      now += 1000
      const due = frames
      frames = []
      due.forEach((f) => f(now))
    }
  })
}

const octagon = () => screen.getByRole('button', { name: /quiet room$/ })
const begin = () => {
  fireEvent.click(octagon())
  fireEvent.click(screen.getByRole('button', { name: /^(Begin|Show)/ }))
}
const isOn = () => document.documentElement.classList.contains('org-mode')

describe('PowerMode', () => {
  beforeEach(() => {
    frames = []
    now = 0
    reduced = false
    hidden = false
    place.pathname = '/about'
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) =>
      frames.push(f),
    )
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []))
    vi.stubGlobal('scrollTo', vi.fn())
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('reduced-motion') && reduced,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    // jsdom draws nothing: this is the way of a browser without WebGL
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('never starts by itself, and keeps nothing on the device', () => {
    render(<PowerMode />)
    pass(20)
    expect(isOn()).toBe(false)
    begin()
    pass(200)
    expect(isOn()).toBe(true)
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0)
    expect(document.cookie).toBe('')
  })

  it('ends by itself after the length that was chosen', () => {
    render(<PowerMode />)
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('radio', { name: '5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Begin' }))
    pass(298)
    expect(isOn()).toBe(true)
    pass(3)
    expect(isOn()).toBe(false)
    expect(document.querySelector('.org-mode-field')).toBeNull()
    expect(document.documentElement.getAttribute('style') ?? '').toBe('')
  })

  it('ends at once with Escape, and with its button', () => {
    render(<PowerMode />)
    begin()
    pass(400)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(isOn()).toBe(false)
    begin()
    pass(400)
    fireEvent.click(
      screen.getByRole('button', { name: 'End the power-user mode' }),
    )
    expect(isOn()).toBe(false)
  })

  it('goes on when the page changes', () => {
    const { rerender } = render(<PowerMode />)
    begin()
    pass(100)
    place.pathname = '/beliefs'
    rerender(<PowerMode />)
    expect(window.orgMode?.now.arc).toBeCloseTo(100, 0)
  })

  it('waits while the tab is hidden', () => {
    render(<PowerMode />)
    begin()
    pass(50)
    hidden = true
    fireEvent(document, new Event('visibilitychange'))
    pass(100)
    expect(window.orgMode?.now.arc).toBeCloseTo(50, 0)
    hidden = false
    fireEvent(document, new Event('visibilitychange'))
    pass(10)
    expect(window.orgMode?.now.arc).toBeCloseTo(60, 0)
  })

  it('is one still picture where less motion is asked for', () => {
    reduced = true
    render(<PowerMode />)
    fireEvent.click(octagon())
    expect(screen.queryByRole('radio')).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: 'Show the still picture' }),
    )
    expect(isOn()).toBe(true)
    expect(frames).toHaveLength(0)
    expect(window.orgMode?.now.length).toBe(0)
  })

  it('opens the quiet room, and any key brings the page back with the arc still running', () => {
    render(
      <>
        <main data-testid="page" />
        <PowerMode />
      </>,
      { container: document.body },
    )
    begin()
    pass(30)
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    expect(screen.getByRole('dialog', { name: 'Quiet room' })).toBeTruthy()
    expect(screen.getByTestId('page').hasAttribute('inert')).toBe(true)
    pass(20)
    fireEvent.keyDown(document.body, { key: 'Tab' })
    expect(screen.queryByRole('dialog')).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'a' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('page').hasAttribute('inert')).toBe(false)
    expect(isOn()).toBe(true)
    expect(window.orgMode?.now.arc).toBeCloseTo(50, 0)
  })

  it('leaves the plain page after a quiet room without an arc, and Escape ends both', () => {
    render(<PowerMode />)
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    pass(20)
    fireEvent.click(screen.getByRole('dialog', { name: 'Quiet room' }))
    expect(isOn()).toBe(false)
    begin()
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(isOn()).toBe(false)
  })

  it('is not offered on the admin pages', () => {
    place.pathname = '/admin/website'
    render(<PowerMode />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
