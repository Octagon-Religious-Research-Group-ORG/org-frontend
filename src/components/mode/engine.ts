import { PLAIN, ROOM, STILL, breathAt, ease, forceAt, strongest } from './arc'
import type { Force } from './arc'
import { createField, isLight } from './field'
import type { Field, Look } from './field'
import { createPace } from './pace'
import { createPageBody } from './page'
import type { PageBody } from './page'

/**
 * Runs the mode. It keeps nothing: no cookie and no storage. Moving about the site goes on with the arc,
 * because the site changes pages without loading; a reload is one more way out.
 */
export type ModeState = {
  /** The mode is behind the page. */
  on: boolean
  /** The quiet room is open. */
  room: boolean
  /** A device that asks for less motion gets one still picture. */
  still: boolean
  /** The last arc came to its end by itself. */
  passed: boolean
}

const OFF: ModeState = { on: false, room: false, still: false, passed: false }
const ROOT = 'org-mode'
/** Seconds in which the quiet room's light comes up. */
const ROOM_RISE = 12
/** Someone who comes back after this long meets the plain page. */
const LONG_AWAY = 30 * 60 * 1000
/** The site's dark ground; the quiet room is always dark. */
const DARK: Look['ground'] = [11, 13, 18]
const REBUILD = [400, 1500, 4000]

export type Engine = ReturnType<typeof createEngine>

