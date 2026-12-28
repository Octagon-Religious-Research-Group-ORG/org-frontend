import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/components/blotter/blotter.css', 'utf8')

type Rgb = [number, number, number]

function tokens(selector: string) {
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2]]),
  )
}

function parse(value: string): [Rgb, number] {
  if (value.startsWith('#')) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16))
    return [[r, g, b], 1]
  }
  const [r, g, b, a] = value.match(/[\d.]+/g)!.map(Number)
  return [[r, g, b], a]
}

const mix = (over: Rgb, under: Rgb, share: number) =>
  over.map((part, at) => part * share + under[at] * (1 - share)) as Rgb

function luminance(color: Rgb) {
  const [r, g, b] = color.map((part) => {
    const c = part / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: Rgb, b: Rgb) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const shared = tokens(':root')
const schemes = {
  dark: shared,
  light: { ...shared, ...tokens(":root[data-scheme='light']") },
  classic: { ...shared, ...tokens(":root[data-scheme='classic']") },
}

describe.each(Object.entries(schemes))('the %s scheme', (_name, scheme) => {
  const wedges = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => parse(shared[`w${n}`])[0])
  const ground = parse(scheme.ground)[0]
  const share = parseFloat(scheme['ground-light']) / 100
  const wash = parseFloat(scheme['tab-wash']) / 100
  const [tab, tabAlpha] = parse(scheme.tab)
  const paper = parse(scheme.paper)[0]
  // Mixed here in sRGB, the page in OKLab: close enough for a floor, and the core of light only helps.
  const grounds = wedges.map((wedge) => mix(wedge, ground, share))
  const tabs = grounds.flatMap((under) =>
    wedges.map((hue) => mix(hue, mix(tab, under, tabAlpha), wash)),
  )
  const surfaces = [paper, ground, ...grounds, ...tabs]

  it.each(['ink', 'ink-soft', 'ink-mute', 'ink-violet', 'ink-green', 'ink-rust'])(
    '--%s reads at AA on the ground, the paper and every tab',
    (ink) => {
      const worst = Math.min(
        ...surfaces.map((surface) => contrast(parse(scheme[ink])[0], surface)),
      )
      expect(worst).toBeGreaterThanOrEqual(4.5)
    },
  )
})
