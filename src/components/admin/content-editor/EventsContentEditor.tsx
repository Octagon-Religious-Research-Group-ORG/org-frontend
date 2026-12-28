import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { EVENT_MARKS } from '#/lib/content-types'
import type {
  EventEntry,
  EventKind,
  EventMark,
  EventsPageContent,
  WebsitePageContent,
} from '#/lib/content-types'
import {
  fieldClass,
  iconButton,
  labelClass,
  moveItem,
  newEditorId,
  tabAddress,
} from './editor-utils'

const MARK_NAMES: Record<EventMark, string> = {
  vapor: 'Rising lines',
  beneath: 'Light beneath a surface',
  stillness: 'Still water',
  circle: 'People in a ring',
  fire: 'Fire',
  octagon: 'Octagon',
}

const addButton =
  'inline-flex items-center gap-2 border border-[#d4a24a]/55 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#d4a24a] hover:bg-[#d4a24a] hover:text-[#0b0d12] disabled:opacity-35'

/** Move up, move down, hide or show, remove: the same four for a sub-tab and for an entry in it. */
function RowControls({
  name,
  index,
  count,
  hidden,
  onMove,
  onHide,
  onRemove,
}: {
  name: string
  index: number
  count: number
  hidden: boolean
  onMove: (to: number) => void
  onHide: () => void
  onRemove?: () => void
}) {
  return (
    <div className="flex gap-1">
      <button
        type="button"
        aria-label={`Move ${name} up`}
        title="Move up"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className={iconButton}
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        aria-label={`Move ${name} down`}
        title="Move down"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
        className={iconButton}
      >
        <ArrowDown size={13} />
      </button>
      <button
        type="button"
        aria-label={`${hidden ? 'Show' : 'Hide'} ${name}`}
        title={hidden ? 'Show on the site' : 'Hide from the site'}
        onClick={onHide}
        className={iconButton}
      >
        {hidden ? <EyeOff size={13} /> : <Eye size={13} />}
      </button>
      <button
        type="button"
        aria-label={`Remove ${name}`}
        title="Remove"
        disabled={!onRemove}
        onClick={onRemove}
        className={`${iconButton} hover:border-[#c98b63] hover:text-[#c98b63]`}
      >
        <Trash2 size={13} />
      </button>
    </div>
  )
}

function HiddenNote() {
  return (
    <span className="border border-[#d4a24a]/55 px-2 py-0.5 text-xs text-[#d4a24a]">
      Hidden from the site
    </span>
  )
}

function EntryFields({
  entry,
  onChange,
}: {
  entry: EventEntry
  onChange: (patch: Partial<EventEntry>) => void
}) {
  const area = (
    label: string,
    field: 'what' | 'who' | 'ask',
    placeholder = 'Empty: the site says “ORG’s own words go here.”',
  ) => (
    <label>
      <span className={labelClass}>{label}</span>
      <textarea
        value={entry[field]}
        placeholder={placeholder}
        onChange={(event) => onChange({ [field]: event.target.value })}
        className={`${fieldClass} min-h-24 resize-y`}
        maxLength={12_000}
      />
    </label>
  )
  return (
    <div className="mt-3 grid gap-3">
      <label>
        <span className={labelClass}>Title</span>
        <input
          value={entry.title}
          onChange={(event) => onChange({ title: event.target.value })}
          className={fieldClass}
          maxLength={200}
        />
      </label>
      {area('What it is', 'what')}
      {area('Who it is for', 'who')}
      {area('How to ask', 'ask')}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={labelClass}>Button text (optional)</span>
          <input
            value={entry.linkLabel}
            onChange={(event) => onChange({ linkLabel: event.target.value })}
            className={fieldClass}
            maxLength={120}
          />
        </label>
        <label>
          <span className={labelClass}>Button address (optional)</span>
          <input
            type="url"
            value={entry.linkHref}
            placeholder="https://"
            onChange={(event) => onChange({ linkHref: event.target.value })}
            className={fieldClass}
            maxLength={2000}
          />
        </label>
      </div>
    </div>
  )
}

