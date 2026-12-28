import { describe, expect, it } from 'vitest'
import {
  CEILING,
  COMING_UP,
  LENGTHS,
  PLAIN,
  breathAt,
  forceAt,
  strongest,
} from './arc'

const seconds = LENGTHS.map((minutes) => minutes * 60)
const names = ['lit', 'breath', 'fold', 'wild'] as const

describe('the arc', () => {
  it('begins and ends at the plain page', () => {
    for (const length of seconds) {
      expect(forceAt(0, length)).toEqual(PLAIN)
      expect(forceAt(length, length)).toEqual(PLAIN)
      expect(forceAt(length - 0.05, length).lit).toBeLessThan(0.001)
    }
  })

  it('comes on in the first minute, the same for every length', () => {
    for (const length of seconds) {
      expect(forceAt(6, length).lit).toBeGreaterThan(0.3)
      expect(forceAt(30, length).lit).toBeGreaterThan(0.8)
      expect(forceAt(60, length).lit).toBeGreaterThan(0.99)
      expect(forceAt(60, length).breath).toBeGreaterThan(0.99)
      expect(forceAt(60, length).fold).toBeGreaterThan(0.9)
      for (let s = 0; s <= COMING_UP; s += 5)
        expect(forceAt(s, length)).toEqual(forceAt(s, 300))
      for (const name of names)
        expect(forceAt(COMING_UP, length)[name]).toBeCloseTo(1)
    }
  })

  it('stretches the height and the way down with the length', () => {
    const height = (length: number) => {
      let n = 0
      for (let s = 0; s < length; s++) if (forceAt(s, length).wild > 0.95) n++
      return n
    }
    expect(height(300)).toBeGreaterThan(80)
    expect(height(900)).toBeGreaterThan(350)
    expect(height(3600)).toBeGreaterThan(1500)
    // the last to come is the first to leave, and the light is the last of all
    const late = forceAt(780, 900)
    expect(late.wild).toBe(0)
    expect(late.fold).toBeLessThan(late.breath)
    expect(late.breath).toBeLessThan(1)
    expect(late.lit).toBeGreaterThan(0.1)
  })

  // The flash rule, on the arc itself: the light a point can have is its strength times the ceiling, so a strength
  // may change by a tenth while the light changes by a hundredth. What moves the page keeps to half of that.
  it('never changes the light by a tenth, in any second of the shortest arc', () => {
    for (const length of seconds)
      for (let s = 0; s < length; s += 0.5)
        for (const name of names)
          expect(
            Math.abs(forceAt(s + 1, length)[name] - forceAt(s, length)[name]),
          ).toBeLessThan(name === 'lit' ? 0.1 : 0.05)
    expect(CEILING.words).toBeLessThan(0.03)
    expect(CEILING.page).toBeLessThan(0.1)
    expect(CEILING.room).toBeLessThanOrEqual(0.2)
  })

  it('takes the stronger of the arc and the quiet room', () => {
    const a = { lit: 0.2, breath: 0.5, fold: 0, wild: 0 }
    const b = { lit: 1, breath: 0, fold: 1, wild: 0.2 }
    expect(strongest(a, b, 0)).toEqual(a)
    expect(strongest(a, b, 0.5)).toEqual({
      lit: 0.5,
      breath: 0.5,
      fold: 0.5,
      wild: 0.1,
    })
  })

  it('breathes once in ten seconds, four in and six out', () => {
    expect(breathAt(0)).toBeCloseTo(0)
    expect(breathAt(4)).toBeCloseTo(1)
    expect(breathAt(10)).toBeCloseTo(0)
    expect(breathAt(7)).toBeCloseTo(0.5)
  })
})
