import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation, useNavigate } from '@tanstack/react-router'
import type { AboutPageContent } from '#/lib/content-types'
import { SiteNav } from '#/components/SiteNav'
import { BlotterGround } from '#/components/blotter/BlotterGround'
import { ReadAllButton } from '#/components/blotter/SheetTab'
import { useSheet } from '#/components/blotter/useSheet'
import {
  AboutArticleBlock,
  AboutContactBlock,
  articleMatches,
} from './AboutArticleBlocks'
import { ABOUT_DOCUMENT_STYLES } from './about-document-theme'

/** @param after - shown after the document, e.g. the reactions to it */
export function AboutDocument({
  content,
  after,
}: {
  content: AboutPageContent
  after?: ReactNode
}) {
  const location = useLocation()
  const navigate = useNavigate()

  const searchParams = new URLSearchParams(location.searchStr || '')
  const searchTerm = searchParams.get('q') || undefined
  const tableOfContents = [
    ...content.articles.map((article) => ({
      id: article.id,
      roman: article.roman,
      label: article.eyebrow,
    })),
    {
      id: 'contact',
      roman: content.contact.roman,
      label: content.contact.eyebrow,
    },
  ]

  const sheet = useSheet(
    content.articles
      .filter((article) => article.body.length > 0)
      .map((article) => article.id),
  )

  // Arriving from search: open the first article that holds the words
  useEffect(() => {
    if (!searchTerm) return
    const timer = setTimeout(() => {
      const first = content.articles.find((article) =>
        articleMatches(article, searchTerm),
      )
      if (first && !window.location.hash) sheet.open(first.id)
    }, 110)
    return () => clearTimeout(timer)
    // Once for each search, not each time an article opens or closes.
  }, [searchTerm])

  const [active, setActive] = useState(tableOfContents[0].id)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const documentElement = document.documentElement
    const updateProgress = () => {
      const max = documentElement.scrollHeight - documentElement.clientHeight
      setProgress(
        max > 0 ? Math.min(1, Math.max(0, documentElement.scrollTop / max)) : 0,
      )
    }
    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-28% 0px -64% 0px', threshold: 0 },
    )
    document
      .querySelectorAll('[data-article]')
      .forEach((element) => observer.observe(element))

    return () => {
      window.removeEventListener('scroll', updateProgress)
      observer.disconnect()
    }
  }, [])

  return (
    <div className="sheet-page org-scheme relative min-h-screen w-full overflow-x-hidden">
      <style>{ABOUT_DOCUMENT_STYLES}</style>
      <BlotterGround />

      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-transparent">
        <div
          className="h-full origin-left bg-[var(--ink-violet)]"
          style={{
            transform: `scaleX(${progress})`,
            transition: 'transform 90ms linear',
          }}
        />
      </div>

      <SiteNav />

      <section className="relative z-[3] mx-auto max-w-[1180px] px-[clamp(16px,4vw,40px)] pb-[clamp(36px,6vh,64px)] pt-[clamp(180px,21vh,235px)] text-center">
        <h1
          className="ab-rise m-0 font-extralight uppercase leading-[0.95] tracking-[0.12em] text-[var(--ink)]"
          style={{ fontSize: 'clamp(44px,9vw,120px)', animationDelay: '200ms' }}
        >
          {content.title}
        </h1>

        <div
          className="ab-rise mx-auto mt-8 inline-flex items-center gap-2.5 border border-[var(--rule-strong)] bg-[var(--tab)] px-4 py-2 text-[12px] uppercase tracking-[0.14em] text-[var(--ink-soft)]"
          style={{ animationDelay: '440ms' }}
        >
          <span className="relative flex h-1.5 w-1.5">
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[var(--ink-violet)]" />
          </span>
          {content.statusNote}
        </div>

        {searchTerm ? (
          <div className="ab-rise mt-4 text-[12px] uppercase tracking-[0.2em] text-[var(--ink)]">
            SEARCHING “{searchTerm}” —{' '}
            <button
              onClick={() => navigate({ to: location.pathname, search: {} })}
              className="underline decoration-dotted hover:text-[var(--ink-violet)]"
            >
              CLEAR
            </button>
          </div>
        ) : null}
      </section>

      <div className="relative z-[3] mx-auto grid max-w-[1180px] grid-cols-1 gap-x-12 px-[clamp(16px,4vw,40px)] pb-28 lg:grid-cols-[210px_minmax(0,780px)] lg:justify-center">
        <aside className="mb-10 lg:mb-0">
          <nav className="sticky top-[160px]">
            <div className="mb-4 text-[14px] text-[var(--ink-soft)]">
              Contents
            </div>
            <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
              {tableOfContents.map((item) => {
                const isActive = active === item.id
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={(event) => {
                        setActive(item.id)
                        if (event.metaKey || event.ctrlKey || event.shiftKey) return
                        if (!sheet.ids.includes(item.id)) return
                        event.preventDefault()
                        sheet.open(item.id)
                      }}
                      className={`group flex items-center gap-3 border-l-2 py-1.5 pl-3 text-[13px] no-underline transition-colors ${
                        isActive
                          ? 'border-[var(--ink-violet)] text-[var(--ink)]'
                          : 'border-transparent text-[var(--ink-soft)] hover:border-[var(--rule-strong)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span className="truncate">
                        {item.label}
                      </span>
                    </a>
                  </li>
                )
              })}
            </ol>
          </nav>
        </aside>

        <main className="min-w-0">
          <div className="mb-6">
            <ReadAllButton control={sheet} />
          </div>
          <div
            className="sheet sheet-pair"
            data-read-all={sheet.readAll ? '' : undefined}
          >
            {content.articles.map((article) => (
              <AboutArticleBlock
                key={article.id}
                article={article}
                sheet={sheet}
                searchTerm={searchTerm}
              />
            ))}
            <AboutContactBlock contact={content.contact} />
          </div>
          {after}
        </main>
      </div>
    </div>
  )
}
