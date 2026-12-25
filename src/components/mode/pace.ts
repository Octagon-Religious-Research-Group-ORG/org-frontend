/**
 * How much of the screen is drawn, and how often a second. Slow frames step it down one level at a time, good
 * ones step it up again, and the lowest level keeps drawing (my-template: HEAVY-GRAPHICS-THAT-STAY-UP.md).
 */
export const LEVELS = [
  { scale: 0.8, rate: 40 },
  { scale: 0.55, rate: 30 },
  { scale: 0.36, rate: 24 },
] as const

const WINDOW = 45
const GOOD_WINDOWS = 6

export function createPace(first: number) {
  let level = first
  let gaps: Array<number> = []
  let good = 0
  let skip = 10

  return {
    get level() {
      return level
    },
    get look() {
      return LEVELS[level]
    },
    /** After a start, a resize or a return: the first frames do not count. */
    settle() {
      gaps = []
      skip = 10
    },
    /** One frame's gap in milliseconds; true when the level changed. */
    frame(gap: number): boolean {
      if (skip > 0) {
        skip--
        return false
      }
      if (gap > 500) return false
      gaps.push(gap)
      if (gaps.length < WINDOW) return false
      const middle = [...gaps].sort((a, b) => a - b)[Math.floor(WINDOW / 2)]
      gaps = []
      const due = 1000 / LEVELS[level].rate
      if (middle > due * 1.7) {
        good = 0
        if (level === LEVELS.length - 1) return false
        level++
        skip = 10
        return true
      }
      // never above where the device began: a phone stays light
      if (middle < due * 1.25 && level > first && ++good >= GOOD_WINDOWS) {
        good = 0
        level--
        skip = 10
        return true
      }
      return false
    },
  }
}
