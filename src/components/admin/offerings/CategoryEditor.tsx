import { useState } from 'react'
import type { OfferingCategory } from '#/lib/api'
import { moved } from '#/lib/catalog'
import { addCategory, orderCategories, renameCategory } from '#/lib/catalog-api'
import {
  actionName,
  cardStyle,
  noteStyle,
  useAdminAction,
} from '#/components/admin/dashboard/admin-shared'
import {
  buttonStyle,
  fieldStyle,
  labelStyle,
  primaryStyle,
} from '#/components/members/editor-styles'

/** The tabs of the offerings page: add, rename, and put in order. */
export function CategoryEditor({
  categories,
  onChanged,
}: {
  categories: Array<OfferingCategory>
  onChanged: (message?: string) => void
}) {
  const action = useAdminAction()
  const [added, setAdded] = useState('')
  const [names, setNames] = useState<Record<string, string>>({})

  const move = (at: number, by: -1 | 1) =>
    void action.run(
      (token) =>
        orderCategories(
          token,
          moved(categories, at, by).map(({ slug }) => slug),
        ),
      () => onChanged('The order of the tabs is saved.'),
      onChanged,
    )

  return (
    <section aria-labelledby="categories-heading" className={cardStyle}>
      <h2 id="categories-heading" className="text-lg text-[#f6efd9]">
        Categories, the tabs of the page
      </h2>
      <p className={noteStyle}>
        A tab is on the page while something in it is on offer. Renaming one
        moves nothing.
      </p>
      {action.error && (
        <p role="alert" className="mt-3 text-sm text-[#f1a07a]">
          {action.error}
        </p>
      )}
      <ul className="mt-2">
        {categories.map(({ slug, name }, at) => {
          const typed = names[slug] ?? name
          return (
            <li key={slug} className="mt-4">
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  void action.run(
                    (token) => renameCategory(token, slug, typed.trim()),
                    () => onChanged(`${name} is now ${typed.trim()}.`),
                    onChanged,
                  )
                }}
              >
                <label className="min-w-0 flex-1 basis-56">
                  <span className={labelStyle}>Tab {at + 1}</span>
                  <input
                    value={typed}
                    maxLength={60}
                    onChange={(event) =>
                      setNames({ ...names, [slug]: event.target.value })
                    }
                    className={fieldStyle}
                  />
                </label>
                <button
                  type="submit"
                  disabled={
                    action.busy || !typed.trim() || typed.trim() === name
                  }
                  aria-label={actionName('Rename', name)}
                  className={buttonStyle}
                >
                  Rename
                </button>
                <button
                  type="button"
                  disabled={at === 0 || action.busy}
                  aria-label={actionName('Move up', name)}
                  onClick={() => move(at, -1)}
                  className={buttonStyle}
                >
                  <span aria-hidden>↑</span>
                </button>
                <button
                  type="button"
                  disabled={at === categories.length - 1 || action.busy}
                  aria-label={actionName('Move down', name)}
                  onClick={() => move(at, 1)}
                  className={buttonStyle}
                >
                  <span aria-hidden>↓</span>
                </button>
              </form>
            </li>
          )
        })}
      </ul>
      <form
        className="mt-6 flex flex-wrap items-end gap-2 border-t border-dashed border-[#ece2c4]/20 pt-5"
        onSubmit={(event) => {
          event.preventDefault()
          void action.run(
            (token) => addCategory(token, added.trim()),
            () => {
              setAdded('')
              onChanged(`${added.trim()} is added.`)
            },
            onChanged,
          )
        }}
      >
        <label className="min-w-0 flex-1 basis-56">
          <span className={labelStyle}>A new category</span>
          <input
            value={added}
            maxLength={60}
            onChange={(event) => setAdded(event.target.value)}
            className={fieldStyle}
          />
        </label>
        <button
          type="submit"
          disabled={action.busy || !added.trim()}
          className={primaryStyle}
        >
          Add it
        </button>
      </form>
    </section>
  )
}
