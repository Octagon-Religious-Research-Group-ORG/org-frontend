// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PowerMode } from './PowerMode'
import { WORDS } from './words'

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

const octagon = () => screen.getByRole('button', { name: WORDS.offer })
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
    // jsdom has the element and not its methods
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true
    }
    HTMLDialogElement.prototype.close = function () {
      this.open = false
    }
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

  it('ends at once on a light page too, where only the last picture takes time to go', () => {
    document.documentElement.style.backgroundColor = 'rgb(241, 237, 250)'
    render(<PowerMode />)
    begin()
    pass(150)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByRole('dialog', { name: WORDS.early.title })).toBeDefined()
    expect(octagon()).toBeDefined()
    expect(window.orgMode?.now.arc).toBe(0)
    pass(4)
    const left = Number(document.documentElement.style.getPropertyValue('--org-mode-lit'))
    expect(left).toBeGreaterThan(0.3)
    expect(left).toBeLessThan(0.8)
    pass(8)
    expect(isOn()).toBe(false)
    expect(document.querySelector('.org-mode-field')).toBeNull()
    document.documentElement.removeAttribute('style')
  })

  it('begins anew while the last picture is still fading', () => {
    document.documentElement.style.backgroundColor = 'rgb(241, 237, 250)'
    render(<PowerMode />)
    begin()
    pass(150)
    fireEvent.keyDown(window, { key: 'Escape' })
    pass(2)
    begin()
    pass(60)
    expect(isOn()).toBe(true)
    expect(window.orgMode?.now.arc).toBeGreaterThan(50)
    document.documentElement.removeAttribute('style')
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
      screen.getByRole('button', { name: WORDS.end }),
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
    // nothing was running, so nothing is said about ending it
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(isOn()).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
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

  it('goes on after a quiet room that was opened by itself, and comes down by itself', () => {
    render(<PowerMode />)
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('radio', { name: '5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    pass(20)
    const inside = window.orgMode!.now.force
    fireEvent.click(screen.getByRole('dialog', { name: 'Quiet room' }))
    expect(isOn()).toBe(true)
    expect(window.orgMode?.now.arc).toBeCloseTo(20, 0)
    // nothing of its light is lost at the door
    expect(window.orgMode!.now.force.lit).toBeCloseTo(inside.lit, 1)
    expect(window.orgMode!.now.force.fold).toBeCloseTo(inside.fold, 1)
    pass(290)
    expect(isOn()).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe(WORDS.passed)
  })

  it('comes down after the room too, when the arc has passed inside it', () => {
    render(<PowerMode />)
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('radio', { name: '5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    pass(400)
    fireEvent.keyDown(document.body, { key: 'a' })
    expect(isOn()).toBe(true)
    pass(10)
    expect(window.orgMode!.now.force.lit).toBeGreaterThan(0.1)
    pass(16)
    expect(isOn()).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('leaves the page itself untouched after the room', () => {
    render(
      <>
        <main data-testid="page" />
        <PowerMode />
      </>,
      { container: document.body },
    )
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    pass(20)
    expect(screen.getByTestId('page').style.opacity).toBe('0')
    fireEvent.keyDown(document.body, { key: 'a' })
    pass(2)
    expect(Number(screen.getByTestId('page').style.opacity)).toBeGreaterThan(0.5)
    pass(8)
    expect(screen.getByTestId('page').style.opacity).toBe('')
  })

  it('says a word when it is ended early, and only then', () => {
    render(<PowerMode />)
    const word = () => screen.queryByRole('dialog', { name: WORDS.early.title })
    expect(word()).toBeNull()
    begin()
    pass(60)
    fireEvent.click(screen.getByRole('button', { name: WORDS.end }))
    expect(word()).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: WORDS.early.close }))
    expect(word()).toBeNull()
    // a second time as well
    begin()
    expect(word()).toBeNull()
    pass(60)
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false)
    expect(word()).toBeTruthy()
    // four sentences at most, the heading counted
    const { title, text } = WORDS.early
    expect(`${title}. ${text}`.match(/[.!?](\s|$)/g)?.length).toBeLessThan(5)
  })

  it('stays in the room when the button was held and drawn across it', () => {
    render(<PowerMode />)
    fireEvent.click(octagon())
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    const room = screen.getByRole('dialog', { name: 'Quiet room' })
    fireEvent.pointerDown(room, { clientX: 100, clientY: 100 })
    fireEvent.click(room, { clientX: 300, clientY: 140 })
    expect(screen.queryByRole('dialog', { name: 'Quiet room' })).toBeTruthy()
  })

  it('Escape ends the quiet room and the arc together', () => {
    render(<PowerMode />)
    begin()
    fireEvent.click(screen.getByRole('button', { name: 'Quiet room' }))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Quiet room' })).toBeNull()
    expect(isOn()).toBe(false)
  })

  it('is not offered on the admin pages', () => {
    place.pathname = '/admin/website'
    render(<PowerMode />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
