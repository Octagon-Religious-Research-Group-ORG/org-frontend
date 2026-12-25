import { describe, expect, it } from 'vitest'
import type { Product } from './api'
import { groupOfferings, moved } from './catalog'

const offering = (slug: string, category: string) =>
  ({ slug, category }) as Product

describe('groupOfferings', () => {
  it('follows the order of the categories, and hides nothing', () => {
    const groups = groupOfferings(
      [
        offering('a', 'lab-tools'),
        offering('b', 'models'),
        offering('c', 'lost-one'),
        offering('d', 'lab-tools'),
      ],
      [
        { slug: 'models', name: 'Models' },
        { slug: 'empty', name: 'Empty' },
        { slug: 'lab-tools', name: 'Lab' },
      ],
    )
    expect(
      groups.map((group) => [
        group.name,
        group.offerings.map(({ slug }) => slug),
      ]),
    ).toEqual([
      ['Models', ['b']],
      ['Empty', []],
      ['Lab', ['a', 'd']],
      ['lost one', ['c']],
    ])
  })
})

describe('moved', () => {
  it('trades places with a neighbour, and stops at both ends', () => {
    expect(moved(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moved(['a', 'b'], 0, 1)).toEqual(['b', 'a'])
    expect(moved(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moved(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  })
})
