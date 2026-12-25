// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SCHEME_KEY, SCHEME_SCRIPT, currentScheme, setScheme } from './scheme'

const beforePaint = () => new Function(SCHEME_SCRIPT)()

describe('the choice of scheme', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
    delete document.documentElement.dataset.scheme
  })

  it('is light for someone who never chose', () => {
    beforePaint()
    expect(currentScheme()).toBe('light')
  })

  it('remembers the dark look before the first paint', () => {
    setScheme('dark')
    delete document.documentElement.dataset.scheme
    beforePaint()
    expect(currentScheme()).toBe('dark')
    setScheme('light')
    expect(localStorage.getItem(SCHEME_KEY)).toBe('light')
  })

  it('still changes the page when storage is refused', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('refused')
    })
    setScheme('dark')
    expect(currentScheme()).toBe('dark')
  })
})
