/**
 * What this site keeps on a visitor's device: one list, and one answer that every keeping obeys. The card behind the
 * cookie (RememberCard.tsx) shows the list; remember.test.ts reads the source and fails when something is kept that
 * the list does not name. Whatever keeps something new asks keeps() first, and is named here.
 */
export const ANSWER_KEY = 'org-remember'
export const WELCOME_KEY = 'org-welcome'
const CHANGED = 'org:remember'

type Store = 'local' | 'session'

export interface Kept {
  /** The real name in the browser's storage. One that ends in * stands for all that begin so. */
  key: string
  store: Store
  name: string
  text: string
  /** The kept word is short and plain enough to show. */
  shown?: boolean
  /** Left alone when a page is left after "no". See the text of the item itself. */
  brief?: boolean
  /** A visitor's own unfinished work: the button clears it, but no page does so in passing. */
  work?: boolean
}

export const KEPT: ReadonlyArray<Kept> = [
  {
    key: 'org-scheme',
    store: 'local',
    name: 'The look you chose',
    text: 'Dark, light or classic, so the next page opens in it.',
    shown: true,
  },
  {
    key: WELCOME_KEY,
    store: 'local',
    name: 'That you have been welcomed',
    text: 'So the welcome opens by itself only once.',
    shown: true,
  },
  {
    key: 'org-offerings-cart-token',
    store: 'local',
    name: 'The number of your offerings docket',
    text: 'The docket itself is on ORG’s server, and this number is how you get yours back without an account. ORG’s server gives one on the first visit. After “no” it gives one only when you put something in the docket, and the number is gone when you leave the page.',
  },
  {
    key: 'org-calendar-door',
    store: 'session',
    name: 'A note already shown',
    text: 'That the note about the calendar has been shown on this visit. Kept in this tab, until it closes.',
    shown: true,
  },
  {
    key: 'tsr-scroll-restoration-v1_3',
    store: 'session',
    name: 'Your place on each page',
    text: 'How far down you were, so that going back brings you to the same line. Kept in this tab, until it closes.',
  },
  {
    key: 'tanstack_router_reload:*',
    store: 'session',
    name: 'That a page was fetched twice',
    text: 'Kept only when part of a page did not arrive, so that the site tries once more and not for ever. It is kept after “no” as well, in this tab, until it closes.',
    brief: true,
  },
  {
    key: 'org-members-guest',
    store: 'local',
    name: 'That you came in as a guest',
    text: 'So the Members Community opens without asking again. After “no” it is gone when you leave the page.',
  },
  {
    key: 'org-get-started-hidden',
    store: 'local',
    name: 'That you put the first steps away',
    text: 'The short list a new member is shown. After “no” it comes back when you leave the page.',
  },
  {
    key: 'org-members-join-draft',
    store: 'session',
    name: 'Your unfinished member page',
    text: 'What you have typed into the form for joining, so that signing in again does not lose it. Kept in this tab only, for a day at most, and never the contacts meant for the admins alone. The button clears it. If you go on writing after “no” it is kept again, in this tab, until you finish or close it.',
    work: true,
  },
  {
    key: 'org-members',
    store: 'local',
    name: 'From an early Join page',
    text: 'In the summer of 2026 the first Join page kept what was typed into it here, on the device. Nothing writes or reads it any more.',
  },
  {
    key: 'org-current-user',
    store: 'local',
    name: 'From the same early Join page',
    text: 'Who was using it. Nothing writes or reads it any more.',
  },
  {
    key: 'org-beliefs-*',
    store: 'local',
    name: 'From the same early Join page',
    text: 'Beliefs written there. Nothing writes or reads them any more.',
  },
]

const area = (store: Store) =>
  store === 'session' ? window.sessionStorage : window.localStorage

const names = (item: Kept) => {
  const store = area(item.store)
  if (!item.key.endsWith('*'))
    return store.getItem(item.key) === null ? [] : [item.key]
  const stem = item.key.slice(0, -1)
  return Object.keys(store).filter((name) => name.startsWith(stem))
}

/** The browser's own signal, Global Privacy Control, is the same answer as the button's. */
export const hasSignal = () =>
  (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl ===
  true

/** May the site keep anything on this device now? */
export function keeps(): boolean {
  try {
    return !hasSignal() && localStorage.getItem(ANSWER_KEY) !== 'no'
  } catch {
    return false
  }
}

/** What is kept under a listed name now: the word itself where it may be shown, or only that something is there. */
export function keptNow(item: Kept): string {
  try {
    const found = names(item)
    if (!found.length) return 'nothing'
    if (item.shown)
      return `“${area(item.store).getItem(item.key)?.slice(0, 20)}”`
    return 'something is kept'
  } catch {
    return 'nothing'
  }
}

export function clearKept({
  leaving = false,
  passing = leaving,
}: { leaving?: boolean; passing?: boolean } = {}) {
  for (const item of KEPT) {
    if (leaving && item.brief) continue
    if (passing && item.work) continue
    try {
      names(item).forEach((name) => area(item.store).removeItem(name))
    } catch {
      // Storage refused: then nothing was kept either.
    }
  }
}

export function setAnswer(remember: boolean) {
  try {
    if (remember) localStorage.removeItem(ANSWER_KEY)
    else {
      clearKept()
      localStorage.setItem(ANSWER_KEY, 'no')
    }
  } catch {
    // Storage refused: nothing is kept, whatever the answer.
  }
  window.dispatchEvent(new Event(CHANGED))
}

export function onAnswer(listener: () => void) {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}

/**
 * Holds the site to the answer. The router writes a reader's place as a page is left, and has no switch for it: it
 * began listening before this does, so what it wrote is cleared in the same moment.
 */
export function holdToAnswer() {
  if (!keeps()) {
    clearKept({ passing: true })
    // with the signal not even the answer is kept
    try {
      if (hasSignal()) localStorage.removeItem(ANSWER_KEY)
    } catch {
      // Storage refused.
    }
  }
  const leave = () => {
    if (!keeps()) clearKept({ leaving: true })
  }
  window.addEventListener('pagehide', leave)
  return () => window.removeEventListener('pagehide', leave)
}

/** Has the welcome been seen? With nothing kept, it is offered on the first page of a visit and not again. */
export function welcomeSeen(): boolean {
  try {
    if (keeps()) return localStorage.getItem(WELCOME_KEY) === 'seen'
  } catch {
    // Storage refused: as with nothing kept.
  }
  const [entry] = performance.getEntriesByType('navigation')
  const typed =
    (entry as PerformanceNavigationTiming | undefined)?.type ?? 'navigate'
  return (
    typed !== 'navigate' ||
    document.referrer.startsWith(`${window.location.origin}/`)
  )
}

export function markWelcomed() {
  if (!keeps()) return
  try {
    localStorage.setItem(WELCOME_KEY, 'seen')
  } catch {
    // Storage refused: it is offered again another time.
  }
}
