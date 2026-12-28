import { useSyncExternalStore } from 'react'
import { History, Moon, Sun } from 'lucide-react'
import {
  FIRST_SCHEME,
  SCHEMES,
  currentScheme,
  onScheme,
  setScheme,
} from './scheme'
import type { Scheme } from './scheme'

const LOOKS: Record<Scheme, { name: string; title: string; Icon: typeof Moon }> = {
  dark: { name: 'Dark', title: 'Dark look', Icon: Moon },
  light: { name: 'Light', title: 'Light look', Icon: Sun },
  classic: {
    name: 'Classic',
    title: 'Classic look: the site as it was before December 2026',
    Icon: History,
  },
}

/**
 * Dark, light or classic, each one press away. The stylesheet marks the one that is on, from the attribute the
 * head script sets, so nothing flickers; `aria-pressed` follows as soon as the page is awake.
 *
 * The one in __root stands at the lower left. Where the window leaves no empty margin there, a page that has
 * the menu shows the menu's own (`inNav`) instead, so it never lies over the words.
 * The welcome has one of its own as well (`inCard`).
 */
export function SchemeSwitch({
  inNav = false,
  inCard = false,
}: {
  inNav?: boolean
  inCard?: boolean
}) {
  const scheme = useSyncExternalStore(
    onScheme,
    currentScheme,
    () => FIRST_SCHEME,
  )
  return (
    <div
      role="group"
      aria-label="The look of the site"
      className={`scheme-switch ${inNav ? 'scheme-switch-nav' : ''} ${inCard ? 'scheme-switch-card' : ''}`}
    >
      {SCHEMES.map((name) => {
        const { Icon, title, name: label } = LOOKS[name]
        return (
          <button
            key={name}
            type="button"
            data-look={name}
            aria-label={`${label} look`}
            title={title}
            aria-pressed={scheme === name}
            onClick={() => setScheme(name)}
          >
            <Icon size={18} aria-hidden /> <em>{label}</em>
          </button>
        )
      })}
    </div>
  )
}
