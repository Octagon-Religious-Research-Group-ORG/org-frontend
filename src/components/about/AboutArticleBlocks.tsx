import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { PlainTab, SheetTab } from '#/components/blotter/SheetTab'
import type { SheetControl } from '#/components/blotter/useSheet'
import type {
  AboutArticle,
  AboutOutlineNode,
  AboutPageContent,
} from '#/lib/content-types'
import { SECTIONS } from '#/lib/sections'
import { withHighlight } from '#/lib/search'

const HREF_BY_NAME: Record<string, string> = Object.fromEntries(
  SECTIONS.map((section) => [section.id, section.href]),
)

const INLINE_PATTERN =
  '(The Universal Creator|Universal Creator)|((?:See|see|Go to)\\s+(?:the\\s+)?(Legal|Infrastructure|Research|Beliefs|Community|Medical)(?:\\s+section)?)'

const OUTLINE_TIERS = [
  'text-[16px] leading-[1.72] text-[var(--ink)]',
  'text-[15px] leading-[1.68] text-[var(--ink-soft)]',
  'text-[14.5px] leading-[1.66] text-[var(--ink-soft)]',
  'text-[14px] leading-[1.64] text-[var(--ink-soft)]',
] as const

function renderInline(text: string, keyBase: string, searchTerm?: string) {
  const output: Array<ReactNode> = []
  const plain = (part: string) =>
    output.push(
      <Fragment key={`${keyBase}-t${output.length}`}>
        {withHighlight(part, searchTerm)}
      </Fragment>,
    )
  const pattern = new RegExp(INLINE_PATTERN, 'g')
  let last = 0
  let index = 0
  let match: RegExpExecArray | null

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) plain(text.slice(last, match.index))
    if (match[1]) {
      output.push(
        <span
          key={`${keyBase}-c${index}`}
          className="font-medium uppercase tracking-[0.08em] text-[var(--ink-violet)]"
        >
          {match[1]}
        </span>,
      )
    } else {
      const phrase = match[2]
      const name = match[3]
      const nameIndex = phrase.indexOf(name)
      const prefix = phrase.slice(0, nameIndex)
      const suffix = phrase.slice(nameIndex + name.length)
      const href = HREF_BY_NAME[name.toLowerCase()]
      plain(prefix)
      output.push(
        href ? (
          <a
            key={`${keyBase}-r${index}`}
            href={href}
            className="font-medium"
          >
            {name}
          </a>
        ) : (
          <span
            key={`${keyBase}-r${index}`}
            className="font-medium text-[var(--ink)]"
          >
            {name}
          </span>
        ),
      )
      plain(suffix)
    }
    last = match.index + match[0].length
    index++
  }
  if (last < text.length) plain(text.slice(last))
  return output
}

function OutlineList({
  nodes,
  depth,
  idBase,
  searchTerm,
}: {
  nodes: ReadonlyArray<AboutOutlineNode>
  depth: number
  idBase: string
  searchTerm?: string
}) {
  const tier = OUTLINE_TIERS[Math.min(depth, OUTLINE_TIERS.length - 1)]
  return (
    <ul
      className={
        depth === 0
          ? 'mt-6 flex list-none flex-col gap-4 p-0'
          : 'mt-3 flex list-none flex-col gap-3 border-l border-[var(--rule)] py-0.5 pl-[clamp(12px,1.8vw,22px)]'
      }
    >
      {nodes.map((node, index) => {
        const key = `${idBase}-${index}`
        return (
          <li key={key} className="flex items-baseline gap-2.5">
            <span
              className="min-w-[2em] flex-none whitespace-nowrap text-right text-[0.86em] font-medium tabular-nums tracking-wide text-[var(--ink-violet)]"
            >
              {node.marker}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={`m-0 ${tier}`}
                {...(contains(node.text, searchTerm)
                  ? { 'data-search-match': 'true' }
                  : {})}
              >
                {renderInline(node.text, key, searchTerm)}
              </p>
              {node.children.length > 0 ? (
                <OutlineList
                  nodes={node.children}
                  depth={depth + 1}
                  idBase={key}
                  searchTerm={searchTerm}
                />
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function contains(text: string, searchTerm?: string) {
  return !!searchTerm && text.toLowerCase().includes(searchTerm.toLowerCase())
}

function nodeTexts(nodes: ReadonlyArray<AboutOutlineNode>): string[] {
  return nodes.flatMap((node) => [node.text, ...nodeTexts(node.children)])
}

/** Whether the words searched for are anywhere in this article. */
export function articleMatches(article: AboutArticle, searchTerm?: string) {
  return [article.eyebrow, article.lead, ...nodeTexts(article.body)].some(
    (text) => contains(text, searchTerm),
  )
}

export function AboutArticleBlock({
  article,
  sheet,
  searchTerm,
}: {
  article: AboutArticle
  sheet?: SheetControl
  searchTerm?: string
}) {
  const lines = nodeTexts(article.body).length
  const lead = (
    <p
      className="m-0 text-[17px] leading-[1.7] text-[var(--ink)]"
      {...(contains(article.lead, searchTerm)
        ? { 'data-search-match': 'true' }
        : {})}
    >
      {renderInline(article.lead, article.id, searchTerm)}
    </p>
  )

  if (lines === 0) {
    return (
      <PlainTab id={article.id}>
        <h2 className="tab-title">{article.eyebrow}</h2>
        <div className="tab-text">{lead}</div>
      </PlainTab>
    )
  }

  return (
    <SheetTab
      id={article.id}
      marker={article.roman}
      title={article.eyebrow}
      lead={renderInline(article.lead, `${article.id}-lead`)}
      pageTitle="About Us"
      more={`Read all ${lines + 1} lines`}
      matched={articleMatches(article, searchTerm)}
      control={sheet}
    >
      <h2 className="tab-sheet-title">{article.eyebrow}</h2>
      {lead}
      <OutlineList
        nodes={article.body}
        depth={0}
        idBase={article.id}
        searchTerm={searchTerm}
      />
    </SheetTab>
  )
}

export function AboutContactBlock({
  contact,
}: {
  contact: AboutPageContent['contact']
}) {
  return (
    <PlainTab id="contact" marker={contact.roman} wide>
      <h2 className="tab-title">{contact.eyebrow}</h2>
      <p className="tab-lead">{contact.intro}</p>
      <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
        {contact.channels.map((channel) => {
          const content = (
            <>
              <div className="text-[14px] text-[var(--ink-mute)]">
                {channel.label}
              </div>
              <div className="mt-1 text-[18px] text-[var(--ink)]">
                {channel.handle}
              </div>
            </>
          )
          const className =
            'block border border-[var(--rule-strong)] bg-[var(--paper)] p-4 no-underline hover:border-[var(--ink-violet)]'
          return channel.href ? (
            <a
              key={channel.id}
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className={className}
            >
              {content}
            </a>
          ) : (
            <div key={channel.id} className={className}>
              {content}
            </div>
          )
        })}
      </div>
    </PlainTab>
  )
}
