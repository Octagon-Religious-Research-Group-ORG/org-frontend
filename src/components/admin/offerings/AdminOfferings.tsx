import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { fetchCatalog } from '#/lib/catalog-api'
import type { AdminOffering } from '#/lib/catalog-api'
import {
  LoadState,
  noteStyle,
  useAdminLoad,
} from '#/components/admin/dashboard/admin-shared'
import { primaryStyle } from '#/components/members/editor-styles'
import { CategoryEditor } from './CategoryEditor'
import { OfferingEditor } from './OfferingEditor'
import { OfferingList } from './OfferingList'

/**
 * The offerings catalogue for admins. The first read is the gate, as on the
 * dashboard: a 403 shows one line, and the server refuses every change anyway.
 */
export function AdminOfferings() {
  const catalog = useAdminLoad(fetchCatalog, 'offerings-catalog')
  const [editing, setEditing] = useState<AdminOffering | 'new'>()
  const [message, setMessage] = useState('')
  const top = useRef<HTMLHeadingElement>(null)
  const news = useRef<HTMLParagraphElement>(null)

  // The button pressed is often gone once a change is made (Pause, Save), so
  // the news of it takes the focus rather than leaving it nowhere.
  useEffect(() => {
    if (message) news.current?.focus()
  }, [message])

  function changed(text = '') {
    setMessage(text)
    catalog.reload()
  }

  return (
    <div className="text-[#ece2c4]">
      <h1
        ref={top}
        tabIndex={-1}
        className="text-[clamp(28px,6vw,52px)] font-thin uppercase tracking-[0.06em] text-[#f6efd9]"
      >
        Offerings
      </h1>
      <LoadState
        denied={catalog.denied}
        error={catalog.error}
        loading={!catalog.data}
        onRetry={catalog.reload}
      >
        {catalog.data && editing && (
          <div className="mt-8">
            <OfferingEditor
              offering={editing === 'new' ? undefined : editing}
              categories={catalog.data.categories}
              onSaved={(name) => {
                setEditing(undefined)
                changed(`${name} is saved.`)
              }}
              onClose={() => {
                setEditing(undefined)
                changed()
                top.current?.focus()
              }}
            />
          </div>
        )}
        {catalog.data && !editing && (
          <>
            <p className={noteStyle}>
              What members can request on{' '}
              <Link to="/offerings" className="text-[#9dcf83]">
                the offerings page
              </Link>
              . Paused offerings are not shown there. Requests already made keep
              the wording they were made with.
            </p>
            {message && (
              <p
                ref={news}
                tabIndex={-1}
                role="status"
                className="mt-4 text-sm text-[#9dcf83]"
              >
                {message}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                setMessage('')
                setEditing('new')
              }}
              className={primaryStyle}
            >
              Add an offering
            </button>
            <OfferingList
              catalog={catalog.data}
              onEdit={(offering) => {
                setMessage('')
                setEditing(offering)
              }}
              onChanged={changed}
            />
            <div className="mt-12">
              <CategoryEditor
                categories={catalog.data.categories}
                onChanged={changed}
              />
            </div>
          </>
        )}
      </LoadState>
    </div>
  )
}
