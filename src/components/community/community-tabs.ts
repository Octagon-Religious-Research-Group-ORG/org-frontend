import type {
  EventKind,
  EventsPageContent,
  ReferenceBlock,
} from '#/lib/content-types'
import { eventsTexts } from '#/lib/search'

export const EVENTS_TAB = 'events'

/** What the address says: which tab, which kind of gathering, and the word searched for. */
export interface CommunitySelection {
  tab?: string
  kind?: string
  q?: string
}

export interface ReadingTab {
  id: string
  label: string
  blocks: ReferenceBlock[]
}

interface ReadingTabRule {
  id: string
  label: string
  /** True for the row this tab opens with. `previous` is the row before it. */
  startsAt: (block: ReferenceBlock, previous?: ReferenceBlock) => boolean
}

/**
 * The Community page's own sections, in its own order. Each tab opens at the row where that section opens in ORG's
 * text, so rows an administrator edits, adds or moves stay with their section, and no row is ever left out.
 */
const READING_TABS: ReadonlyArray<ReadingTabRule> = [
  {
    id: 'gatherings',
    label: 'Meetings and gatherings',
    startsAt: () => true,
  },
  {
    id: 'joining',
    label: 'How to join',
    startsAt: (block) => /How To Join\?/i.test(block.text),
  },
  {
    id: 'voting',
    label: 'Voting',
    startsAt: (block) => /^Member-only Voting/i.test(block.text),
  },
  {
    id: 'organizations',
    label: 'Churches and organizations',
    startsAt: (block) => /^Churches\s*\/\s*Spiritual/i.test(block.text),
  },
  {
    id: 'resources',
    label: 'Resources for members',
    startsAt: (block, previous) =>
      /^Other Resources For Members/i.test(block.text) ||
      /Other Resources For Members:?\s*$/i.test(previous?.text ?? ''),
  },
]

export function readingTabs(blocks: ReferenceBlock[]): ReadingTab[] {
  const tabs: ReadingTab[] = []
  let next = 0
  blocks.forEach((block, index) => {
    const previous = index > 0 ? blocks[index - 1] : undefined
    const found = READING_TABS.findIndex(
      (rule, ruleIndex) => ruleIndex >= next && rule.startsAt(block, previous),
    )
    if (found >= 0) {
      const { id, label } = READING_TABS[found]
      tabs.push({ id, label, blocks: [] })
      next = found + 1
    }
    tabs[tabs.length - 1].blocks.push(block)
  })
  return tabs
}

/** A whole paragraph filed as a heading would be set in spaced capitals: show it as the paragraph it is. */
function readable(block: ReferenceBlock): ReferenceBlock {
  return block.kind === 'heading' && block.text.length > 160
    ? { ...block, kind: 'paragraph' }
    : block
}

/** The rows of the tab being read; none while Events and ceremonies is open. */
export function readingBlocks(
  blocks: ReferenceBlock[],
  events: EventsPageContent,
  selection: CommunitySelection,
): ReferenceBlock[] {
  const tabs = readingTabs(blocks)
  const active = activeTab(tabs, events, selection)
  return (tabs.find((tab) => tab.id === active)?.blocks ?? []).map(readable)
}

export function visibleKinds(events: EventsPageContent): EventKind[] {
  return events.kinds
    .filter((kind) => !kind.hidden)
    .map((kind) => ({
      ...kind,
      entries: kind.entries.filter((entry) => !entry.hidden),
    }))
}

export function countMatches(texts: string[], term?: string): number {
  const wanted = term?.trim().toLowerCase()
  if (!wanted) return 0
  return texts.filter((text) => text.toLowerCase().includes(wanted)).length
}

/** The tab to show: the one asked for; else the first that holds the searched word; else Events and ceremonies. */
export function activeTab(
  tabs: ReadingTab[],
  events: EventsPageContent,
  selection: CommunitySelection,
): string {
  if (
    selection.tab === EVENTS_TAB ||
    tabs.some((tab) => tab.id === selection.tab)
  ) {
    return selection.tab as string
  }
  if (countMatches(eventsTexts(events), selection.q)) return EVENTS_TAB
  const holding = tabs.find((tab) =>
    countMatches(
      tab.blocks.map((block) => block.text),
      selection.q,
    ),
  )
  return holding?.id ?? EVENTS_TAB
}

export function activeKind(
  kinds: EventKind[],
  selection: CommunitySelection,
): EventKind | undefined {
  return (
    kinds.find((kind) => kind.id === selection.kind) ??
    kinds.find((kind) => countMatches(kindTexts(kind), selection.q)) ??
    kinds.at(0)
  )
}

export function kindTexts(kind: EventKind): string[] {
  return [
    kind.label,
    ...kind.entries.flatMap((entry) => [
      entry.title,
      entry.what,
      entry.who,
      entry.ask,
    ]),
  ]
}

/** The address's parts as text; the router reads a bare number or true in an address as such. */
export function readSelection(search: object): CommunitySelection {
  const values = search as Record<string, unknown>
  const read = (name: string) => {
    const value = values[name]
    return value === undefined || value === null || value === ''
      ? undefined
      : String(value)
  }
  return { tab: read('tab'), kind: read('kind'), q: read('q') }
}

export function selectionSearch(
  selection: CommunitySelection,
): CommunitySelection {
  return Object.fromEntries(
    Object.entries(selection).filter(([, value]) => value),
  )
}

export function selectionHref(selection: CommunitySelection): string {
  const query = new URLSearchParams(
    selectionSearch(selection) as Record<string, string>,
  ).toString()
  return query ? `/community?${query}` : '/community'
}
