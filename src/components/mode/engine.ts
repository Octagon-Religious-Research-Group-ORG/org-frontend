import { EBB, PLAIN, ROOM, STILL, breathAt, ease, forceAt, strongest } from './arc'
import type { Force } from './arc'
import { createField, isLight } from './field'
import type { Field, Look } from './field'
import { createHand } from './hand'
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
  /** How the last arc ended: by itself, or early because the visitor ended it. */
  ended: 'passed' | 'early' | null
}

const OFF: ModeState = { on: false, room: false, still: false, ended: null }
const ROOT = 'org-mode'
/** Seconds in which the quiet room's light comes up. */
const ROOM_RISE = 12
/**
 * Seconds in which the page goes into the room's dark, and in which it comes back. A light page has more light to
 * lose, and would otherwise be put out like a lamp and burst in again.
 */
const AWAY = { light: 34, dark: 8 }
const BACK = { light: 16, dark: 9 }
/** Seconds in which the room's brighter light sinks to what words can be read on. */
const SINK = { light: 15, dark: 5 }
/** Behind a light page the field comes back only after that, in so many seconds. */
const AFTER = 8
/**
 * Seconds in which the field fades from behind a light page after an early end. The mode is over at once and nothing
 * moves any more; only the last picture takes its time, because its going is a large change of light.
 */
const FADE = 9
/** Someone who comes back after this long meets the plain page. */
const LONG_AWAY = 30 * 60 * 1000
/** The site's dark ground; the quiet room is always dark. */
const DARK: Look['ground'] = [11, 13, 18]
/** The screen's own curve: with it the light changes by the same amount every second. */
const EVEN = 1 / 2.2

