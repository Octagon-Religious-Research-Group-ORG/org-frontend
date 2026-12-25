import { useRef } from 'react'
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react'

export interface TabItem {
  id: string
  href: string
  content: ReactNode
  className?: string
}

/**
 * A row of tabs that are also links: each has its own address, opens in a new window like any link, and works before
 * the page's script has loaded. The arrow keys, Home and End move between them; Enter or Space opens one. Moving does
 * not open, so the back button only ever steps through tabs that were really read.
 */
export function TabList({
  name,
  label,
  items,
  active,
  onSelect,
  className,
}: {
  /** Prefix for the ids that tie each tab to its panel. */
  name: string
  label: string
  items: TabItem[]
  active: string | undefined
  onSelect: (id: string) => void
  className?: string
}) {
  const list = useRef<HTMLDivElement>(null)

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tabs = Array.from(
      list.current?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [],
    )
    const at = tabs.indexOf(event.target as HTMLElement)
    if (at < 0) return
    const last = tabs.length - 1
    const target: Partial<Record<string, number>> = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    }
    const next = target[event.key]
    if (next !== undefined) {
      event.preventDefault()
      tabs[next].focus()
    } else if (event.key === ' ') {
      event.preventDefault()
      onSelect(items[at].id)
    }
  }

  function onClick(event: MouseEvent, id: string) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    if (id !== active) onSelect(id)
  }

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className={className}
      onKeyDown={onKeyDown}
    >
      {items.map((item) => {
        const selected = item.id === active
        return (
          <a
            key={item.id}
            id={`${name}-tab-${item.id}`}
            role="tab"
            href={item.href}
            aria-selected={selected}
            aria-controls={selected ? `${name}-panel` : undefined}
            tabIndex={selected ? 0 : -1}
            className={item.className}
            onClick={(event) => onClick(event, item.id)}
          >
            {item.content}
          </a>
        )
      })}
    </div>
  )
}
