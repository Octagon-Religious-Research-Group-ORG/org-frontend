import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { SiteNav } from '#/components/SiteNav'
import { BlotterGround } from '#/components/blotter/BlotterGround'
import {
  PlainTab,
  ReadAllButton,
  SheetTab,
} from '#/components/blotter/SheetTab'
import { sheetSections } from '#/components/blotter/sheet-sections'
import type { SheetSection } from '#/components/blotter/sheet-sections'
import { useSheet } from '#/components/blotter/useSheet'
import type { ReferenceBlock, ReferencePageContent } from '#/lib/content-types'
import { withHighlight } from '#/lib/search'

/** Which of the eight colours is at the top of each page's light (see BlotterGround). */
const TURNS: Record<string, number> = {
  community: 1,
  membership: 1,
  beliefs: 2,
  infrastructure: 3,
  research: 4,
  legal: 5,
  future: 6,
  donations: 7,
}

export function renderLinkedText(
  text: string,
  highlightTerm?: string,
): ReactNode {
  // Support markdown-style links [display text](https://url) for bold/underlined phrases from source docs
  const mdLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = mdLinkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        ...splitBareUrls(text.slice(lastIndex, match.index), highlightTerm),
      )
    }
    const display = match[1]
    const href = match[2]
    nodes.push(
      <a
        key={`md-${match.index}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {withHighlight(display, highlightTerm)}
      </a>,
    )
    lastIndex = mdLinkRegex.lastIndex
  }
  if (lastIndex < text.length) {
    nodes.push(...splitBareUrls(text.slice(lastIndex), highlightTerm))
  }
  return nodes.length > 0 ? nodes : withHighlight(text, highlightTerm)
}

function splitBareUrls(text: string, highlightTerm?: string): ReactNode[] {
  const urlRegex = /((?:https?:\/\/|www\.)[^\s)]+)/g
  const parts = text.split(urlRegex)
  return parts
    .map((part, index) => {
      if (!part) return null
      if (/^(?:https?:\/\/|www\.)/.test(part)) {
        const href = part.startsWith('www.') ? `https://${part}` : part
        return (
          <a
            key={`url-${index}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {part}
          </a>
        )
      }
      return withHighlight(part, highlightTerm)
    })
    .filter(Boolean) as ReactNode[]
}

function ReferenceLine({
  block,
  searchTerm,
}: {
  block: ReferenceBlock
  searchTerm?: string
}) {
  const lowerLine = block.text.toLowerCase()
  const hasMatch = !!searchTerm && lowerLine.includes(searchTerm.toLowerCase())
  const matchClass = hasMatch ? 'search-match' : ''
  const matchData = hasMatch ? { 'data-search-match': 'true' } : {}

  if (block.kind === 'lead') {
    return (
      <p
        className={`m-0 text-[18px] leading-8 text-[var(--ink)] ${matchClass}`}
        {...matchData}
      >
        {renderLinkedText(block.text, searchTerm)}
      </p>
    )
  }

  if (block.kind === 'outline') {
    const depth = block.depth ?? 0
    const major = depth === 0
    return (
      <div
        className={`grid items-baseline gap-3 py-2 ${matchClass}`}
        style={{
          gridTemplateColumns: `${major ? '2.4rem' : '1.9rem'} minmax(0,1fr)`,
          paddingLeft: `${Math.max(0, depth - 1) * 18}px`,
        }}
        {...matchData}
      >
        <span
          className={`text-right tabular-nums text-[var(--ink-violet)] ${
            major ? 'text-[16px]' : 'text-[13px]'
          }`}
        >
          {block.marker}
        </span>
        <p
          className={`m-0 min-w-0 break-words ${
            major
              ? 'text-[18px] leading-8 text-[var(--ink)]'
              : 'text-[15px] leading-7 text-[var(--ink-soft)]'
          }`}
        >
          {renderLinkedText(block.text, searchTerm)}
        </p>
      </div>
    )
  }

  return (
    <p
      className={`m-0 break-words ${
        block.kind === 'heading'
          ? 'text-[17px] leading-7 text-[var(--ink)]'
          : 'text-[15px] leading-7 text-[var(--ink-soft)]'
      } ${matchClass}`}
      {...matchData}
    >
      {renderLinkedText(block.text, searchTerm)}
    </p>
  )
}

function matches(section: SheetSection, searchTerm?: string) {
  const term = searchTerm?.toLowerCase()
  return (
    !!term &&
    section.blocks.some((block) => block.text.toLowerCase().includes(term))
  )
}

export function ReferencePage({
  page,
  notice,
  wrapContent = (body) => body,
  after,
}: {
  page: ReferencePageContent
  /** Optional: something said once at the top of the page, above its title (the Community page's calendar door). */
  notice?: ReactNode
  /**
   * Optional: what stands in the body's place, given the body: the Community page's tabs, or a gate such as the
   * Members Community entry. The title and subtitle always show.
   */
  wrapContent?: (body: ReactNode) => ReactNode
  /** Optional: shown after the body, e.g. the reactions to the page. */
  after?: ReactNode
}) {
  const location = useLocation()
  const navigate = useNavigate()

  const searchParams = new URLSearchParams(location.searchStr || '')
  const searchTerm = searchParams.get('q') || undefined

  const sections = useMemo(() => sheetSections(page.blocks), [page.blocks])
  const sheet = useSheet(
    sections.filter((section) => !section.whole).map((section) => section.id),
  )

  // Arriving from search: show the first line that matches, opening its tab when it is inside one
  useEffect(() => {
    if (!searchTerm) return
    const timer = setTimeout(() => {
      const first = sections.find((section) => matches(section, searchTerm))
      if (!first || window.location.hash) return
      if (first.whole) {
        document
          .getElementById(first.id)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else {
        sheet.open(first.id)
      }
    }, 110)
    return () => clearTimeout(timer)
    // Once for each search on each page, not each time a tab opens or closes.
  }, [searchTerm, page.id])

  const clearSearch = () => {
    navigate({ to: location.pathname, search: {} })
  }

  return (
    <div className="sheet-page org-scheme min-h-screen overflow-x-hidden">
      <BlotterGround turn={TURNS[page.id]} />
      <SiteNav />

      <main className="relative z-[1] mx-auto max-w-[1120px] px-[clamp(16px,4vw,40px)] pb-28 pt-[clamp(108px,20vh,210px)] md:pt-[clamp(180px,20vh,210px)]">
        {notice}
        <h1 className="m-0 max-w-[820px] break-words text-[clamp(28px,7vw,96px)] font-extralight uppercase leading-[0.98] tracking-[0.04em] text-[var(--ink)] sm:tracking-[0.08em]">
          {page.title}
        </h1>
        <p className="mt-6 max-w-[680px] text-[clamp(16px,2vw,20px)] leading-8 text-[var(--ink-soft)]">
          {page.subtitle}
        </p>

        {/* Search context pill (when arrived via the Perforated Index) */}
        {searchTerm && (
          <div className="mt-3 flex items-center gap-3 text-[12px] uppercase tracking-[0.2em] text-[var(--ink)]">
            SEARCHING “{searchTerm}”
            <button
              type="button"
              onClick={clearSearch}
              className="border border-[var(--rule-strong)] px-3 py-1 text-[var(--ink)] hover:border-[var(--ink-violet)]"
            >
              CLEAR
            </button>
          </div>
        )}

        {wrapContent(
          <>
            {sheet.ids.length > 0 ? (
              <div className="mt-8">
                <ReadAllButton control={sheet} />
              </div>
            ) : null}

            <article
              className="sheet mt-6"
              data-read-all={sheet.readAll ? '' : undefined}
            >
              {sections.map((section, index) => {
                const wide = index === 0 && section.blocks[0].kind === 'lead'
                const full = section.blocks.map((block) => (
                  <ReferenceLine
                    key={block.id}
                    block={block}
                    searchTerm={searchTerm}
                  />
                ))
                return section.whole ? (
                  <PlainTab
                    key={section.id}
                    id={section.id}
                    marker={section.marker}
                    wide={wide}
                    short={
                      section.blocks.length === 1 && section.title.length <= 60
                    }
                  >
                    <div className="tab-text">
                      {section.blocks.map((block, line) => (
                        <ReferenceLine
                          key={block.id}
                          // The number is already in the octagon.
                          block={
                            line === 0 && block.kind === 'outline'
                              ? { ...block, kind: 'heading' }
                              : block
                          }
                          searchTerm={searchTerm}
                        />
                      ))}
                    </div>
                  </PlainTab>
                ) : (
                  <SheetTab
                    key={section.id}
                    id={section.id}
                    marker={section.marker}
                    title={section.title}
                    lead={section.lead}
                    pageTitle={page.title}
                    numbered
                    more={
                      section.blocks.length > 1
                        ? `Read all ${section.blocks.length} lines`
                        : 'Read it in full'
                    }
                    matched={matches(section, searchTerm)}
                    wide={wide}
                    control={sheet}
                  >
                    {full}
                  </SheetTab>
                )
              })}
            </article>
          </>,
        )}
        {after}
      </main>
    </div>
  )
}
