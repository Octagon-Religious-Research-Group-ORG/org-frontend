import type { ReferenceBlock } from '#/lib/content-types'

/** One tab of the sheet: a run of a page's blocks, in the page's own order. */
export interface SheetSection {
  id: string
  marker?: string
  blocks: ReferenceBlock[]
  /** The section's own first words, for its heading. Never reworded. */
  title: string
  /** The sentences that follow the title, for the short view. Empty when there are none. */
  lead: string
  /** True when the section is short enough to stand on its tab in full. */
  whole: boolean
}

const WHOLE_LIMIT = 320
const TITLE_LIMIT = 110
const LEAD_LIMIT = 210

/** A link written as [words](address) reads as its words. */
export function plainText(text: string) {
  return text.replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, '$1').trim()
}

const ABBREVIATION = /(?:^|[\s(])(?:[A-Za-z]|Dr|Mr|Mrs|Ms|St|vs|etc|al|No|e\.g|i\.e|U\.S)\.$/

/** The text's own first sentence or sentences, up to about `limit` characters and never less than one. */
export function firstSentences(text: string, limit: number) {
  const end = /[.!?]["”’)]?(?=\s+["“(]?[A-Z0-9])/g
  let kept = ''
  let match: RegExpExecArray | null
  while ((match = end.exec(text)) !== null) {
    const upTo = text.slice(0, match.index + match[0].length)
    if (ABBREVIATION.test(upTo)) continue
    if (kept && upTo.length > limit) return kept
    kept = upTo
    if (kept.length > limit) return kept
  }
  return !kept || text.length <= limit ? text : kept
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }

function romanValue(numeral: string) {
  return [...numeral].reduce((total, letter, index) => {
    const value = ROMAN[letter]
    const next = ROMAN[numeral[index + 1]] ?? 0
    return total + (value < next ? -value : value)
  }, 0)
}

/**
 * Whether a depth 0 block really starts a section. A lettered list reaches C., D. and I., which also read as
 * Roman numerals, so a numeral counts only where the numbering is due one: a fresh I., or the next in line.
 */
function startsSection(block: ReferenceBlock, lastRoman: number, lastLetter: string) {
  if (block.kind !== 'outline' || block.depth !== 0 || !block.marker) return false
  const numeral = block.marker.replace(/\.$/, '')
  if (!/^[IVXLCDM]+$/.test(numeral)) return true
  const followsLetter =
    numeral.length === 1 &&
    lastLetter !== '' &&
    numeral.charCodeAt(0) === lastLetter.charCodeAt(0) + 1
  if (followsLetter) return false
  const value = romanValue(numeral)
  return value === 1 || (value > lastRoman && value < 50)
}

function slug(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-')
}

function describe(blocks: ReferenceBlock[]) {
  const texts = blocks.map((block) => plainText(block.text))
  const whole =
    blocks.length <= 2 && texts.join(' ').length <= WHOLE_LIMIT
  if (texts[0].length <= TITLE_LIMIT) {
    const next = texts.slice(1).find((text) => text.length > 3) ?? ''
    return { title: texts[0], lead: firstSentences(next, LEAD_LIMIT), whole }
  }
  const title = firstSentences(texts[0], TITLE_LIMIT)
  const rest = texts[0].slice(title.length).trim()
  return { title, lead: firstSentences(rest, LEAD_LIMIT), whole }
}

/** A heading starts a tab, unless all it holds is a stray list number such as "A.". */
function headsSection(block: ReferenceBlock) {
  return block.kind === 'heading' && !/^\(?\w{1,4}[.)]$/.test(block.text.trim())
}

/** Splits a page into its tabs. Every block lands in exactly one tab, in its own order. */
export function sheetSections(blocks: ReferenceBlock[]): SheetSection[] {
  const groups: ReferenceBlock[][] = []
  let lastRoman = 0
  let lastLetter = ''

  for (const block of blocks) {
    const numbered = startsSection(block, lastRoman, lastLetter)
    const heads = headsSection(block)
    if (numbered || heads || groups.length === 0) {
      groups.push([block])
      lastLetter = ''
      if (numbered) lastRoman = romanValue(block.marker!.replace(/\.$/, ''))
      if (heads) lastRoman = 0
      continue
    }
    const letter = block.marker?.match(/^([A-Z])\.$/)?.[1]
    if (letter) lastLetter = letter
    groups[groups.length - 1].push(
      // A C. or D. that was read as a numeral goes back to its place in the lettered list.
      block.kind === 'outline' && block.depth === 0
        ? { ...block, depth: 1 }
        : block,
    )
  }

  const used = new Set<string>()
  return groups.map((group) => {
    const described = describe(group)
    const base = slug(described.title) || group[0].id
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    return { id, marker: group[0].marker, blocks: group, ...described }
  })
}
