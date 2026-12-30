import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from '@tanstack/react-router'
import { FIRST_LENGTH, LENGTHS } from './arc'
import type { Length } from './arc'
import { createEngine } from './engine'
import type { Engine, ModeState } from './engine'
import { WORDS } from './words'
import './mode.css'

declare global {
  interface Window {
    /** Read by check-mode-light.mjs. */
    orgMode?: Engine
  }
}

/** Where the mode is not offered: the admin's own work, and the passing pages of signing in and out. */
const NOT_OFFERED = /^\/(admin|callback|logout)/

/** The octagon's eight sides, flat side up, each in the tone of its sector. */
const TONES = [
  '#7b6cff',
  '#b061ff',
  '#f05be0',
  '#ff6a9a',
  '#ff9a4d',
  '#ffd24d',
  '#86d96a',
  '#4fc9ea',
]
const corner = (i: number) => {
  const a = (Math.PI / 4) * i - Math.PI / 2 - Math.PI / 8
  return `${(24 + 20 * Math.cos(a)).toFixed(2)} ${(24 + 20 * Math.sin(a)).toFixed(2)}`
}

function Octagon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden focusable="false">
      <path
        className="org-mode-octagon-ground"
        d={`M${TONES.map((_, i) => corner(i)).join('L')}Z`}
      />
      {TONES.map((tone, i) => (
        <path
          key={tone}
          d={`M${corner(i)}L${corner(i + 1)}`}
          stroke={tone}
          strokeWidth="2"
          strokeLinecap="round"
        />
      ))}
      {on ? (
        <path
          d="M18 18L30 30M30 18L18 30"
          stroke="#ece2c4"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      ) : (
        <circle cx="24" cy="24" r="3" fill="#ece2c4" />
      )}
    </svg>
  )
}

const PLAIN_STATE: ModeState = {
  on: false,
  room: false,
  still: false,
  ended: null,
}

/**
 * The power mode and the quiet room, offered by one octagon at the foot of the page. It is asked for and
 * never given, makes no sound, and keeps nothing on the device. Mounted once, in the root route. Its words are in
 * words.ts.
 */
