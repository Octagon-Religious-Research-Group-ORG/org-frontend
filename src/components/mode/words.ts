/**
 * The words around the power mode, in one place. ORG may change any of them, the name first of all: `name` heads
 * the card, and `offer` and `end` are what the octagon is called for a screen reader.
 *
 * The content system has no page for them: its page names are fixed in the back end (org-backend, src/content).
 */
export const WORDS = {
  name: 'Power mode',
  nameLong:
    'A DMT-like experience, made only of light on your screen. No sound, and nothing to take.',
  offer:
    'Power mode and quiet room: a DMT-like experience, made only of light on your screen',
  end: 'End the power mode',
  room: 'Quiet room',

  /** In the quiet room, for a while. There any key leaves, and so does a tap; on the page only Escape or the octagon. */
  roomHint:
    'Press any key to exit, or tap. The page is where you left it, and the mode goes on there and comes down by itself. Escape ends it.',

  /** While it runs, for a few seconds. */
  begun:
    'It has begun, and is fully here in under two minutes. Move the pointer or a finger through it. Escape or the octagon ends it at once.',
  /** On the page again after the quiet room. */
  goesOn:
    'It goes on here, and comes down by itself. Escape or the octagon ends it at once.',
  still:
    'A still picture, because your device asks for less motion. Escape or the octagon takes it away.',
  /** After it has come down by itself. */
  passed: 'It has passed. This is the plain page again. Take your time.',

  /** The window after someone has ended it early. */
  early: {
    title: 'Real life has no such button',
    text: 'One press, and the plain page is back; a real journey does not end that way. So set, setting, intention and preparation matter. Plan the time and the support beforehand, as you would for a doctor’s appointment or a road trip, and don’t go it alone.',
    close: 'Back to the page',
  },
} as const
