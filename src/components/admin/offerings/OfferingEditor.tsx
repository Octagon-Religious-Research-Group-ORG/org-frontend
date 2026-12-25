import type { FormEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { OfferingCategory } from '#/lib/api'
import { moved } from '#/lib/catalog'
import { addOffering, updateOffering } from '#/lib/catalog-api'
import type { AdminOffering, Availability } from '#/lib/catalog-api'
import {
  noteStyle,
  sectionHeading,
  useAdminAction,
} from '#/components/admin/dashboard/admin-shared'
import {
  buttonStyle,
  dangerStyle,
  fieldStyle,
  labelStyle,
  primaryStyle,
} from '#/components/members/editor-styles'
import {
  AVAILABILITY_LABELS,
  draftOf,
  emptyDraft,
  newVariant,
  readDraft,
} from './offering-draft'
import type { OfferingDraft, VariantDraft } from './offering-draft'
import { PictureField } from './PictureField'

/** Adds an offering, or edits the one given. */
export function OfferingEditor({
  offering,
  categories,
  onSaved,
  onClose,
}: {
  offering?: AdminOffering
  categories: Array<OfferingCategory>
  onSaved: (name: string) => void
  onClose: () => void
}) {
  const [first] = useState<OfferingDraft>(() =>
    offering ? draftOf(offering) : emptyDraft(categories[0]?.slug ?? ''),
  )
  const [draft, setDraft] = useState(first)
  const [problems, setProblems] = useState<Array<string>>([])
  const [uploading, setUploading] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const save = useAdminAction()
  const heading = useRef<HTMLHeadingElement>(null)
  const problemList = useRef<HTMLDivElement>(null)

  useEffect(() => heading.current?.focus(), [])
  useEffect(() => {
    if (problems.length) problemList.current?.focus()
  }, [problems])

  const set = (change: Partial<OfferingDraft>) => {
    setLeaving(false)
    setDraft((current) => ({ ...current, ...change }))
  }
  const setVariant = (at: number, change: Partial<VariantDraft>) =>
    set({
      variants: draft.variants.map((variant, index) =>
        index === at ? { ...variant, ...change } : variant,
      ),
    })

  function submit(event: FormEvent) {
    event.preventDefault()
    const read = readDraft(draft)
    if ('problems' in read) {
      setProblems(read.problems)
      return
    }
    setProblems([])
    void save.run(
      (token) =>
        offering
          ? updateOffering(token, offering.slug, offering.revision, read.input)
          : addOffering(token, read.input),
      () => onSaved(read.input.name),
    )
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="offering-heading">
      <h2
        id="offering-heading"
        ref={heading}
        tabIndex={-1}
        className={sectionHeading}
      >
        {offering ? `Edit ${offering.name}` : 'Add an offering'}
      </h2>

      {problems.length > 0 && (
        <div
          ref={problemList}
          tabIndex={-1}
          role="alert"
          className="mt-5 border border-[#f1a07a]/60 p-4 text-sm text-[#f1a07a]"
        >
          <p>Not saved yet. Please put this right:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={labelStyle}>Name</span>
          <input
            value={draft.name}
            maxLength={120}
            onChange={(event) => set({ name: event.target.value })}
            className={fieldStyle}
          />
        </label>
        <label>
          <span className={labelStyle}>Category (the tab it is under)</span>
          <select
            value={draft.category}
            onChange={(event) => set({ category: event.target.value })}
            className={fieldStyle}
          >
            {categories.map((category) => (
              <option key={category.slug} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={labelStyle}>On the page</span>
          <select
            value={draft.availability}
            onChange={(event) =>
              set({ availability: event.target.value as Availability })
            }
            className={fieldStyle}
          >
            {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-2">
          <span className={labelStyle}>Short line, for the card</span>
          <textarea
            value={draft.summary}
            rows={2}
            maxLength={300}
            onChange={(event) => set({ summary: event.target.value })}
            className={fieldStyle}
          />
        </label>
        <label className="sm:col-span-2">
          <span className={labelStyle}>Description</span>
          <textarea
            value={draft.description}
            rows={5}
            maxLength={4000}
            onChange={(event) => set({ description: event.target.value })}
            className={fieldStyle}
          />
        </label>
        <label className="sm:col-span-2">
          <span className={labelStyle}>Specifications, one on each line</span>
          <textarea
            value={draft.specifications}
            rows={4}
            onChange={(event) => set({ specifications: event.target.value })}
            className={fieldStyle}
          />
        </label>
      </div>

      <div className="mt-8 border-t border-dashed border-[#ece2c4]/20 pt-6">
        <PictureField
          imageUrl={draft.imageUrl}
          imageAlt={draft.imageAlt}
          onUploaded={(imageUrl) => set({ imageUrl })}
          onBusy={setUploading}
        />
        <label className="mt-5 block">
          <span className={labelStyle}>
            What the picture shows, for people who cannot see it
          </span>
          <input
            value={draft.imageAlt}
            maxLength={300}
            onChange={(event) => set({ imageAlt: event.target.value })}
            className={fieldStyle}
          />
        </label>
      </div>

      <fieldset className="mt-8 border-t border-dashed border-[#ece2c4]/20 pt-6">
        <legend className="float-left text-lg text-[#f6efd9]">
          Options a member can choose
        </legend>
        <p className={`${noteStyle} clear-both pt-1`}>
          Every offering has at least one. The amount is a suggested donation,
          never a price; leave it empty for “optional donation”.
        </p>
        <ol className="mt-4 space-y-4">
          {draft.variants.map((variant, at) => {
            const which = variant.label || `option ${at + 1}`
            return (
              <li
                key={variant.key}
                className="grid gap-4 border border-[#ece2c4]/18 p-4 sm:grid-cols-[1fr_170px]"
              >
                <label>
                  <span className={labelStyle}>Option {at + 1}: name</span>
                  <input
                    value={variant.label}
                    maxLength={120}
                    onChange={(event) =>
                      setVariant(at, { label: event.target.value })
                    }
                    className={fieldStyle}
                  />
                </label>
                <label>
                  <span className={labelStyle}>Suggested, in $</span>
                  <input
                    value={variant.dollars}
                    inputMode="decimal"
                    onChange={(event) =>
                      setVariant(at, { dollars: event.target.value })
                    }
                    className={fieldStyle}
                  />
                </label>
                <label className="sm:col-span-2">
                  <span className={labelStyle}>
                    Details for ORG, one on each line, as “size: 10 cm”
                  </span>
                  <textarea
                    value={variant.details}
                    rows={2}
                    onChange={(event) =>
                      setVariant(at, { details: event.target.value })
                    }
                    className={fieldStyle}
                  />
                </label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button
                    type="button"
                    disabled={at === 0}
                    aria-label={`Move up ${which}`}
                    onClick={() =>
                      set({ variants: moved(draft.variants, at, -1) })
                    }
                    className={buttonStyle}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={at === draft.variants.length - 1}
                    aria-label={`Move down ${which}`}
                    onClick={() =>
                      set({ variants: moved(draft.variants, at, 1) })
                    }
                    className={buttonStyle}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    disabled={draft.variants.length === 1}
                    aria-label={`Remove ${which}`}
                    onClick={() =>
                      set({
                        variants: draft.variants.filter(
                          (other) => other !== variant,
                        ),
                      })
                    }
                    className={dangerStyle}
                  >
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
        <button
          type="button"
          disabled={draft.variants.length >= 30}
          onClick={() => set({ variants: [...draft.variants, newVariant()] })}
          className={buttonStyle}
        >
          Add an option
        </button>
      </fieldset>

      {save.error && (
        <p role="alert" className="mt-6 text-sm text-[#f1a07a]">
          {save.error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3 border-t border-[#ece2c4]/18 pt-3">
        <button
          type="submit"
          disabled={save.busy || uploading}
          className={primaryStyle}
        >
          {save.busy ? 'Saving…' : 'Save the offering'}
        </button>
        <button
          type="button"
          disabled={save.busy}
          onClick={() => {
            if (draft === first || leaving) onClose()
            else setLeaving(true)
          }}
          className={leaving ? dangerStyle : buttonStyle}
        >
          {leaving ? 'Leave without saving' : 'Back to the list'}
        </button>
        {leaving && (
          <p role="status" className="mt-5 text-sm text-[#f1a07a]">
            Your changes are not saved.
          </p>
        )}
      </div>
    </form>
  )
}
