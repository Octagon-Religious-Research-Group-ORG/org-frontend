import { useEffect, useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { CALENDAR_URL } from '#/components/community/CalendarDoor'
import { holdToAnswer, markWelcomed, welcomeSeen } from './remember'
import { RememberCard } from './RememberCard'
import { Ways } from './Ways'
import { Welcome } from './Welcome'
import { CARD, FOOT, PLACES, WAYS } from './words'
import './arrival.css'

/** Left as they are: the admin's own work, the passing pages of signing in and out, and the old design studies. */
const LEFT_AS_IS = /^\/(admin|callback|logout|archive)/
/** The welcome opens by itself only where people read, never over someone who is joining, ordering or signing in. */
const GREETS =
  /^\/(about|community|beliefs|infrastructure|research|legal|future-ideas|gifts-contributions|offerings)?\/?$/

function Cookie() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
      <path
        d="M16 3a13 13 0 1 0 13 13 5 5 0 0 1-6-5 5 5 0 0 1-7-8Z"
        fill="#d9a95f"
        stroke="#7a4d1c"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {[
        [11, 10.5],
        [9, 18],
        [16.5, 16],
        [15, 23.5],
        [22.5, 21],
      ].map(([x, y]) => (
        <circle key={`${x}`} cx={x} cy={y} r="1.9" fill="#4a2a10" />
      ))}
    </svg>
  )
}

/** The foot of every page, the cookie with the ways up and down, the welcome, and the card. Mounted once, in the root. */
export function Arrival() {
  const { pathname, searchStr, hash } = useLocation()
  const [open, setOpen] = useState<'welcome' | 'card' | null>(null)

  useEffect(holdToAnswer, [])

  // Someone who came for one line of a page, or for a search, is not stopped on the way.
  useEffect(() => {
    if (GREETS.test(pathname) && !searchStr && !hash && !welcomeSeen())
      setOpen('welcome')
    // Once, as the site is entered: not again on the way from page to page.
  }, [])

  const close = () => {
    if (open === 'welcome') markWelcomed()
    setOpen(null)
  }

  if (LEFT_AS_IS.test(pathname)) return null

  return (
    <>
      <footer className="site-foot">
        <nav aria-label={FOOT.places} className="site-places">
          {PLACES.map(({ name, note, href }) => (
            <div key={name} className="tab site-place">
              {href ? (
                <a href={href} className="tab-open">
                  {name}
                </a>
              ) : (
                <strong>{name}</strong>
              )}
              <p>
                {href ? null : <em>{FOOT.here}. </em>}
                {note}
              </p>
            </div>
          ))}
        </nav>
        <ul className="site-foot-links">
          <li>
            <a href={CALENDAR_URL}>ORG’s calendar</a>
          </li>
          <li>
            <Link to="/about" hash="contact">
              Contact Us
            </Link>
          </li>
          <li>
            <button type="button" onClick={() => setOpen('welcome')}>
              {FOOT.welcome}
            </button>
          </li>
          <li>
            <button type="button" onClick={() => setOpen('card')}>
              {CARD.title}
            </button>
          </li>
        </ul>
      </footer>

      <div className="corner">
        <button
          type="button"
          aria-label={CARD.title}
          title={CARD.title}
          aria-haspopup="dialog"
          onClick={() => setOpen('card')}
        >
          <Cookie />
        </button>
        <Ways words={WAYS.page} />
      </div>

      {open === 'welcome' ? <Welcome close={close} /> : null}
      {open === 'card' ? (
        <RememberCard close={close} openWelcome={() => setOpen('welcome')} />
      ) : null}
    </>
  )
}
