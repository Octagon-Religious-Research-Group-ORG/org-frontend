import { describe, expect, it } from 'vitest'
import { FASTEST, FASTEST_LEAN, createHand } from './hand'

const W = 1280
const H = 860
const run = (hand: ReturnType<typeof createHand>, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.025) hand.step(0.025)
}

describe('the hand in the field', () => {
  it('follows the pointer, and its wake closes behind it', () => {
    const hand = createHand()
    hand.to(W / 2, H / 2, W, H)
    run(hand, 1)
    hand.to(W, H / 2, W, H)
    run(hand, 0.5)
    const { wake } = hand.look
    expect(wake[0].x).toBeGreaterThan(wake[1].x)
    expect(wake[1].x).toBeGreaterThan(wake[3].x)
    run(hand, 5)
    expect(wake[0].x).toBeCloseTo(W / H, 2)
    expect(wake[3].x).toBeCloseTo(wake[0].x, 2)
    expect(hand.look.lean.x).toBeCloseTo(1, 1)
  })

  it('never goes faster than its limit, however fast the pointer', () => {
    const hand = createHand()
    hand.to(0, 0, W, H)
    run(hand, 1)
    for (let n = 0; n < 200; n++) {
      hand.to(n % 2 ? W : 0, n % 3 ? H : 0, W, H)
      const from = { ...hand.look.wake[0] }
      const lean = { ...hand.look.lean }
      hand.step(0.025)
      const { wake, lean: now } = hand.look
      expect(Math.hypot(wake[0].x - from.x, wake[0].y - from.y)).toBeLessThan(
        FASTEST * 0.025 + 1e-9,
      )
      expect(Math.hypot(now.x - lean.x, now.y - lean.y)).toBeLessThan(
        FASTEST_LEAN * 0.025 + 1e-9,
      )
    }
  })

  it('hardly feels a shaking pointer', () => {
    const hand = createHand()
    hand.to(W / 2, H / 2, W, H)
    run(hand, 1)
    let least = Infinity
    let most = -Infinity
    // five times a second from side to side
    for (let t = 0; t < 4; t += 0.025) {
      hand.to(W / 2 + 400 * Math.sin(t * 2 * Math.PI * 5), H / 2, W, H)
      hand.step(0.025)
      if (t < 1) continue
      least = Math.min(least, hand.look.wake[0].x)
      most = Math.max(most, hand.look.wake[0].x)
    }
    expect(most - least).toBeLessThan(0.25)
  })

  it('goes when the finger is lifted, and comes back where it touches', () => {
    const hand = createHand()
    hand.to(100, 100, W, H)
    run(hand, 3)
    expect(hand.look.touch).toBeGreaterThan(0.3)
    hand.lift()
    run(hand, 9)
    expect(hand.look.touch).toBeLessThan(0.02)
    hand.to(W / 2, H / 2, W, H)
    expect(hand.look.wake[0].x).toBeCloseTo(0)
  })
})