export function createEngine(
  host: HTMLElement,
  onState: (state: ModeState) => void,
) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
  const light = window.matchMedia('(max-width: 768px), (pointer: coarse)')
  const root = document.documentElement

  let state = OFF
  let field: Field | null = null
  let ground: HTMLElement | null = null
  let body: PageBody | null = null
  let pace = createPace(0)
  let pacer: HTMLElement | null = null

  let length = 0 // seconds; 0 while no arc is running
  let arc = 0
  let roomFor = 0
  let time = 30
  let travel = 0.1
  let force: Force = PLAIN
  let page: Look['ground'] = DARK
  const lean = { x: 0, y: 0, tx: 0, ty: 0 }

  let frame = 0
  let last = 0
  let beat = 0
  let hiddenAt = 0
  let tries = 0
  let builtAt = 0
  let rebuild: ReturnType<typeof setTimeout> | undefined
  let back = { x: 0, y: 0, focus: null as Element | null }
  let filled = false
  let lock: WakeLockSentinel | null = null

  function set(next: Partial<ModeState>) {
    state = { ...state, ...next }
    root.classList.toggle(ROOT, state.on || state.room)
    if (!state.on && !state.room) root.classList.remove(`${ROOT}-paper`)
    root.classList.toggle(`${ROOT}-in-room`, state.room)
    onState(state)
  }

  /* ---------- the field, and the still ground where it cannot be drawn ---------- */

  function build() {
    clearTimeout(rebuild)
    field = createField(lost)
    builtAt = performance.now()
    ground?.remove()
    ground = null
    if (field) {
      host.append(field.canvas)
      field.fit(pace.look.scale)
    } else {
      ground = document.createElement('div')
      ground.className = 'org-mode-field org-mode-field--still'
      ground.setAttribute('aria-hidden', 'true')
      host.append(ground)
    }
  }

  // The browser may take the graphics away at any time: the still ground at once, then a fresh canvas.
  function lost() {
    field?.canvas.remove()
    field = null
    if (!state.on && !state.room) return
    if (!ground) {
      ground = document.createElement('div')
      ground.className = 'org-mode-field org-mode-field--still'
      ground.setAttribute('aria-hidden', 'true')
      host.append(ground)
    }
    show()
    // a canvas that stood for a minute was a good one: count again from the start
    if (performance.now() - builtAt > 60_000) tries = 0
    if (tries >= REBUILD.length) return
    rebuild = setTimeout(() => {
      build()
      if (!field) lost()
      show()
    }, REBUILD[tries++])
  }

  function show() {
    const words = state.room ? null : (body?.words ?? null)
    const room = state.room ? ease(roomFor, 0, ROOM_RISE) : 0
    const under = state.room ? DARK : page
    field?.draw({ force, time, travel, room, lean, words, ground: under })
    if (ground) ground.style.opacity = String(force.lit)
  }

  // The page may be light or dark, and the visitor may change it on the way.
  function readGround() {
    const found = getComputedStyle(root).backgroundColor.match(/[\d.]+/g)
    page =
      found && found.length === 3
        ? [Number(found[0]), Number(found[1]), Number(found[2])]
        : DARK
    root.classList.toggle(`${ROOT}-paper`, isLight(page))
  }

  function marks() {
    readGround()
    root.style.setProperty('--org-mode-lit', force.lit.toFixed(3))
    root.style.setProperty('--org-mode-fold', force.fold.toFixed(3))
    root.style.setProperty(
      '--org-mode-hue',
      (90 + 180 * force.fold * Math.sin(time * 0.04)).toFixed(1),
    )
    root.style.setProperty(
      '--org-mode-split',
      (2.2 * force.fold + 1.6 * force.wild * Math.sin(time * 0.3)).toFixed(2),
    )
  }

  /* ---------- time passes ---------- */

  function reckon() {
    const running = length ? forceAt(arc, length) : PLAIN
    force = state.room
      ? strongest(running, ROOM, ease(roomFor, 0, ROOM_RISE))
      : running
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const gap = now - last
    // while almost nothing is there, a few frames a second are enough
    const waiting = !state.room && force.lit < 0.17 && force.breath === 0
    const rate = waiting ? 12 : pace.look.rate
    if (gap < 1000 / rate - 4) return
    last = now
    if (waiting) pace.settle()
    else if (pace.frame(gap)) field?.fit(pace.look.scale)

    // the arc keeps the clock's time; the movement never takes a long step
    const passed = Math.min(gap, 1000) / 1000
    const dt = Math.min(gap, 90) / 1000
    if (length) arc += passed
    if (state.room) roomFor += passed
    if (length && arc >= length) {
      length = arc = 0
      if (state.room) set({ on: false, passed: true })
      else {
        end(true)
        return
      }
    }
    reckon()
    time += dt * (0.5 + 0.7 * force.wild)
    travel += dt * (0.0035 + 0.006 * force.fold + 0.006 * force.wild)
    const soft = 1 - Math.exp(-dt / 0.9)
    lean.x += (lean.tx - lean.x) * soft
    lean.y += (lean.ty - lean.y) * soft
    show()
    if (!state.room) body?.move(dt, force)
    if (pacer) {
      const b = breathAt(roomFor)
      pacer.style.scale = (0.45 + 0.55 * b).toFixed(4)
    }
    beat += dt
    if (beat >= 0.25) {
      beat = 0
      marks()
    }
  }

  function run() {
    if (frame || document.hidden || state.still) return
    if (!state.on && !state.room) return
    last = performance.now()
    pace.settle()
    frame = requestAnimationFrame(tick)
  }
  function pause() {
    cancelAnimationFrame(frame)
    frame = 0
  }

  // A phone that goes dark after a minute would end every long arc. Refused on some devices, and that is fine.
  async function stayAwake() {
    try {
      if (state.still || lock || document.hidden) return
      const mine = await navigator.wakeLock.request('screen')
      if (!state.on && !state.room) void mine.release()
      else {
        lock = mine
        mine.addEventListener('release', () => (lock = null))
      }
    } catch {
      // not offered here
    }
  }

  /* ---------- in and out ---------- */

  function prepare() {
    if (body) return
    pace = createPace(light.matches ? 1 : 0)
    tries = 0
    build()
    body = createPageBody()
    body.start(!calm.matches)
  }

  /** Begins an arc of so many minutes, or the still picture where less motion is asked for. */
  function begin(minutes: number) {
    if (state.on) return
    prepare()
    const still = calm.matches
    length = still ? 0 : minutes * 60
    arc = 0
    set({ on: true, still, passed: false })
    if (still) force = STILL
    else reckon()
    marks()
    show()
    run()
    void stayAwake()
  }

  /** Ends everything at once: the plain page, as it was. */
  function end(passed = false) {
    if (!state.on && !state.room) return
    if (state.room) closeRoom()
    pause()
    clearTimeout(rebuild)
    length = arc = 0
    force = PLAIN
    body?.stop()
    body = null
    field?.dispose()
    field = null
    ground?.remove()
    ground = null
    for (const name of ['lit', 'fold', 'hue', 'split'])
      root.style.removeProperty(`--${ROOT}-${name}`)
    void lock?.release()
    lock = null
    set({ ...OFF, passed })
  }

  function others(): Array<Element> {
    return [...document.body.children].filter(
      (el) => !el.contains(host) && !el.matches('script, style'),
    )
  }

  function openRoom() {
    if (state.room) return
    back = {
      x: window.scrollX,
      y: window.scrollY,
      focus: document.activeElement,
    }
    prepare()
    roomFor = 0
    others().forEach((el) => el.setAttribute('inert', ''))
    set({ room: true, still: calm.matches, passed: false })
    // only what is there now: a canvas built later in the room must not let the page through
    ;(field?.canvas ?? ground)?.classList.add('org-mode-dusk')
    if (state.still) {
      force = STILL
      roomFor = ROOM_RISE
    } else reckon()
    marks()
    show()
    run()
    void stayAwake()
    // An iPhone has no full screen for a page: there the room fills the window.
    const whole = root as { requestFullscreen?: () => Promise<void> }
    if (!document.fullscreenElement && whole.requestFullscreen)
      whole
        .requestFullscreen()
        .then(() => {
          if (state.room) filled = true
          else void document.exitFullscreen().catch(() => undefined)
        })
        .catch(() => undefined)
  }

  function closeRoom() {
    others().forEach((el) => el.removeAttribute('inert'))
    set({ room: false })
    ;(field?.canvas ?? ground)?.classList.remove('org-mode-dusk')
    if (filled && document.fullscreenElement)
      document
        .exitFullscreen()
        .then(putBack)
        .catch(() => undefined)
    filled = false
    putBack()
    dawn()
  }

  // The page is back at once; the dark of the room lifts from it in four seconds, so that a light page does not burst in.
  function dawn() {
    if (calm.matches || !isLight(page)) return
    const veil = document.createElement('div')
    veil.className = 'org-mode-dawn'
    veil.addEventListener('animationend', () => veil.remove())
    setTimeout(() => veil.remove(), 4500)
    host.append(veil)
  }

  function putBack() {
    window.scrollTo({ left: back.x, top: back.y, behavior: 'instant' })
  }

  /** Back to the page exactly where it was; an arc that is running goes on. */
  function leaveRoom() {
    if (!state.room) return
    if (!state.on) {
      end(state.passed)
    } else {
      closeRoom()
      reckon()
      if (state.still) force = STILL
      body?.gather()
      show()
    }
    const { focus } = back
    if (focus instanceof HTMLElement && focus.isConnected)
      focus.focus({ preventScroll: true })
  }

  /* ---------- what the browser says ---------- */

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      end()
      return
    }
    if (!state.room || event.repeat) return
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (/^(Tab|Shift|Control|Alt|Meta|CapsLock|Fn)$/.test(event.key)) return
    const onButton =
      event.target instanceof Element && event.target.closest('button')
    if (onButton && (event.key === 'Enter' || event.key === ' ')) return
    event.preventDefault()
    event.stopPropagation()
    leaveRoom()
  }
  // In full screen the browser keeps Escape for itself, and this is all the page hears of it.
  const onFull = () => {
    if (document.fullscreenElement || !filled || !state.room) return
    filled = false
    if (document.hidden) leaveRoom()
    else end()
  }
  const onHide = () => {
    if (!state.on && !state.room) return
    if (document.hidden) {
      hiddenAt = Date.now()
      pause()
    } else if (Date.now() - hiddenAt > LONG_AWAY) end()
    else {
      run()
      void stayAwake()
    }
  }
  const onSize = () => {
    if (!field && !ground) return
    field?.fit(pace.look.scale)
    pace.settle()
    body?.gather()
    show()
  }
  const onLean = (event: PointerEvent) => {
    lean.tx = (event.clientX / window.innerWidth) * 2 - 1
    lean.ty = (event.clientY / window.innerHeight) * 2 - 1
  }
  const onCalm = () => end()

  window.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', onSize)
  document.addEventListener('fullscreenchange', onFull)
  document.addEventListener('visibilitychange', onHide)
  document.addEventListener('pointermove', onLean, { passive: true })
  calm.addEventListener('change', onCalm)

  return {
    begin,
    end: () => end(),
    openRoom,
    leaveRoom,
    /** The octagon that follows the slow breath, while it is shown. */
    set pacer(el: HTMLElement | null) {
      pacer = el
    },
    get asksForLessMotion() {
      return calm.matches
    },
    /** Where the arc is, in seconds, and what is there: for the tests and check-mode-light.mjs. */
    get now() {
      return { arc, length, force, level: pace.level, room: state.room }
    },
    jump(seconds: number) {
      if (!length) return
      arc = Math.min(length - 0.01, Math.max(0, seconds))
      reckon()
      marks()
      show()
    },
    dispose() {
      end()
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', onSize)
      document.removeEventListener('fullscreenchange', onFull)
      document.removeEventListener('visibilitychange', onHide)
      document.removeEventListener('pointermove', onLean)
      calm.removeEventListener('change', onCalm)
    },
  }
}
