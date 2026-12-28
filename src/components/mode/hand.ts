/**
 * The visitor's hand in the field: the pointer, or a finger. The field is dragged along by it, parts around it and
 * closes behind it, like water, and the whole figure leans toward it.
 *
 * Pure numbers, so that the limits can be tested without a browser (hand.test.ts). However fast the real pointer
 * goes, the hand in the field never goes faster than FASTEST, and a shaking pointer hardly moves it: that is what
 * keeps a quick hand from turning the pattern into flicker. The hand moves the figure and never the ceiling of its
 * light (field.ts).
 *
 * Lengths are in the field's own unit: half of the window's shorter side, from its middle, up is plus.
 */
export type Point = { x: number; y: number }

export type HandLook = {
  /** The hand, and behind it three points that follow one another: its wake. */
  wake: ReadonlyArray<Point>
  /** 0 to 1: how much of the hand is there. */
  touch: number
  /** -1 to 1, both ways: how far the figure leans. */
  lean: Point
}

/** Units a second, for the hand. */
export const FASTEST = 1.5
/** Parts of the whole lean a second. */
export const FASTEST_LEAN = 0.6
/** What stays of the hand while a mouse rests. */
const RESTING = 0.45

const HAND = 0.26
const WAKE = 0.42
const LEAN = 0.8

/** From `from` toward `to`, softly, and never further than `most`. */
function toward(from: Point, to: Point, share: number, most = Infinity) {
  let x = (to.x - from.x) * share
  let y = (to.y - from.y) * share
  const far = Math.hypot(x, y)
  if (far > most) {
    x *= most / far
    y *= most / far
  }
  from.x += x
  from.y += y
}

export function createHand() {
  const wake: Array<Point> = Array.from({ length: 4 }, () => ({ x: 0, y: 0 }))
  const lean: Point = { x: 0, y: 0 }
  const aim: Point = { x: 0, y: 0 }
  const leanTo: Point = { x: 0, y: 0 }
  let touch = 0
  let here = false
  let idle = 0

  return {
    get look(): HandLook {
      return { wake, touch, lean }
    },
    /** The pointer is at this place of a window of this size, in CSS pixels. */
    to(x: number, y: number, width: number, height: number) {
      const unit = 2 / Math.min(width, height)
      aim.x = (x - width / 2) * unit
      aim.y = (height / 2 - y) * unit
      leanTo.x = Math.min(1, Math.max(-1, (x / width) * 2 - 1))
      leanTo.y = Math.min(1, Math.max(-1, 1 - (y / height) * 2))
      // a hand that comes back begins where it touches, not where it was last
      if (touch < 0.02) for (const p of wake) Object.assign(p, aim)
      here = true
      idle = 0
    },
    /** The finger is lifted, or the pointer has left the window. */
    lift() {
      here = false
    },
    step(dt: number) {
      idle += dt
      const goal = !here ? 0 : idle < 1.5 ? 1 : RESTING
      touch += (goal - touch) * (1 - Math.exp(-dt / (goal > touch ? 0.7 : 1.6)))
      toward(wake[0], aim, 1 - Math.exp(-dt / HAND), FASTEST * dt)
      for (let i = 1; i < wake.length; i++)
        toward(wake[i], wake[i - 1], 1 - Math.exp(-dt / WAKE))
      toward(lean, leanTo, 1 - Math.exp(-dt / LEAN), FASTEST_LEAN * dt)
    },
  }
}
