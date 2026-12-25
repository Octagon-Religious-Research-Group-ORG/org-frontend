import { describe, expect, it } from 'vitest'
import {
  CEILING,
  LENGTHS,
  PLAIN,
  WAITING,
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

  it('does almost nothing for the first part', () => {
    for (const length of seconds)
      for (let u = 0; u <= WAITING - 0.04; u += 0.005) {
        const force = forceAt(u * length, length)
        expect(force.lit).toBeLessThanOrEqual(0.16)
        expect(force.breath + force.fold + force.wild).toBe(0)
      }
  })

  it('reaches every strength, and the height is the last to come and the first to leave', () => {
    const at = (u: number) => forceAt(u * 900, 900)
    for (const name of names) {
      const highest = Math.max(
        ...Array.from({ length: 1000 }, (_, i) => at(i / 1000)[name]),
      )
      expect(highest).toBeGreaterThan(0.99)
    }
    expect(at(0.45)).toMatchObject({ wild: 0 })
    expect(at(0.85)).toMatchObject({ wild: 0 })
    expect(at(0.85).lit).toBeGreaterThan(0.5)
  })

  // The flash rule, on the arc itself: the light a point can have is its strength times the ceiling.
  it('never changes the light by a tenth, in any second of the shortest arc', () => {
    for (const length of seconds)
      for (let s = 0; s < length; s += 0.5)
        for (const name of names)
          expect(
            Math.abs(forceAt(s + 1, length)[name] - forceAt(s, length)[name]),
          ).toBeLessThan(0.05)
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
