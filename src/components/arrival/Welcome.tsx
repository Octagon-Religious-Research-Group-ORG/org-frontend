import { useId } from 'react'
import { X } from 'lucide-react'
import homeRainbowImg from '#/assets/home_rainbow.jpeg'
import { TabPerforations } from '#/components/BlotterPerforations'
import { SchemeSwitch } from '#/components/blotter/SchemeSwitch'
import { useOpened } from './useOpened'
import { CARD, WELCOME } from './words'

/** The welcome: ORG's own words, the three looks, and the way in. One calm opening, and then nothing moves. */
export function Welcome({ close }: { close: () => void }) {
  const id = useId()
  return (
    <dialog
      {...useOpened(close)}
      className="tab-sheet welcome"
      aria-labelledby={id}
    >
      <div className="tab-sheet-body welcome-body">
        <button
          type="button"
          className="sheet-button welcome-close"
          aria-label={CARD.close}
          onClick={close}
        >
          <X size={18} aria-hidden />
        </button>
        <div className="welcome-art" aria-hidden>
          <img src={homeRainbowImg} alt="" />
          <TabPerforations />
        </div>
        <h2 id={id} tabIndex={-1} className="tab-sheet-title">
          {WELCOME.title}
        </h2>
        {WELCOME.says.map((line) => (
          <p key={line} className="welcome-says">
            {line}
          </p>
        ))}
        <p className="welcome-small">{WELCOME.source}</p>
        <p className="welcome-look">{WELCOME.look}</p>
        <SchemeSwitch inCard />
        <button
          type="button"
          className="sheet-button welcome-enter"
          onClick={close}
        >
          {WELCOME.enter}
        </button>
        <p className="welcome-small">{WELCOME.again}</p>
      </div>
    </dialog>
  )
}