/** How much of the room's field lies over a light page that is `there` from 0 to 1, for an even change of light. */
function laid(there: number) {
  // the page's light and the field's, as the screen counts them
  const page = 0.945
  const sky = 0.3
  const now = sky ** 2.2 + (page ** 2.2 - sky ** 2.2) * there
  return (page - now ** EVEN) / (page - sky)
}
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
  const hand = createHand()
  let gone = 0 // how far the page has gone into the room's dark, 0 to 1
  let out = Infinity // seconds since the room was left
  let had = 0 // how much of the room's own light was there then
  let bare = 0 // how much of the page's own ground has given way to the field, 0 to 1
  let since = Infinity // seconds since a light page was wholly back
  let fading = 0 // how much of the last picture is left after an early end, 1 to 0
  let held: Force = PLAIN // what that picture was drawn with
  let edges: Record<string, number> = {} // the page's own colours at that moment
  let quiet: Look['words'] = null // and where the words stood in it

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
    const there = state.on || state.room || fading > 0
    root.classList.toggle(ROOT, there)
    if (!there) root.classList.remove(`${ROOT}-paper`)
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
    const over = isLight(page) && (state.room || gone > 0)
    const words =
      state.room || over ? null : fading ? quiet : (body?.words ?? null)
    const sinking = SINK[isLight(page) ? 'light' : 'dark']
    const room = Math.max(
      state.room ? ease(roomFor, 0, ROOM_RISE) : 0,
      had * (1 - ease(out, 0, sinking)),
    )
    const under = state.room || over ? DARK : page
    field?.draw({
      force,
      time,
      travel,
      room,
      hand: hand.look,
      words,
      ground: under,
    })
    if (ground) ground.style.opacity = String(force.lit)
    cover(over)
  }

  // A dark page fades from in front of the field, which goes on behind it all the while. Over a light page the
  // field itself, in its own dark, is laid and lifted.
  function cover(over: boolean) {
    const sky = field?.canvas ?? ground
    sky?.classList.toggle('org-mode-over', over)
    if (over) sky?.style.setProperty('opacity', String(laid(1 - gone)))
    else if (field) sky?.style.removeProperty('opacity')
    for (const el of others())
      if (over || gone === 0) el.style.removeProperty('opacity')
      else el.style.opacity = String((1 - gone) ** EVEN)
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
    root.style.setProperty('--org-mode-lit', bare.toFixed(3))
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
    force = strongest(running, ROOM, share())
    if (!state.room && gone === 0 && since < AFTER)
      force = { ...force, lit: force.lit * ease(since, 0, AFTER) }
  }

  /** How much of the quiet room's own light is there: it comes in the room, and ebbs after it. */
  function share() {
    return Math.max(
      state.room ? ease(roomFor, 0, ROOM_RISE) : 0,
      had * (1 - ease(out, 0, EBB)),
    )
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const gap = now - last
    if (gap < 1000 / pace.look.rate - 4) return
    last = now
    if (pace.frame(gap)) field?.fit(pace.look.scale)

    if (fading) {
      const less = fading - Math.min(gap, 1000) / 1000 / FADE
      if (less < 0.001) {
        end('early')
        return
      }
      fading = less
      bare = held.lit * fading
      force = { ...held, lit: bare }
      show()
      body?.move(Math.min(gap, 90) / 1000, PLAIN)
      // the page's coloured edges and shadows go with the picture
      for (const [name, was] of Object.entries(edges))
        root.style.setProperty(name, (was * fading).toFixed(3))
      return
    }

    // the arc keeps the clock's time; the movement never takes a long step
    const passed = Math.min(gap, 1000) / 1000
    const dt = Math.min(gap, 90) / 1000
    if (length) arc += passed
    if (state.room) roomFor += passed
    out += passed
    const kind = isLight(page) ? 'light' : 'dark'
    since += passed
    if (state.room) gone = Math.min(1, gone + passed / AWAY[kind])
    else if (gone > 0) {
      gone = Math.max(0, gone - passed / BACK[kind])
      if (gone === 0 && kind === 'light') since = 0
    }
    // The arc is over: in the quiet room its gentle light stays, and after the room it ebbs before the end.
    if (length && arc >= length) {
      length = arc = 0
      if (state.room) set({ on: false, ended: 'passed' })
    }
    if (!length && !state.room && out >= EBB) {
      end('passed')
      return
    }
    reckon()
    time += dt * (0.5 + 0.7 * force.wild)
    travel += dt * (0.0035 + 0.006 * force.fold + 0.006 * force.wild)
    hand.step(dt)
    // While the field lies over a light page there is none behind it, and the page's own ground comes back, slowly.
    const due = kind === 'light' && (state.room || gone > 0) ? 0 : force.lit
    bare += Math.min(0.12 * passed, Math.max(-0.12 * passed, due - bare))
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
    if (!state.on && !state.room && !fading) return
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
    fading = 0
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
    out = Infinity
    had = 0
    set({ on: true, still, ended: null })
    if (still) force = STILL
    else reckon()
    bare = force.lit
    marks()
    show()
    run()
    void stayAwake()
  }

  /** Ends everything at once: the plain page, as it was. */
  function end(how: ModeState['ended'] = null) {
    if (!state.on && !state.room && !fading) return
    fading = 0
    if (state.room) closeRoom()
    lift()
    gone = bare = 0
    cover(false)
    out = since = Infinity
    had = 0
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
    set({ ...OFF, ended: how })
  }

  /** The visitor ends it. True when something was running that had not come down yet. */
  function stop(): boolean {
    const early = length > 0
    if (early && !state.room && gone === 0 && isLight(page) && bare > 0) {
      length = arc = 0
      held = { ...force, lit: bare }
      quiet = body?.words ?? null
      edges = Object.fromEntries(
        ['lit', 'fold', 'split'].map((name) => [
          `--${ROOT}-${name}`,
          parseFloat(root.style.getPropertyValue(`--${ROOT}-${name}`)) || 0,
        ]),
      )
      fading = 1
      void lock?.release()
      lock = null
      set({ ...OFF, ended: 'early' })
      run()
      return true
    }
    end(early ? 'early' : state.still ? null : 'passed')
    return early
  }

  function others(): Array<HTMLElement> {
    return [...document.body.children].filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        !el.contains(host) &&
        !el.matches('script, style'),
    )
  }

  /** Opens the quiet room. With nothing running an arc begins too, so that leaving the room is not the end of it. */
  function openRoom(minutes: number) {
    if (state.room) return
    back = {
      x: window.scrollX,
      y: window.scrollY,
      focus: document.activeElement,
    }
    if (!state.on && !calm.matches) begin(minutes)
    prepare()
    roomFor = 0
    others().forEach((el) => el.setAttribute('inert', ''))
    set({ room: true, still: calm.matches, ended: null })
    if (state.still) {
      force = STILL
      roomFor = ROOM_RISE
      gone = 1
      bare = 1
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
    had = share()
    out = 0
    set({ room: false })
    if (filled && document.fullscreenElement)
      document
        .exitFullscreen()
        .then(putBack)
        .catch(() => undefined)
    filled = false
    putBack()
  }

  // Ended in the dark of the room: the page is there at once, and the dark lifts from it as evenly as it does for
  // someone who walks out. A veil of its own, because the mode itself leaves nothing running.
  function lift() {
    if (calm.matches || gone === 0) return
    const seconds = isLight(page) ? BACK.light : BACK.dark
    const veil = document.createElement('div')
    veil.className = 'org-mode-dawn'
    // the last picture, no longer moving: a plain dark in its place would put its light out all at once
    show()
    const picture = document.createElement('canvas')
    picture.width = 640
    picture.height = Math.round((640 * window.innerHeight) / window.innerWidth)
    const pen = field && picture.getContext('2d')
    if (field) pen?.drawImage(field.canvas, 0, 0, picture.width, picture.height)
    veil.addEventListener('animationend', () => veil.remove())
    setTimeout(() => veil.remove(), seconds * 1000 + 500)
    // read by the veil, and by the window that opens over it (mode.css)
    const { style } = host.parentElement ?? host
    style.setProperty('--org-mode-lift', `${seconds}s`)
    style.setProperty(
      '--org-mode-last',
      pen ? `url(${picture.toDataURL('image/jpeg', 0.8)})` : 'none',
    )
    style.setProperty('--org-mode-from', `${(gone - 1) * seconds}s`)
    host.append(veil)
  }

  function putBack() {
    window.scrollTo({ left: back.x, top: back.y, behavior: 'instant' })
  }

  /** Back to the page exactly where it was. What is running goes on from where it is, and comes down by itself. */
  function leaveRoom() {
    if (!state.room) return
    if (state.still && !state.on) end()
    else {
      if (state.still) gone = 0
      else set({ on: true, ended: null })
      closeRoom()
      if (state.still) force = STILL
      else reckon()
      marks()
      body?.gather()
      show()
      run()
    }
    const { focus } = back
    if (focus instanceof HTMLElement && focus.isConnected)
      focus.focus({ preventScroll: true })
  }

  /* ---------- what the browser says ---------- */

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      // the same press must not close the window that opens now
      if (stop()) event.preventDefault()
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
  // In full screen the browser keeps Escape for itself, and this is all the page hears of it. On a phone there is no
  // Escape: there it was the way back, and the way back goes on.
  const onFull = () => {
    if (document.fullscreenElement || !filled || !state.room) return
    filled = false
    if (document.hidden || light.matches) leaveRoom()
    else stop()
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
  const onHand = (event: PointerEvent) =>
    hand.to(
      event.clientX,
      event.clientY,
      window.innerWidth,
      window.innerHeight,
    )
  // A finger that scrolls the page sends no pointer events, only touches: the field feels it all the same.
  const onFinger = (event: TouchEvent) => {
    const { clientX, clientY } = event.touches[0]
    hand.to(clientX, clientY, window.innerWidth, window.innerHeight)
  }
  const onLift = () => hand.lift()
  const onCalm = () => end()

  window.addEventListener('keydown', onKey, true)
  window.addEventListener('resize', onSize)
  document.addEventListener('fullscreenchange', onFull)
  document.addEventListener('visibilitychange', onHide)
  document.addEventListener('pointermove', onHand, { passive: true })
  document.addEventListener('touchstart', onFinger, { passive: true })
  document.addEventListener('touchmove', onFinger, { passive: true })
  document.addEventListener('touchend', onLift)
  document.addEventListener('touchcancel', onLift)
  root.addEventListener('pointerleave', onLift)
  calm.addEventListener('change', onCalm)

  return {
    begin,
    /** The octagon: ends everything at once. */
    end: () => void stop(),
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
      return {
        arc,
        length,
        force,
        level: pace.level,
        room: state.room,
        touch: hand.look.touch,
      }
    },
    jump(seconds: number) {
      if (!length) return
      arc = Math.min(length - 0.01, Math.max(0, seconds))
      reckon()
      bare = force.lit
      marks()
      show()
    },
    dispose() {
      end()
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', onSize)
      document.removeEventListener('fullscreenchange', onFull)
      document.removeEventListener('visibilitychange', onHide)
      document.removeEventListener('pointermove', onHand)
      document.removeEventListener('touchstart', onFinger)
      document.removeEventListener('touchmove', onFinger)
      document.removeEventListener('touchend', onLift)
      document.removeEventListener('touchcancel', onLift)
      root.removeEventListener('pointerleave', onLift)
      calm.removeEventListener('change', onCalm)
    },
  }
}