export function EventsContentEditor({
  content,
  onChange,
}: {
  content: EventsPageContent
  onChange: (content: WebsitePageContent) => void
}) {
  const [newName, setNewName] = useState('')
  const { kinds } = content

  const setKinds = (next: EventKind[]) => onChange({ ...content, kinds: next })
  const updateKind = (index: number, patch: Partial<EventKind>) =>
    setKinds(
      kinds.map((kind, kindIndex) =>
        kindIndex === index ? { ...kind, ...patch } : kind,
      ),
    )
  const updateEntry = (
    kindIndex: number,
    entryIndex: number,
    patch: Partial<EventEntry>,
  ) =>
    updateKind(kindIndex, {
      entries: kinds[kindIndex].entries.map((entry, index) =>
        index === entryIndex ? { ...entry, ...patch } : entry,
      ),
    })

  function addKind() {
    const label = newName.trim()
    if (!label) return
    const used = kinds.flatMap((kind) => [
      kind.id,
      ...kind.entries.map((entry) => entry.id),
    ])
    setKinds([
      ...kinds,
      {
        id: tabAddress(label, used),
        label,
        mark: 'octagon',
        hidden: false,
        entries: [],
      },
    ])
    setNewName('')
  }

  return (
    <div className="space-y-8">
      <section className="grid gap-4 border-b border-[#ece2c4]/14 pb-7">
        <label>
          <span className={labelClass}>Tab title</span>
          <input
            value={content.title}
            onChange={(event) =>
              onChange({ ...content, title: event.target.value })
            }
            className={fieldClass}
            maxLength={120}
          />
        </label>
        <label>
          <span className={labelClass}>Line under the title</span>
          <textarea
            value={content.subtitle}
            onChange={(event) =>
              onChange({ ...content, subtitle: event.target.value })
            }
            className={`${fieldClass} min-h-20 resize-y`}
            maxLength={500}
          />
        </label>
      </section>

      {kinds.map((kind, kindIndex) => (
        <section
          key={kind.id}
          aria-label={`Sub-tab: ${kind.label}`}
          className="border border-[#ece2c4]/20 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className={labelClass}>Sub-tab {kindIndex + 1}</span>
              {kind.hidden ? <HiddenNote /> : null}
            </div>
            <RowControls
              name={`sub-tab ${kind.label}`}
              index={kindIndex}
              count={kinds.length}
              hidden={kind.hidden}
              onMove={(to) => setKinds(moveItem(kinds, kindIndex, to))}
              onHide={() => updateKind(kindIndex, { hidden: !kind.hidden })}
              onRemove={
                kinds.length === 1
                  ? undefined
                  : () => {
                      if (
                        window.confirm(
                          `Remove the sub-tab “${kind.label}” and everything in it? Hiding it keeps its words.`,
                        )
                      ) {
                        setKinds(kinds.filter((_, at) => at !== kindIndex))
                      }
                    }
              }
            />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <label>
              <span className={labelClass}>Name</span>
              <input
                value={kind.label}
                onChange={(event) =>
                  updateKind(kindIndex, { label: event.target.value })
                }
                className={fieldClass}
                maxLength={80}
              />
            </label>
            <label>
              <span className={labelClass}>Mark</span>
              <select
                value={kind.mark}
                onChange={(event) =>
                  updateKind(kindIndex, {
                    mark: event.target.value as EventMark,
                  })
                }
                className={fieldClass}
              >
                {EVENT_MARKS.map((mark) => (
                  <option key={mark} value={mark}>
                    {MARK_NAMES[mark]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 space-y-3">
            {kind.entries.map((entry, entryIndex) => (
              <article
                key={entry.id}
                aria-label={`Entry: ${entry.title}`}
                className="border border-[#ece2c4]/14 bg-[#0b0d12] p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={labelClass}>Entry {entryIndex + 1}</span>
                    {entry.hidden ? <HiddenNote /> : null}
                  </div>
                  <RowControls
                    name={`entry ${entry.title}`}
                    index={entryIndex}
                    count={kind.entries.length}
                    hidden={entry.hidden}
                    onMove={(to) =>
                      updateKind(kindIndex, {
                        entries: moveItem(kind.entries, entryIndex, to),
                      })
                    }
                    onHide={() =>
                      updateEntry(kindIndex, entryIndex, {
                        hidden: !entry.hidden,
                      })
                    }
                    onRemove={() => {
                      if (
                        window.confirm(
                          `Remove the entry “${entry.title}”? Hiding it keeps its words.`,
                        )
                      ) {
                        updateKind(kindIndex, {
                          entries: kind.entries.filter(
                            (_, at) => at !== entryIndex,
                          ),
                        })
                      }
                    }}
                  />
                </div>
                <EntryFields
                  entry={entry}
                  onChange={(patch) =>
                    updateEntry(kindIndex, entryIndex, patch)
                  }
                />
              </article>
            ))}
            <button
              type="button"
              className={addButton}
              onClick={() =>
                updateKind(kindIndex, {
                  entries: [
                    ...kind.entries,
                    {
                      id: newEditorId('event'),
                      title: 'New entry',
                      what: '',
                      who: '',
                      ask: '',
                      linkLabel: '',
                      linkHref: '',
                      hidden: false,
                    },
                  ],
                })
              }
            >
              <Plus size={12} /> Add an entry to {kind.label}
            </button>
          </div>
        </section>
      ))}

      <form
        className="flex flex-wrap items-end gap-3 border border-dashed border-[#ece2c4]/25 p-4"
        onSubmit={(event) => {
          event.preventDefault()
          addKind()
        }}
      >
        <label className="min-w-[220px] flex-1">
          <span className={labelClass}>Name of a new sub-tab</span>
          <input
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            className={fieldClass}
            maxLength={80}
          />
        </label>
        <button type="submit" disabled={!newName.trim()} className={addButton}>
          <Plus size={12} /> Add sub-tab
        </button>
      </form>
    </div>
  )
}
