import type { Force } from './arc'
import type { Words } from './field'

/**
 * The page's own part in the mode: its pieces breathe, and at the height they sway, a few pixels over many seconds.
 * Whatever the reader points at, or has the keyboard in, comes to rest, and so does everything while a window is
 * open over the page. The menu at the top never moves. Only `scale`, `rotate` and `translate` are touched, which
 * no component of the site sets, and `rest()` takes them away again.
 */
const LEFT_OUT =
  'script, style, template, noscript, canvas, dialog, [role="dialog"], [hidden], [aria-hidden="true"]'
const OPEN_WINDOW =
  'dialog[open], [role="dialog"]:not([data-org-mode]), [role="alertdialog"]'
/** Marks the page's own opaque ground, which mode.css lets the field shine through. */
export const GROUND = 'data-org-mode-ground'
/** Marks a still picture laid over the whole window behind the words: it gives way to the field. */
export const BACKDROP = 'data-org-mode-backdrop'

type Piece = {
  el: HTMLElement
  x: number
  y: number
  tx: number
  ty: number
  calm: number
}

const HOME = 'scale 2s ease, rotate 2s ease, translate 2s ease'

/** The largest movement at the height: degrees, pixels, and a part of the size. */
export const MOST = { turn: 0.5, drift: 5, size: 0.012 }

export type PageBody = ReturnType<typeof createPageBody>

