// @vitest-environment jsdom

import { readFileSync, readdirSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ANSWER_KEY,
  KEPT,
  WELCOME_KEY,
  clearKept,
  holdToAnswer,
  keeps,
  keptNow,
  markWelcomed,
  setAnswer,
  welcomeSeen,
} from './remember'
import { setScheme } from '../blotter/scheme'
import { PLACES, WELCOME } from './words'

const signal = (on: boolean) =>
  Object.defineProperty(navigator, 'globalPrivacyControl', {
    value: on,
    configurable: true,
  })

beforeEach(() => {
  signal(false)
  localStorage.clear()
  sessionStorage.clear()
})

describe('the list', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|archive/.test(file))
    .map((file) => ({ file, code: readFileSync(`src/${file}`, 'utf8') }))
  const touching = files.filter(({ code }) =>
    /(local|session)Storage\s*[.?[]|document\.cookie|indexedDB|cookieStore/.test(
      code,
    ),
  )

  it('names every file that touches the browser’s storage', () => {
    expect(touching.map(({ file }) => file).sort()).toEqual([
      'components/arrival/remember.ts',
      'components/blotter/scheme.ts',
      'components/community/CalendarDoor.tsx',
      'components/members/GetStartedChecklist.tsx',
      'lib/cart.tsx',
      'lib/membership-api.ts',
      'lib/membership-draft.ts',
      'lib/membership.ts',
    ])
  })

  it('names everything those files keep', () => {
    const kept = touching.flatMap(({ code }) =>
      [...code.matchAll(/\w*KEY = '([^']+)'|key = `([\w-]+)\$/g)].map(
        (match) => match[1] || `${match[2]}*`,
      ),
    )
    expect(kept).toContain('org-scheme')
    const listed = [ANSWER_KEY, ...KEPT.map((item) => item.key)]
    for (const name of kept) expect(listed).toContain(name)
  })

  it('knows the router’s own name for a reader’s place', () => {
    const router = readFileSync(
      'node_modules/@tanstack/router-core/dist/esm/scroll-restoration.js',
      'utf8',
    )
    const name = /storageKey = "([^"]+)"/.exec(router)?.[1]
    expect(KEPT.map((item) => item.key)).toContain(name)
  })

  it('is still right that nothing reads the early Join page’s names', () => {
    const readers = files.filter(({ code }) => /lib\/membership['"]/.test(code))
    expect(readers).toEqual([])
  })
})

describe('the answer', () => {
  const fill = () => {
    localStorage.setItem('org-scheme', 'light')
    localStorage.setItem('org-beliefs-m_1', '[]')
    localStorage.setItem('__clerk_environment', '{}')
    sessionStorage.setItem('org-calendar-door', 'seen')
  }

  it('clears the list, keeps one word, and leaves the sign-in alone', () => {
    fill()
    setAnswer(false)
    expect({ ...localStorage }).toEqual({
      [ANSWER_KEY]: 'no',
      __clerk_environment: '{}',
    })
    expect(sessionStorage.length).toBe(0)
    expect(keeps()).toBe(false)

    setScheme('classic')
    markWelcomed()
    expect(Object.keys(localStorage)).toHaveLength(2)

    setAnswer(true)
    expect(keeps()).toBe(true)
    expect(localStorage.getItem(ANSWER_KEY)).toBeNull()
  })

  it('is given by the browser’s signal too, and then is not kept itself', () => {
    fill()
    localStorage.setItem(ANSWER_KEY, 'no')
    signal(true)
    const stop = holdToAnswer()
    expect(Object.keys(localStorage)).toEqual(['__clerk_environment'])
    sessionStorage.setItem('tsr-scroll-restoration-v1_3', '{}')
    window.dispatchEvent(new Event('pagehide'))
    expect(sessionStorage.length).toBe(0)
    stop()
  })

  it('never takes an unfinished member page in passing, only when asked', () => {
    const draft = 'org-members-join-draft'
    localStorage.setItem('org-members-guest', '1')
    sessionStorage.setItem(draft, '{}')
    setAnswer(false)
    expect(sessionStorage.getItem(draft)).toBeNull()

    // The form goes on keeping it, and signing in loads the page anew.
    sessionStorage.setItem(draft, '{}')
    const stop = holdToAnswer()
    window.dispatchEvent(new Event('pagehide'))
    expect(sessionStorage.getItem(draft)).toBe('{}')
    expect(localStorage.getItem('org-members-guest')).toBeNull()
    stop()
  })

  it('leaves everything in place when nothing was asked', () => {
    fill()
    const stop = holdToAnswer()
    window.dispatchEvent(new Event('pagehide'))
    expect(localStorage.getItem('org-scheme')).toBe('light')
    stop()
  })

  it('keeps nothing where the browser refuses storage', () => {
    const refused = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('refused')
      })
    expect(keeps()).toBe(false)
    expect(keptNow(KEPT[0])).toBe('nothing')
    expect(() => clearKept()).not.toThrow()
    refused.mockRestore()
  })

  it('says what is there now, and shows only plain words', () => {
    fill()
    localStorage.setItem('org-offerings-cart-token', 'abc')
    const now = (key: string) => keptNow(KEPT.find((k) => k.key === key)!)
    expect(now('org-scheme')).toBe('“light”')
    expect(now('org-offerings-cart-token')).toBe('something is kept')
    expect(now('org-beliefs-*')).toBe('something is kept')
    expect(now('org-members')).toBe('nothing')
  })
})

describe('the welcome', () => {
  it('is remembered', () => {
    expect(welcomeSeen()).toBe(false)
    markWelcomed()
    expect(localStorage.getItem(WELCOME_KEY)).toBe('seen')
    expect(welcomeSeen()).toBe(true)
  })

  it('is offered once a visit when nothing is kept', () => {
    setAnswer(false)
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([])
    const from = vi.spyOn(document, 'referrer', 'get')
    from.mockReturnValue('https://example.org/')
    expect(welcomeSeen()).toBe(false)
    from.mockReturnValue(`${window.location.origin}/beliefs`)
    expect(welcomeSeen()).toBe(true)
    vi.restoreAllMocks()
  })

  it('says ORG’s own words, and whose each place is', () => {
    expect(WELCOME.says[0]).toMatch(/^ORG aims to improve the Universe/)
    expect(WELCOME.says[1]).toMatch(/majority-rules voting system/)
    expect(PLACES.find((p) => /dApp/.test(p.name))?.note).toMatch(
      /not ORG’s site/,
    )
  })
})
