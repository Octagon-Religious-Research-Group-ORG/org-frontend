import { ANSWER_KEY, keeps } from '#/components/arrival/remember'

/**
 * The three looks. Dark is what everyone meets first; light and classic are choices. Classic is the site as it
 * looked before December 2026, for those who knew it: only the look, with everything the site can do still there.
 */
export const SCHEMES = ['dark', 'light', 'classic'] as const
export type Scheme = (typeof SCHEMES)[number]
export const FIRST_SCHEME: Scheme = 'dark'

export const SCHEME_KEY = 'org-scheme'
const CHANGED = 'org:scheme'

/**
 * Runs in the head, before the first paint, so a visitor who chose another look never sees the dark one flash by.
 * The choice stays on the visitor's own device, and is not read once they have asked the site not to remember. Without a script, or without a choice, blotter.css is dark.
 */
export const SCHEME_SCRIPT = `try{var s=navigator.globalPrivacyControl!==true&&localStorage.getItem('${ANSWER_KEY}')!=='no'&&localStorage.getItem('${SCHEME_KEY}');if(${JSON.stringify(SCHEMES)}.indexOf(s)>=0)document.documentElement.dataset.scheme=s}catch(e){}`

export function currentScheme(): Scheme {
  const { scheme } = document.documentElement.dataset
  return SCHEMES.find((name) => name === scheme) ?? FIRST_SCHEME
}

export function setScheme(scheme: Scheme) {
  document.documentElement.dataset.scheme = scheme
  try {
    if (keeps()) localStorage.setItem(SCHEME_KEY, scheme)
  } catch {
    // Storage refused: the choice lasts until the page is left.
  }
  window.dispatchEvent(new Event(CHANGED))
}

export function onScheme(listener: () => void) {
  window.addEventListener(CHANGED, listener)
  return () => window.removeEventListener(CHANGED, listener)
}
