import { Moon, Sun } from 'lucide-react'
import { currentScheme, setScheme } from './scheme'

/**
 * Light or dark. Both names are in the page and the stylesheet shows the right one, so nothing flickers.
 *
 * The one in __root stands at the lower left. Where the window leaves no empty margin there, a page that has
 * the menu shows the menu's own (`inNav`) instead, so it never lies over the words.
 */
export function SchemeSwitch({ inNav = false }: { inNav?: boolean }) {
  return (
    <button
      type="button"
      className={`scheme-switch ${inNav ? 'scheme-switch-nav' : ''}`}
      onClick={() => setScheme(currentScheme() === 'dark' ? 'light' : 'dark')}
    >
      <span className="to-dark">
        <Moon size={18} aria-hidden /> <em>Dark look</em>
      </span>
      <span className="to-light">
        <Sun size={18} aria-hidden /> <em>Light look</em>
      </span>
    </button>
  )
}
