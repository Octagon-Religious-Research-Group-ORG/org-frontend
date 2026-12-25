export type Scheme = 'light' | 'dark'

export const SCHEME_KEY = 'org-scheme'

/**
 * Runs in the head, before the first paint, so a visitor who chose the dark look never sees the light one
 * flash by. Light is what everyone meets first; the choice stays on the visitor's own device.
 */
export const SCHEME_SCRIPT = `try{if(localStorage.getItem('${SCHEME_KEY}')==='dark')document.documentElement.dataset.scheme='dark'}catch(e){}`

export function currentScheme(): Scheme {
  return document.documentElement.dataset.scheme === 'dark' ? 'dark' : 'light'
}

export function setScheme(scheme: Scheme) {
  document.documentElement.dataset.scheme = scheme
  try {
    localStorage.setItem(SCHEME_KEY, scheme)
  } catch {
    // Storage refused: the choice lasts until the page is left.
  }
}