export function createPageBody() {
  let pieces: Array<Piece> = []
  const seen = new Set<Piece>()
  let pointed: Element | null = null
  let blocked = false
  let clock = 0
  let words: Words | null = null
  let moving = false
  let pending: ReturnType<typeof setTimeout> | undefined

  const watch = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const piece = pieces.find((p) => p.el === entry.target)
        if (!piece) continue
        if (entry.isIntersecting) {
          seen.add(piece)
          measure(piece)
        } else {
          seen.delete(piece)
          still(piece)
        }
      }
    },
    { rootMargin: '10% 0px' },
  )

  // A new page, new words on it, or a window opening: look again. Movement itself only touches styles.
  const changes = new MutationObserver((records) => {
    if (records.every((r) => (r.target as Element).closest('[data-org-mode]')))
      return
    if (isBlocked()) seen.forEach(still)
    clearTimeout(pending)
    pending = setTimeout(gather, 120)
  })

  function isBlocked() {
    blocked = document.querySelector(OPEN_WINDOW) !== null
    return blocked
  }

  function measure(piece: Piece) {
    const box = piece.el.getBoundingClientRect()
    piece.x = box.left + box.width / 2 - piece.tx
    piece.y = box.top + box.height / 2 + window.scrollY - piece.ty
  }

  // Back to its place in two seconds: at the height the edge of a bright piece is some pixels away from it, and going
  // back at once would be a jump of light.
  function still(piece: Piece) {
    const { style } = piece.el
    if (style.willChange) {
      style.transition = HOME
      setTimeout(() => {
        if (style.transition && !style.willChange)
          style.removeProperty('transition')
      }, 2100)
    }
    for (const name of ['scale', 'rotate', 'translate', 'will-change'])
      piece.el.style.removeProperty(name)
    piece.tx = piece.ty = 0
  }

  // Pieces no taller than about half the window, and never one inside another. A sheet with its own perforations
  // laid over it (the home page's grid) stays one piece, so that the lines keep their place on the pictures.
  function take(el: Element, into: Array<Piece>) {
    if (!(el instanceof HTMLElement) || el.matches(LEFT_OUT)) return
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    if (!box.width || !box.height || style.display === 'inline') return
    if (style.position === 'fixed' || style.position === 'sticky') return
    const inside = [...el.children].filter(
      (c) => getComputedStyle(c).display !== 'inline',
    )
    const sheet = inside.some(
      (c) =>
        c.getAttribute('aria-hidden') === 'true' &&
        getComputedStyle(c).position === 'absolute',
    )
    if (box.height > window.innerHeight * 0.5 && inside.length && !sheet)
      inside.forEach((c) => take(c, into))
    else into.push({ el, x: 0, y: 0, tx: 0, ty: 0, calm: 0 })
  }

  function gather() {
    clearTimeout(pending)
    pieces.forEach(still)
    watch.disconnect()
    seen.clear()
    pieces = []
    const main = document.querySelector('main')
    markGround(main)
    markBackdrops(main)
    words = null
    if (!main) return
    if (moving) {
      ;[...main.children].forEach((c) => take(c, pieces))
      pieces.forEach((p) => watch.observe(p.el))
    }
    isBlocked()
    // running words get a darker column of the field; a sheet of pictures does not need one
    const box = main.getBoundingClientRect()
    const { paddingLeft, paddingRight } = getComputedStyle(main)
    if (main.querySelector('p, li, form, table'))
      words = {
        left: box.left + (parseFloat(paddingLeft) || 0) - 16,
        right: box.right - (parseFloat(paddingRight) || 0) + 16,
      }
  }

  function markBackdrops(main: Element | null) {
    for (const el of main?.parentElement?.children ?? []) {
      if (el.getAttribute('aria-hidden') !== 'true') continue
      const { position, pointerEvents } = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      if (
        /fixed|absolute/.test(position) &&
        pointerEvents === 'none' &&
        box.width >= window.innerWidth * 0.95 &&
        box.height >= window.innerHeight * 0.95
      )
        el.setAttribute(BACKDROP, '')
    }
  }

  // Whatever holds the page and has a ground of its own, from the main part outward
  function markGround(main: Element | null) {
    let el: Element | null = main
    while (el && el !== document.documentElement) {
      if (!el.hasAttribute(GROUND)) {
        const { backgroundColor } = getComputedStyle(el)
        if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(backgroundColor))
          el.setAttribute(GROUND, '')
      }
      el = el.parentElement
    }
  }

  const onPoint = (event: PointerEvent) => {
    pointed = event.target instanceof Element ? event.target : null
  }

  return {
    get words() {
      return words
    },
    /** `moves` is false for the still picture: the field shows, and nothing on the page is touched. */
    start(moves: boolean) {
      moving = moves
      clock = 0
      gather()
      changes.observe(document.body, { childList: true, subtree: true })
      document.addEventListener('pointermove', onPoint, { passive: true })
      document.addEventListener('pointerdown', onPoint, { passive: true })
    },
    gather,
    move(dt: number, { breath, wild }: Force) {
      clock += dt
      if (blocked || (!breath && !wild)) return
      const midX = window.innerWidth / 2
      const midY = window.innerHeight / 2
      const active = document.activeElement
      const keyed = active === document.body ? null : active
      const soft = 1 - Math.exp(-dt / 0.6)
      seen.forEach((p) => {
        const quiet =
          p.el.contains(pointed) || (keyed !== null && p.el.contains(keyed))
        p.calm += ((quiet ? 0 : 1) - p.calm) * soft
        const x = p.x - midX
        const y = p.y - window.scrollY - midY
        const far = Math.hypot(x, y) / window.innerHeight
        const b = breath * p.calm
        const w = wild * p.calm
        // one breath in ten seconds, travelling from the middle outward
        const swell = Math.sin(clock * 0.628 - far * 1.5)
        const turn =
          (MOST.turn * 0.15 * b + MOST.turn * 0.85 * w) *
          Math.sin(clock * 0.21 - far * 1.3)
        const drift = MOST.drift * w
        const size = 1 + MOST.size * b * swell
        p.tx = drift * Math.sin(clock * 0.29 + y / 300) + x * 0.006 * b * swell
        p.ty = drift * Math.cos(clock * 0.23 + x / 400) * 0.6
        if (p.el.style.transition) p.el.style.removeProperty('transition')
        p.el.style.willChange = 'scale, rotate, translate'
        p.el.style.scale = size.toFixed(5)
        p.el.style.rotate = `${turn.toFixed(4)}deg`
        p.el.style.translate = `${p.tx.toFixed(2)}px ${p.ty.toFixed(2)}px`
      })
    },
    stop() {
      clearTimeout(pending)
      changes.disconnect()
      watch.disconnect()
      document.removeEventListener('pointermove', onPoint)
      document.removeEventListener('pointerdown', onPoint)
      pieces.forEach(still)
      pieces = []
      seen.clear()
      for (const name of [GROUND, BACKDROP])
        document
          .querySelectorAll(`[${name}]`)
          .forEach((el) => el.removeAttribute(name))
    },
  }
}
