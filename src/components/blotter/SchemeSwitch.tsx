import { Moon, Sun } from 'lucide-react'
import { currentScheme, setScheme } from './scheme'

/** Light or dark. Both names are in the page and the stylesheet shows the right one, so nothing flickers. */
export function SchemeSwitch() {
  return (
    <button
      type="button"
      className="scheme-switch"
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
