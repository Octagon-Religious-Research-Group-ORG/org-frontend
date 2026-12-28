// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SCHEMES,
  SCHEME_KEY,
  SCHEME_SCRIPT,
  currentScheme,
  setScheme,
} from './scheme'

const beforePaint = () => new Function(SCHEME_SCRIPT)()

describe('the choice of scheme', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.scheme
  })

  it('is dark for someone who never chose', () => {
    beforePaint()
    expect(currentScheme()).toBe('dark')
    expect(localStorage.length).toBe(0)
  })

  it.each(SCHEMES)('remembers the %s look before the first paint', (scheme) => {
    setScheme(scheme)
    delete document.documentElement.dataset.scheme
    beforePaint()
    expect(currentScheme()).toBe(scheme)
    expect(localStorage.getItem(SCHEME_KEY)).toBe(scheme)
  })

  it('takes no notice of a word it does not know', () => {
    localStorage.setItem(SCHEME_KEY, 'sepia')
    beforePaint()
    expect(document.documentElement.dataset.scheme).toBeUndefined()
    expect(currentScheme()).toBe('dark')
  })

  it('still changes the page when storage is refused', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('refused')
    })
    setScheme('light')
    expect(currentScheme()).toBe('light')
  })
})
