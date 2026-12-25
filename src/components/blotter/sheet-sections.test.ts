import { describe, expect, it } from 'vitest'
import { DEFAULT_WEBSITE_PAGES } from '#/lib/content-defaults'
import type { ReferenceBlock } from '#/lib/content-types'
import { firstSentences, plainText, sheetSections } from './sheet-sections'

const outline = (marker: string, depth: number, text = marker): ReferenceBlock => ({
  id: `${marker}${text}`,
  kind: 'outline',
  marker,
  depth,
  text,
})

const pages = Object.values(DEFAULT_WEBSITE_PAGES).flatMap((page) =>
  page.kind === 'reference' ? [page] : [],
)

describe('sheet sections', () => {
  it.each(pages.map((page) => [page.id, page] as const))(
    'keeps every line of %s, in its order and word for word',
    (_id, page) => {
      const sections = sheetSections(page.blocks)
      const kept = sections.flatMap((section) => section.blocks)
      expect(kept.map((block) => [block.id, block.marker, block.text])).toEqual(
        page.blocks.map((block) => [block.id, block.marker, block.text]),
      )
      expect(new Set(sections.map((section) => section.id)).size).toBe(sections.length)
    },
  )

  it.each(pages.map((page) => [page.id, page] as const))(
    "takes every title and lead on %s from the section's own words",
    (_id, page) => {
      for (const section of sheetSections(page.blocks)) {
        const words = section.blocks.map((block) => plainText(block.text)).join('\n')
        expect(words).toContain(section.title)
        expect(words).toContain(section.lead)
        expect(section.title).not.toBe('')
      }
    },
  )

  it('does not mistake a lettered C., D. or I. for a Roman numeral', () => {
    const sections = sheetSections([
      outline('I.', 0, 'one'),
      ...['A.', 'B.'].map((marker) => outline(marker, 1)),
      outline('C.', 0),
      outline('D.', 0),
      ...['E.', 'F.', 'G.', 'H.'].map((marker) => outline(marker, 1)),
      outline('I.', 0, 'the letter'),
      outline('II.', 0, 'two'),
    ])
    expect(sections.map((section) => section.title)).toEqual(['one', 'two'])
    expect(sections[0].blocks.find((block) => block.marker === 'C.')?.depth).toBe(1)
  })

  it('starts a tab at a heading, but not at a stray list number', () => {
    const heading = (text: string): ReferenceBlock => ({ id: text, kind: 'heading', text })
    const sections = sheetSections([
      outline('I.', 0, 'one'),
      heading('A.'),
      heading('Members:'),
    ])
    expect(sections.map((section) => section.title)).toEqual(['one', 'Members:'])
  })

  it('starts again at a fresh I.', () => {
    const sections = sheetSections([
      outline('I.', 0, 'one'),
      outline('II.', 0, 'two'),
      outline('I.', 0, 'another list'),
    ])
    expect(sections).toHaveLength(3)
  })

  it('ends a lead at a sentence, not at an abbreviation', () => {
    expect(firstSentences('Ask Dr. Lee first. Then ask us.', 20)).toBe('Ask Dr. Lee first.')
    expect(firstSentences('One. Two. Three is a longer one.', 9)).toBe('One. Two.')
    expect(firstSentences('no sentence end', 3)).toBe('no sentence end')
  })
})
