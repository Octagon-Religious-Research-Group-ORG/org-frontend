import { useRef } from 'react'
import type { KeyboardEvent } from 'react'

export const OFFERINGS_PANEL_ID = 'offerings-panel'
export const tabId = (slug: string) => `offerings-tab-${slug}`

const STEPS: Record<string, (at: number, count: number) => number> = {
  ArrowRight: (at, count) => (at + 1) % count,
  ArrowLeft: (at, count) => (at - 1 + count) % count,
  Home: () => 0,
  End: (_at, count) => count - 1,
}

/** One Tab stop; the arrow keys, Home and End move between the tabs. */
export function CategoryTabs({
  tabs,
  selected,
  onSelect,
}: {
  tabs: ReadonlyArray<{ slug: string; name: string }>
  selected: string
  onSelect: (slug: string) => void
}) {
  const buttons = useRef(new Map<string, HTMLButtonElement | null>())

  function onKeyDown(event: KeyboardEvent, at: number) {
    if (!Object.hasOwn(STEPS, event.key)) return
    event.preventDefault()
    const { slug } = tabs[STEPS[event.key](at, tabs.length)]
    onSelect(slug)
    buttons.current.get(slug)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Offerings by category"
      className="flex flex-wrap gap-2"
    >
      {tabs.map(({ slug, name }, at) => {
        const active = slug === selected
        return (
          <button
            key={slug}
            ref={(button) => {
              buttons.current.set(slug, button)
            }}
            id={tabId(slug)}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={OFFERINGS_PANEL_ID}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(slug)}
            onKeyDown={(event) => onKeyDown(event, at)}
            className={`min-h-11 border px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] ${
              active
                ? 'border-[#9dcf83] bg-[#9dcf83] text-[#0b0d12]'
                : 'border-[#ece2c4]/25 text-[#cdc2a4] hover:border-[#9dcf83]/70'
            }`}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}
