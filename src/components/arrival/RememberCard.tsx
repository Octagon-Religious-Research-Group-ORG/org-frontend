import { useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import {
  currentScheme,
  FIRST_SCHEME,
  setScheme,
} from '#/components/blotter/scheme'
import {
  ANSWER_KEY,
  KEPT,
  hasSignal,
  keeps,
  keptNow,
  markWelcomed,
  setAnswer,
} from './remember'
import { useOpened } from './useOpened'
import { Ways } from './Ways'
import { CARD, FOOT, WAYS } from './words'

/** Everything this site keeps on the device, by its real name, and one way to ask it not to. */
export function RememberCard({
  close,
  openWelcome,
}: {
  close: () => void
  openWelcome: () => void
}) {
  const id = useId()
  const body = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState('')
  const signal = hasSignal()
  const remembers = keeps()

  const press = () => {
    setAnswer(!remembers)
    if (!remembers) {
      // the visitor is here, welcomed, and looking at the page in this look
      markWelcomed()
      if (currentScheme() !== FIRST_SCHEME) setScheme(currentScheme())
    }
    setSaid(remembers ? CARD.asked : CARD.undone)
  }

  return (
    <dialog
      {...useOpened(close)}
      className="tab-sheet remember"
      aria-labelledby={id}
    >
      <div className="tab-sheet-bar">
        <h2 id={id} tabIndex={-1} className="remember-title">
          {CARD.title}
        </h2>
        <button type="button" className="sheet-button" onClick={close}>
          <X size={18} aria-hidden /> {CARD.close}
        </button>
      </div>
      <div ref={body} className="tab-sheet-body tab-text remember-body">
        <p>{CARD.lead}</p>
        <ul className="remember-list">
          {[
            ...KEPT.map((item) => ({ ...item, now: keptNow(item) })),
            {
              ...CARD.answer,
              key: ANSWER_KEY,
              now: remembers || signal ? 'nothing' : '“no”',
            },
          ].map((item) => (
            <li key={item.key}>
              <h3>{item.name}</h3>
              <code>{item.key}</code>
              <p>{item.text}</p>
              <p className="remember-now">
                {CARD.now} {item.now}
              </p>
            </li>
          ))}
        </ul>
        <h3>{CARD.signIn.title}</h3>
        <p>{CARD.signIn.text}</p>
        <h3>{CARD.sent.title}</h3>
        {CARD.sent.items.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>{CARD.sent.none}</p>
      </div>
      <div className="tab-sheet-foot remember-foot">
        <p role="status">
          {signal ? CARD.signal : said || (remembers ? '' : CARD.standing)}
        </p>
        <div className="remember-buttons">
          {signal ? null : (
            <button type="button" className="sheet-button" onClick={press}>
              {remembers ? CARD.ask : CARD.undo}
            </button>
          )}
          <button type="button" className="sheet-button" onClick={openWelcome}>
            {FOOT.welcome}
          </button>
          <span className="remember-ways">
            <Ways words={WAYS.card} of={body} />
          </span>
        </div>
      </div>
    </dialog>
  )
}