export function PowerMode() {
  const { pathname } = useLocation()
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLFormElement>(null)
  const room = useRef<HTMLDivElement>(null)
  const early = useRef<HTMLDialogElement>(null)
  const inRoom = useRef(false)
  const pressed = useRef({ x: 0, y: 0 })
  const id = useId()

  const [state, setState] = useState(PLAIN_STATE)
  const [open, setOpen] = useState(false)
  const [calm, setCalm] = useState(false)
  const [length, setLength] = useState<Length>(FIRST_LENGTH)
  const [breath, setBreath] = useState(false)
  const [said, setSaid] = useState('')
  const [going, setGoing] = useState(false)
  const active = state.on || state.room

  useEffect(() => {
    if (!host.current) return
    const made = createEngine(host.current, setState)
    engine.current = made
    window.orgMode = made
    return () => {
      made.dispose()
      engine.current = null
      delete window.orgMode
    }
  }, [])

  // One line, and gone again after a while. The button that ends the mode stays.
  useEffect(() => {
    const line = state.room
      ? ''
      : state.on
        ? state.still
          ? WORDS.still
          : inRoom.current
            ? WORDS.goesOn
            : WORDS.begun
        : state.ended === 'passed'
          ? WORDS.passed
          : ''
    inRoom.current = state.room
    // Ended while the line is still there: a wide box, so it fades instead of going at once.
    if (state.ended === 'early' && line === '') {
      setGoing(true)
      const gone = setTimeout(() => setSaid(''), 11_000)
      return () => clearTimeout(gone)
    }
    setGoing(false)
    setSaid(line)
    if (!line) return
    const timer = setTimeout(() => setSaid(''), 14_000)
    return () => clearTimeout(timer)
  }, [state])

  // Ended before it had come down: a short window, over whatever is open.
  useEffect(() => {
    const word = early.current
    if (state.ended !== 'early') {
      word?.close()
      return
    }
    // ended in the room: the dark lies over the window too, and lifts from it with the page
    const dark = host.current?.querySelector('.org-mode-dawn') != null
    word?.classList.toggle('org-mode-early--over', dark)
    word?.showModal()
  }, [state.ended])

  // The keyboard follows: into the card, into the room, and back to the octagon.
  useEffect(() => {
    if (open) card.current?.querySelector<HTMLElement>('input, button')?.focus()
  }, [open])
  useEffect(() => {
    if (state.room) room.current?.focus({ preventScroll: true })
    else if (document.activeElement === document.body && active)
      opener.current?.focus({ preventScroll: true })
  }, [state.room, active])

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !card.current?.contains(event.target) &&
        !opener.current?.contains(event.target)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  const press = () => {
    if (active) {
      engine.current?.end()
      return
    }
    setCalm(engine.current?.asksForLessMotion ?? false)
    setOpen(!open)
  }
  const begin = () => {
    setOpen(false)
    engine.current?.begin(length)
    opener.current?.focus({ preventScroll: true })
  }
  const enterRoom = () => {
    opener.current?.focus({ preventScroll: true })
    setOpen(false)
    engine.current?.openRoom(length)
  }

  const offered = active || !NOT_OFFERED.test(pathname)

  return (
    <div data-org-mode className="org-mode-root">
      <div ref={host} />

      <dialog
        ref={early}
        data-org-mode
        aria-labelledby={`${id}-early`}
        className="tab-sheet org-mode-early"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div>
          <h2 id={`${id}-early`}>{WORDS.early.title}</h2>
          <p>{WORDS.early.text}</p>
          <button
            type="button"
            className="sheet-button"
            onClick={() => early.current?.close()}
          >
            {WORDS.early.close}
          </button>
        </div>
      </dialog>

      {state.room ? (
        <div
          ref={room}
          data-org-mode
          role="dialog"
          aria-modal="true"
          aria-label={WORDS.room}
          aria-describedby={`${id}-room`}
          tabIndex={-1}
          className="org-mode-room"
          onPointerDown={({ clientX, clientY }) => {
            pressed.current = { x: clientX, y: clientY }
          }}
          onClick={({ clientX, clientY }) => {
            // a hand drawn through the field with the button held is not a tap
            const { x, y } = pressed.current
            if (Math.hypot(clientX - x, clientY - y) < 12)
              engine.current?.leaveRoom()
          }}
        >
          {breath && !state.still ? (
            <svg
              viewBox="0 0 48 48"
              aria-hidden
              className="org-mode-breath"
              ref={(el) => {
                if (engine.current)
                  engine.current.pacer = el as unknown as HTMLElement | null
              }}
            >
              <path
                d={`M${TONES.map((_, i) => corner(i)).join('L')}Z`}
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          <p id={`${id}-room`} className="org-mode-hint">
            {WORDS.roomHint}
          </p>
          <div
            className="org-mode-room-bar"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="End it and go back to the plain page"
              className="org-mode-octagon"
              onClick={() => engine.current?.end()}
            >
              <Octagon on />
            </button>
            {state.still ? null : (
              <button
                type="button"
                aria-pressed={breath}
                className="org-mode-quiet-button"
                onClick={() => setBreath(!breath)}
              >
                Slow breath
              </button>
            )}
          </div>
        </div>
      ) : null}

      {offered && !state.room ? (
        <div className="org-mode-dock">
          {open && !active ? (
            <div className="org-mode-card-edge">
              <form
                ref={card}
                id={`${id}-card`}
                role="dialog"
                data-org-mode
                aria-labelledby={`${id}-title`}
                className="org-mode-card"
                onSubmit={(event) => {
                  event.preventDefault()
                  begin()
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return
                  setOpen(false)
                  opener.current?.focus()
                }}
              >
                <h2 id={`${id}-title`}>
                  {WORDS.name}
                  <span>{WORDS.nameLong}</span>
                </h2>
                {calm ? (
                  <p>
                    Your device asks for less motion, so nothing here will move:
                    the octagon opens behind the page as one still picture.
                    Escape or the octagon takes it away.
                  </p>
                ) : (
                  <>
                    <p>
                      The page breathes, bends and fills with light, and comes
                      to rest by itself. The pattern answers your pointer or
                      your finger. Escape or the octagon ends it at once.
                    </p>
                    <fieldset>
                      <legend>How long, in minutes</legend>
                      <div className="org-mode-lengths">
                        {LENGTHS.map((minutes) => (
                          <label key={minutes}>
                            <input
                              type="radio"
                              name={`${id}-length`}
                              value={minutes}
                              checked={length === minutes}
                              onChange={() => setLength(minutes)}
                            />
                            <span>{minutes}</span>
                          </label>
                        ))}
                      </div>
                      <p className="org-mode-small">
                        It begins at once and is fully here in under two
                        minutes. More time means a longer height and a longer
                        way down.
                      </p>
                    </fieldset>
                  </>
                )}
                <button type="submit" className="org-mode-begin">
                  {calm ? 'Show the still picture' : 'Begin'}
                </button>
                <div className="org-mode-room-offer">
                  <button
                    type="button"
                    className="org-mode-quiet-button"
                    onClick={enterRoom}
                  >
                    {WORDS.room}
                  </button>
                  <p className="org-mode-small">
                    {calm
                      ? 'Full screen, no words, no sound. Press any key to exit, or tap: you are back at this place on the page.'
                      : 'The same, full screen, with no words and no sound. Press any key to exit, or tap: you are back at this place on the page, and it goes on there.'}
                  </p>
                  {calm ? null : (
                    <label className="org-mode-check">
                      <input
                        type="checkbox"
                        checked={breath}
                        onChange={(event) => setBreath(event.target.checked)}
                      />
                      Show a slow breath to follow
                    </label>
                  )}
                </div>
                {calm ? null : (
                  <p className="org-mode-small">
                    Nothing flashes, but patterns move. If moving patterns
                    trouble you, leave this off.
                  </p>
                )}
              </form>
            </div>
          ) : null}
          <div className="org-mode-bar">
            <button
              ref={opener}
              type="button"
              className="org-mode-octagon"
              aria-label={active ? WORDS.end : WORDS.offer}
              title={active ? WORDS.end : WORDS.offer}
              aria-expanded={active ? undefined : open}
              aria-controls={open && !active ? `${id}-card` : undefined}
              onClick={press}
            >
              <Octagon on={active} />
            </button>
            {/* while the line fades its neighbour keeps its place, or the line would jump aside */}
            {active || (going && said) ? (
              <button
                type="button"
                className="org-mode-quiet-button"
                style={active ? undefined : { visibility: 'hidden' }}
                onClick={enterRoom}
              >
                {WORDS.room}
              </button>
            ) : null}
            <p role="status" className={`org-mode-said ${going ? 'org-mode-said--going' : ''}`}>
              {said ? <span key={said}>{said}</span> : null}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
