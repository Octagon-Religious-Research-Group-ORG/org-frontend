/**
 * The arc of the power mode: seconds in, four strengths from 0 to 1 out. Pure numbers, so that the limits can be
 * tested without a browser (arc.test.ts).
 *
 * The coming-up is the same whatever length is chosen: a first light within seconds, the page breathing and the
 * field unfolding within the first minute, the height before the second is over. The length stretches the height
 * and the way down, in which the last thing to come is the first to leave. At the end every strength is 0 and the
 * plain page is back.
 */
export type Force = {
  /** The field behind the page. */
  lit: number
  /** The page breathes. */
  breath: number
  /** The field folds into an eight-fold kaleidoscope. */
  fold: number
  /** The height: the field turns against itself and the page sways. */
  wild: number
}

export const PLAIN: Force = { lit: 0, breath: 0, fold: 0, wild: 0 }

/** The still picture, for a device that asks for less motion. */
export const STILL: Force = { lit: 1, breath: 0, fold: 1, wild: 0 }

/** The quiet room when no arc is running: gentle, and the same for as long as the visitor stays. */
export const ROOM: Force = { lit: 1, breath: 0, fold: 0.8, wild: 0.2 }

/** The lengths a visitor can choose, in minutes. */
export const LENGTHS = [5, 15, 30, 60] as const
export type Length = (typeof LENGTHS)[number]
export const FIRST_LENGTH: Length = 15

/** Seconds until everything is there, for every length. */
export const COMING_UP = 100

/** Seconds in which the quiet room's own light goes, after someone has left it. */
export const EBB = 24

/** From 0 to 1 between two moments, starting and ending without a jolt. */
export function ease(t: number, from: number, to: number): number {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)))
  return x * x * x * (x * (6 * x - 15) + 10)
}

/** `seconds` into an arc of `length` seconds. */
export function forceAt(seconds: number, length: number): Force {
  if (seconds <= 0 || seconds >= length) return PLAIN
  // from 0, when everything is there, to 1 at the end
  const u = Math.max(0, seconds - COMING_UP) / (length - COMING_UP)
  return {
    lit:
      (0.4 * ease(seconds, 0, 8) + 0.6 * ease(seconds, 6, 45)) *
      (1 - ease(u, 0.6, 0.995)),
    breath: ease(seconds, 6, 45) * (1 - ease(u, 0.66, 0.96)),
    fold: ease(seconds, 12, 70) * (1 - ease(u, 0.54, 0.88)),
    wild: ease(seconds, 46, COMING_UP) * (1 - ease(u, 0.46, 0.76)),
  }
}

/** The stronger of two, strength by strength; `share` is how much of `b` is there. */
export function strongest(a: Force, b: Force, share: number): Force {
  return {
    lit: Math.max(a.lit, b.lit * share),
    breath: Math.max(a.breath, b.breath * share),
    fold: Math.max(a.fold, b.fold * share),
    wild: Math.max(a.wild, b.wild * share),
  }
}

/** One slow breath of ten seconds: four in, six out. 0 is empty, 1 is full. */
export function breathAt(seconds: number): number {
  const s = ((seconds % 10) + 10) % 10
  const x = s < 4 ? s / 4 : 1 - (s - 4) / 6
  return 0.5 - 0.5 * Math.cos(Math.PI * x)
}

/**
 * The brightest a point of the field may be, as relative luminance (WCAG). Behind the words it is low enough
 * for ORG's dimmest text to keep its contrast; beside them it stays under 0.1, and a flash needs a change of
 * 0.1. The quiet room has no words, and is held by its slowness as well (check-mode-light.mjs).
 */
export const CEILING = { words: 0.018, page: 0.09, room: 0.2 }

/**
 * On a light page the field is ink on paper instead of light in the dark: here is the darkest a point of it may
 * be, dark words on it keeping their contrast, and a quick hand not making a large area change by a tenth.
 */
export const PAPER = { words: 0.76, page: 0.7 }
