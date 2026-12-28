import { describe, expect, it } from 'vitest'
import { LEVELS, createPace } from './pace'

const feed = (pace: ReturnType<typeof createPace>, gap: number, n: number) => {
  for (let i = 0; i < n; i++) pace.frame(gap)
}

describe('the pace', () => {
  it('steps down one level at a time, and the lowest keeps drawing', () => {
    const pace = createPace(0)
    feed(pace, 80, 60)
    expect(pace.level).toBe(1)
    feed(pace, 90, 600)
    expect(pace.level).toBe(LEVELS.length - 1)
  })

  it('steps up again after a good stretch, never above where it began', () => {
    const pace = createPace(1)
    feed(pace, 90, 60)
    expect(pace.level).toBe(2)
    feed(pace, 30, 2000)
    expect(pace.level).toBe(1)
  })

  it('does not count the first frames or one long gap', () => {
    const pace = createPace(0)
    feed(pace, 200, 9)
    feed(pace, 25, 44)
    pace.frame(4000)
    feed(pace, 25, 10)
    expect(pace.level).toBe(0)
  })
})
