import { ARTICLES } from '#/lib/about-content'

const lead = (id: string) => ARTICLES.find((a) => a.id === id)?.lead ?? ''

/** The welcome, the foot and the card. What the welcome says of ORG is ORG's own, from the About page. */
export const WELCOME = {
  title: 'Welcome to ORG',
  says: [lead('article-2'), lead('article-3')],
  source: 'From About Us',
  look: 'Choose how it looks. You can change it at any time.',
  enter: 'Enter',
  again:
    'The way to ORG’s other pages is at the foot of every page, and Welcome there opens this again.',
}

/** The three places, by the same names on each of them. */
export const PLACES = [
  {
    name: 'orgspirituality.org',
    note: 'ORG’s own site.',
    href: null,
  },
  {
    name: 'ORG on GitHub',
    note: 'ORG’s calendar, and the record of what changes on its sites.',
    href: 'https://octagon-religious-research-group-org.github.io/',
  },
  {
    name: 'The dApp preview',
    note: 'Christopher’s lab, trying things out. It is not ORG’s site.',
    href: 'https://drasticstatic.github.io/O-R-G-dapp-public-preview/',
  },
] as const

export const FOOT = {
  places: 'Where you are, and ORG’s other pages',
  here: 'You are here',
  welcome: 'Welcome',
}

export const CARD = {
  title: 'What this site remembers',
  lead: 'What this site’s own pages keep on this device, in this browser’s storage, by the names it has there.',
  now: 'On this device now:',
  answer: {
    name: 'Your answer',
    text: 'Kept only if you ask this site not to remember: the one word “no”.',
  },
  signIn: {
    title: 'Kept by the sign-in service',
    text: 'ORG’s member sign-in is run by a company called Clerk, from clerk.orgspirituality.org. It loads on every page, and whether you sign in or not it keeps its settings in this browser’s storage (__clerk_environment) and sets a few cookies (__client, __client_uat, and two of its host’s, __cf_bm and _cfuvid). While you are signed in, they are what keeps you signed in. The button below does not clear them: signing out ends your sign-in, and your browser’s own settings clear the rest.',
  },
  sent: {
    title: 'What goes elsewhere',
    items: [
      'ORG’s own server, at herokuapp.com, sends the words of the pages and the offerings. What you put in a docket, in your member profile or in an order goes there.',
      'In the Members Community, what you write, vote and comment goes there too. When you come in as a guest, that visit is recorded there, with the internet address it came from.',
      'The sign-in service is asked on every page whether someone is signed in. What you type to sign in goes there.',
    ],
    none: 'This site’s own code counts no visits and has no advertising.',
  },
  ask: 'Ask this site not to remember',
  asked:
    'Done. This site has cleared its own list above and now keeps only your answer. Every visit starts in the dark look, and the welcome is offered once a visit.',
  standing:
    'This site has been asked not to remember. It keeps only your answer.',
  undo: 'Let this site remember again',
  undone: 'This site remembers again.',
  signal:
    'This browser sends the Global Privacy Control signal. This site takes that as the same answer: it has cleared its own list above and keeps nothing of it, not even the answer.',
  close: 'Close',
}

export const WAYS = {
  page: { up: 'Back to the top', down: 'To the foot of the page' },
  card: { up: 'To the top of this card', down: 'To the foot of this card' },
}
