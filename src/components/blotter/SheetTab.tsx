import { useEffect, useId, useRef } from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { SheetControl } from './useSheet'

function OctagonMark({ children }: { children?: ReactNode }) {
  return (
    <span className="tab-mark" aria-hidden>
      <span>{children}</span>
    </span>
  )
}

/**
 * One tab of the sheet. The page shows its heading and first words; the full text opens in a native dialog
 * and always sits in the page itself, so search engines, paper and browsers without a script have all of it.
 *
 * Which tab is open is the page address's #hash and nothing else: every tab has a link, the browser's Back
 * button closes it, and `control` carries out both. Without a `control` the tab stays closed.
 */
export function SheetTab({
  id,
  marker,
  title,
  lead,
  pageTitle,
  numbered = false,
  more,
  matched = false,
  wide = false,
  control,
  children,
}: {
  id: string
  marker?: string
  title: string
  lead?: ReactNode
  /** Said beside the number at the top of the open tab. */
  pageTitle?: string
  /** The full text opens with the section's number itself, so the bar above it does not repeat it. */
  numbered?: boolean
  /** What the tab says it holds, such as "Read all 12 lines". */
  more: string
  /** The words searched for are inside. */
  matched?: boolean
  wide?: boolean
  control?: SheetControl
  /** The section in full. */
  children: ReactNode
}) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const linkRef = useRef<HTMLAnchorElement>(null)
  const isOpen = control?.openId === id
  const readAll = control?.readAll ?? false

  // Closed, the text waits where the browser's own "find in page" can still reach it.
  useEffect(() => {
    const dialog = dialogRef.current
    const body = bodyRef.current
    if (!dialog || !body) return

    if (isOpen) {
      dialog.removeAttribute('aria-hidden')
      body.removeAttribute('hidden')
      if (!dialog.open) dialog.showModal()
      body.scrollTop = 0
      body.querySelector('[data-search-match]')?.scrollIntoView({ block: 'center' })
      return
    }

    if (dialog.open) {
      dialog.close()
      linkRef.current?.focus()
    }
    dialog.classList.add('is-findable')
    if (readAll) {
      dialog.removeAttribute('aria-hidden')
      body.removeAttribute('hidden')
    } else {
      dialog.setAttribute('aria-hidden', 'true')
      body.setAttribute('hidden', 'until-found')
    }
  }, [isOpen, readAll])

  // "Find in page" landed in this tab's text: open it there.
  useEffect(() => {
    const body = bodyRef.current
    if (!body || !control) return
    const onMatch = () => control.open(id)
    body.addEventListener('beforematch', onMatch)
    return () => body.removeEventListener('beforematch', onMatch)
  }, [control, id])

  const follow = (event: MouseEvent, target: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!control) return
    event.preventDefault()
    control.open(target)
  }

  const index = control?.ids.indexOf(id) ?? -1
  const previous = index > 0 ? control?.ids[index - 1] : undefined
  const next = index >= 0 ? control?.ids[index + 1] : undefined

  return (
    <section
      id={id}
      data-article
      className={`tab tab-has-sheet tab-peels ${wide ? 'tab-wide' : ''} ${matched ? 'tab-matched' : ''}`}
    >
      <div className="tab-face">
        <OctagonMark>{marker}</OctagonMark>
        <h2 className={`tab-title ${title.length > 110 ? 'tab-title-long' : ''}`}>
          <a
            ref={linkRef}
            href={`#${id}`}
            id={titleId}
            aria-haspopup="dialog"
            className="tab-open"
            onClick={(event) => follow(event, id)}
          >
            {title}
          </a>
        </h2>
        {lead ? <div className="tab-lead">{lead}</div> : null}
        <p className="tab-more" aria-hidden>
          {more}
        </p>
      </div>

      <dialog
        ref={dialogRef}
        className="tab-sheet"
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault()
          control?.close()
        }}
        onClose={(event) => {
          // The browser sends this a moment after closing. A tab opened again by then is open, and stays so.
          if (isOpen && !event.currentTarget.open) control.close()
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) control?.close()
        }}
        onKeyDown={(event) => {
          // Search opens under a modal dialog, so its shortcut closes the tab first.
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')
            control?.close()
        }}
      >
        <div className="tab-sheet-bar">
          <p className="tab-sheet-where">
            <OctagonMark>{numbered ? null : marker}</OctagonMark>
            {pageTitle}
          </p>
          <button
            type="button"
            className="sheet-button"
            onClick={() => control?.close()}
          >
            <X size={18} aria-hidden /> Close
          </button>
        </div>
        <div ref={bodyRef} className="tab-sheet-body tab-text" tabIndex={0}>
          {children}
        </div>
        <div className="tab-sheet-foot">
          <button
            type="button"
            className="sheet-button"
            disabled={!previous}
            onClick={() => previous && control?.open(previous)}
          >
            <ChevronLeft size={16} aria-hidden /> Previous
          </button>
          <button
            type="button"
            className="sheet-button"
            disabled={!next}
            onClick={() => next && control?.open(next)}
          >
            Next <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </dialog>
    </section>
  )
}

/** A section short enough to be read whole on its own tab. */
export function PlainTab({
  id,
  marker,
  wide = false,
  short = false,
  children,
}: {
  id: string
  marker?: string
  wide?: boolean
  /** A few words only: they sit beside the octagon instead of under it. */
  short?: boolean
  children: ReactNode
}) {
  return (
    <section id={id} data-article className={`tab ${wide ? 'tab-wide' : ''}`}>
      <div className={`tab-face ${short ? 'tab-face-short' : ''}`}>
        <OctagonMark>{marker}</OctagonMark>
        {children}
      </div>
    </section>
  )
}

/** Puts every section's full text on the page at once, as it used to read, and back again. */
export function ReadAllButton({ control }: { control: SheetControl }) {
  return (
    <button
      type="button"
      className="sheet-button sheet-read-all"
      aria-pressed={control.readAll}
      onClick={control.toggleReadAll}
    >
      Show all the text on this page
    </button>
  )
}
