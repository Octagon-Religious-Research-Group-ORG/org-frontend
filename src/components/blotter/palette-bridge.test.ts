import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/components/blotter/palette-bridge.css', 'utf8')

const sources = readdirSync('src', { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.|archive/.test(file))
  .map((file) => readFileSync(`src/${file}`, 'utf8'))

/** Dark words on a filled button are right in both schemes. */
const SAME_IN_BOTH = '#0b0d12'

describe('the light counterpart of colours named one by one', () => {
  it('is there for every colour of words', () => {
    const named = new Set(
      sources.flatMap((source) =>
        [
          ...source.matchAll(/(?<![\w:-])((?:group-)?(?:hover:)?text-\[(#[0-9a-f]{6})\])/g),
        ]
          .filter((match) => match[2] !== SAME_IN_BOTH)
          .map((match) => match[1]),
      ),
    )
    expect(named.size).toBeGreaterThan(20)
    expect([...named].filter((name) => !css.includes(`'${name}'`))).toEqual([])
  })
})
