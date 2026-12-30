// Measures the power mode and the quiet room in a real browser. Serve a build first, then:
//   npm run build && npm run preview:test
//   node src/components/mode/check-mode-light.mjs            about five minutes
//   node src/components/mode/check-mode-light.mjs --room     only the quiet room and the ways out, one minute
//   LOOK=light (or classic) node ...                         in another look than the dark one everyone meets first
//   node src/components/mode/check-mode-light.mjs --real     also lives through the shortest arc once
// CHROMIUM=/path/to/the/browser if Playwright's own is not installed. Exit 1 if anything is over its limit.
//
//   field     the field alone, over the whole arc: no point beside the words passes a relative luminance of 0.1, and
//             behind the words none passes 0.03. A flash (WCAG 2.3.1) needs a change of 0.1.
//   window    everything the browser draws, frame by frame, on the page and in the quiet room: never more than three
//             flashes a second in any block, and no large area (a 48th of the window) changes by 0.1 within a second.
//             Also while a hand is drawn through the field as fast as it can be, and on the way out of the room.
//   hand      the field answers the pointer, and a finger.
//   words     the contrast of every word in the window against what is really behind it: 4.5:1, large words 3:1.
//   ways out  Escape, the button, a key in the quiet room; nothing left behind; the same place on the page.
//   calm      reduced motion: one still picture. Lost graphics: the field comes back.
import { writeFileSync } from 'node:fs'
import process from 'node:process'
import { chromium } from '@playwright/test'

const base = process.env.BASE || 'http://127.0.0.1:50074'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-angle=metal', '--enable-gpu'],
})
const short = process.argv.includes('--room')
let bad = 0
const say = (ok, what) => {
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
// words.ts
const OFFER = 'Power mode and quiet room: a DMT-like experience, made only of light on your screen'
const END = 'End the power mode'
const EARLY = 'Real life has no such button'
const LOOK = process.env.LOOK || 'dark'
console.log(`the ${LOOK} look`)
const PAGES = ['/', '/community', '/beliefs', '/about', '/research', '/legal', '/join', '/offerings', '/infrastructure', '/gifts-contributions']

async function open(path, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, ...options })
  // the welcome of a first visit is not what is measured
  await page.addInitScript(() => localStorage.setItem('org-welcome', 'seen'))
  if (LOOK !== 'dark') await page.addInitScript((look) => localStorage.setItem('org-scheme', look), LOOK)
  page.on('pageerror', (e) => say(false, `${path}: script error: ${e.message}`))
  await page.goto(base + path, { waitUntil: 'load' })
  await page.getByRole('button', { name: OFFER }).waitFor()
  await page.waitForTimeout(path === '/' ? 4200 : 900)
  return page
}
async function begin(page, minutes = 5) {
  await page.getByRole('button', { name: OFFER }).click()
  const choice = page.getByRole('radio', { name: String(minutes), exact: true })
  if (await choice.count()) await choice.check()
  await page.getByRole('button', { name: /^(Begin|Show the still)/ }).click()
}
const early = (page) => page.getByRole('dialog', { name: EARLY })
/** Ends it as someone would, reads the window that opens, and closes that too. */
async function stop(page, how = () => page.keyboard.press('Escape')) {
  await how()
  await early(page).waitFor()
  await early(page).getByRole('button').click()
  await early(page).waitFor({ state: 'hidden' })
  // on a light page the last picture fades for nine seconds more; nothing in it moves
  await page.waitForFunction(() => !document.documentElement.classList.contains('org-mode'))
}
const jump = (page, s) => page.evaluate((x) => window.orgMode.jump(x), s)
const room = (page) => page.getByRole('button', { name: 'Quiet room', exact: true }).click()

const reader = await browser.newPage()
await reader.evaluate(() => {
  const lin = Array.from({ length: 256 }, (_, v) => ((v /= 255), v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  window.read = async (type, data, w, h) => {
    const i = new Image()
    i.src = `data:image/${type};base64,${data}`
    await i.decode()
    const c = new OffscreenCanvas(w || i.width, h || i.height)
    const x = c.getContext('2d', { willReadFrequently: true })
    x.imageSmoothingQuality = 'high'
    x.drawImage(i, 0, 0, c.width, c.height)
    const d = x.getImageData(0, 0, c.width, c.height).data
    const l = new Float32Array(c.width * c.height)
    for (let k = 0; k < l.length; k++) l[k] = 0.2126 * lin[d[k * 4]] + 0.7152 * lin[d[k * 4 + 1]] + 0.0722 * lin[d[k * 4 + 2]]
    return { l, w: c.width, h: c.height }
  }
})
const shot = async (page) => (await page.screenshot({ type: 'png' })).toString('base64')

/* ---------- the field alone ---------- */
if (!short) {
  const page = await open('/community')
  await begin(page)
  await page.addStyleTag({ content: 'body > *:not(.org-mode-root), .org-mode-dock { visibility: hidden !important }' })
  await page.waitForTimeout(900) // the menu's own transitions keep it in sight for a moment
  const paper = await page.evaluate(() => document.documentElement.classList.contains('org-mode-paper'))
  let beside = 0
  let behind = 0
  let darkest = 1
  let frames = 0
  for (let s = 5; s < 300; s += 10) {
    await jump(page, s)
    for (let k = 0; k < 3; k++) {
      await page.waitForTimeout(120)
      const [a, b, d] = await reader.evaluate(async (png) => {
        const { l, w } = await window.read('png', png)
        let a = 0
        let b = 0
        let d = 1
        l.forEach((v, i) => {
          const x = i % w
          d = Math.min(d, v)
          if (x > 120 && x < 1160) b = Math.max(b, v)
          else a = Math.max(a, v)
        })
        return [a, b, d]
      }, await shot(page))
      beside = Math.max(beside, a)
      behind = Math.max(behind, b)
      darkest = Math.min(darkest, d)
      frames++
    }
  }
  // on a light page the field is ink: there the limit is how dark it may be, and the flashes are counted below
  if (paper) say(darkest > 0.68, `field: darkest point on the light page ${darkest.toFixed(3)}, limit 0.68 (${frames} frames)`)
  else say(beside < 0.1, `field: brightest point beside the words ${beside.toFixed(3)}, limit 0.1 (${frames} frames over the arc)`)
  if (!paper) say(behind < 0.03, `field: brightest point behind the words ${behind.toFixed(3)}, limit 0.03`)
  await page.close()
}

/* ---------- the window, frame by frame ---------- */
let kept = 0
async function film(page, seconds, during) {
  const cdp = await page.context().newCDPSession(page)
  const shots = []
  cdp.on('Page.screencastFrame', (e) => {
    shots.push([e.metadata.timestamp, e.data])
    cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 640, maxHeight: 430 })
  await during?.()
  await page.waitForTimeout(seconds * 1000)
  await cdp.send('Page.stopScreencast')
  await cdp.detach()
  if (shots.length < 2) return { most: 0, large: 0, at: '', rate: 0 }
  const found = await reader.evaluate(async (list) => {
    const small = []
    const big = []
    for (const [, data] of list) {
      const { l } = await window.read('jpeg', data, 64, 43)
      small.push(l)
      const m = new Float32Array(48)
      const n = new Float32Array(48)
      l.forEach((v, i) => {
        const b = Math.min(5, Math.floor(Math.floor(i / 64) / 7.17)) * 8 + Math.floor((i % 64) / 8)
        m[b] += v
        n[b]++
      })
      big.push(m.map((v, i) => v / n[i]))
    }
    let most = 0
    for (let k = 0; k < 64 * 43; k++) {
      let ext = small[0][k]
      let dir = 0
      let turns = []
      small.forEach((r, n) => {
        const d = r[k] - ext
        if (Math.abs(d) >= 0.1 && Math.min(r[k], ext) < 0.8 && Math.sign(d) !== dir) {
          turns.push(list[n][0])
          dir = Math.sign(d)
          ext = r[k]
        } else if (dir && Math.sign(d) === dir) ext = r[k]
        turns = turns.filter((t) => t > list[n][0] - 1)
        most = Math.max(most, turns.length / 2)
      })
    }
    let large = 0
    let where = 0
    let pair = [0, 0]
    big.forEach((r, n) => {
      for (let j = n - 1; j >= 0 && list[n][0] - list[j][0] <= 1; j--) for (let b = 0; b < 48; b++) if (Math.abs(r[b] - big[j][b]) > large) [large, where, pair] = [Math.abs(r[b] - big[j][b]), b, [j, n]]
    })
    return { most, large, pair, when: list[pair[1]][0] - list[0][0], at: `column ${(where % 8) + 1} of 8, row ${Math.floor(where / 8) + 1} of 6`, rate: list.length / (list.at(-1)[0] - list[0][0]) }
  }, shots)
  // FRAMES=folder keeps the two pictures of a jump that is over the limit
  if (process.env.FRAMES && found.large >= 0.1)
    for (const k of found.pair) writeFileSync(`${process.env.FRAMES}/${LOOK}-${++kept}.jpg`, Buffer.from(shots[k][1], 'base64'))
  return found
}
const judge = (where, { most, large, at, when, rate }) =>
  say(most <= 3 && large < 0.1, `window: ${where}: at most ${most} flashes a second in any block (limit 3), largest change of a large area within a second ${large.toFixed(3)} (limit 0.1; ${at}, after ${when?.toFixed(1)} s), ${rate.toFixed(0)} frames a second`)
{
  const page = await open('/community')
  await begin(page)
  // the coming-up is 100 seconds in every length; after that, the height and the way down
  for (const s of short ? [] : [0, 12, 30, 50, 70, 90, 130, 170, 200, 230, 255, 285]) {
    await jump(page, s)
    await page.waitForTimeout(300)
    judge(`community at ${s} s`, await film(page, 4))
  }
  // a hand as fast as it goes: across the window six times a second, in circles, and in long strokes
  const hands = {
    'a shaking hand': (t) => [640 + 600 * Math.sin(t * 37), 430 + 60 * Math.sin(t * 5)],
    'a hand in circles': (t) => [640 + 420 * Math.cos(t * 5), 430 + 380 * Math.sin(t * 5)],
    'long strokes': (t) => [640 + 620 * Math.sign(Math.sin(t * 3)), 430 + 400 * Math.sin(t * 1.7)],
  }
  const swim = (where) => async () => {
    const from = Date.now()
    for (let t = 0; t < 6; t = (Date.now() - from) / 1000) await page.mouse.move(...where(t))
  }
  for (const [name, where] of Object.entries(hands)) {
    await jump(page, 130)
    await page.waitForTimeout(600) // the jump itself is not part of the mode
    judge(`community at the height, ${name}`, await film(page, 0, swim(where)))
  }
  await jump(page, 160)
  await page.waitForTimeout(300)
  // from a moment after the press: the pressed button's own card or bar goes at once, as any window does
  await room(page)
  await page.waitForTimeout(300)
  judge('quiet room coming up, at the height', await film(page, 15))
  // the page is wholly dark after 34 seconds, a light one
  await page.waitForTimeout(20_000)
  judge('quiet room at the height', await film(page, 12))
  for (const [name, where] of Object.entries(hands)) judge(`quiet room, ${name}`, await film(page, 0, swim(where)))
  judge('leaving the quiet room, the arc going on', await film(page, 26, () => page.keyboard.press('k')))
  await room(page)
  await page.waitForTimeout(3000)
  judge('leaving it again after three seconds', await film(page, 6, () => page.keyboard.press('k')))
  await page.waitForTimeout(6000)
  judge('ending it on the page', await film(page, 4, () => page.keyboard.press('Escape')))
  await early(page).getByRole('button').click()
  await room(await page.getByRole('button', { name: OFFER }).click().then(() => page))
  await page.waitForTimeout(300)
  judge('quiet room by itself, coming up', await film(page, 15))
  judge('quiet room by itself', await film(page, 8))
  await page.waitForTimeout(12_000)
  judge('ending it in the dark of the room', await film(page, 18, () => page.keyboard.press('Escape')))
  await page.close()
}

{
  // the home page is a sheet of bright pictures: the room takes the most light from it, and gives it back
  const page = await open('/')
  await page.getByRole('button', { name: OFFER }).click()
  await room(page)
  await page.waitForTimeout(300)
  judge('home, quiet room coming up', await film(page, 36))
  judge('home, leaving the quiet room', await film(page, 26, () => page.keyboard.press('k')))
  await page.close()
  // the window that opens then lies over whatever is in the middle: dark pictures, a green panel, plain paper
  for (const path of ['/', '/join', '/beliefs', '/offerings']) {
    const there = await open(path)
    await begin(there)
    await jump(there, 160)
    await there.waitForTimeout(1500)
    judge(`${path}: ending it at the height`, await film(there, 13, () => there.keyboard.press('Escape')))
    await there.close()
  }
}

/* ---------- the words ---------- */
const texts = () => {
  const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
  const rgba = (s) => {
    pen.clearRect(0, 0, 1, 1)
    pen.fillStyle = s
    pen.fillRect(0, 0, 1, 1)
    const d = pen.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const out = []
  const walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const text = walk.currentNode.textContent.trim()
    const el = walk.currentNode.parentElement
    if (!/[\p{L}\p{N}]/u.test(text) || el.closest('script, style, svg') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
    const range = document.createRange()
    range.selectNodeContents(walk.currentNode)
    const r = range.getBoundingClientRect()
    // whole in the window, below the menu and clear of the octagon's bar
    if (!r.width || r.top < 165 || r.bottom > innerHeight - 90 || r.left < 0 || r.right > innerWidth) continue
    const style = getComputedStyle(el)
    let shown = 1
    for (let e = el; e; e = e.parentElement) shown *= +getComputedStyle(e).opacity
    const ink = rgba(style.webkitTextFillColor)
    ink[3] *= shown
    const size = parseFloat(style.fontSize)
    out.push({ text: text.slice(0, 30), box: [r.left, r.top, r.right, r.bottom].map(Math.round), ink, need: size >= 24 || (size >= 18.66 && +style.fontWeight >= 700) ? 3 : 4.5 })
  }
  return out
}
async function legible(page) {
  const list = await page.evaluate(texts)
  await page.evaluate(() => {
    const s = document.createElement('style')
    s.id = 'no-ink'
    s.textContent = 'main * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important }'
    document.head.append(s)
  })
  await page.waitForTimeout(400)
  const png = await shot(page)
  await page.evaluate(() => document.querySelector('#no-ink').remove())
  return reader.evaluate(async ([list, png]) => {
    const { l, w } = await window.read('png', png)
    const lin = (v) => ((v /= 255), v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    return list.map(({ text, box, ink, need }) => {
      const all = []
      for (let y = box[1]; y < box[3]; y += 2) for (let x = box[0]; x < box[2]; x += 2) all.push(l[y * w + x])
      all.sort((a, b) => a - b)
      const ground = all[Math.floor(all.length * 0.98)] ?? 0
      const own = 0.2126 * lin(ink[0]) + 0.7152 * lin(ink[1]) + 0.0722 * lin(ink[2])
      const word = own * ink[3] + ground * (1 - ink[3])
      const ratio = (Math.max(word, ground) + 0.05) / (Math.min(word, ground) + 0.05)
      return { text, ratio, need }
    })
  }, [list, png])
}
for (const path of short ? [] : PAGES) {
  const page = await open(path)
  let count = 0
  const low = []
  for (const part of [0, 0.4]) {
    await page.evaluate((p) => window.scrollTo({ top: p * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }), part)
    await page.waitForTimeout(300)
    const plain = new Map((await legible(page)).map((t) => [t.text, t.ratio >= t.need]))
    await begin(page)
    for (const s of [140, 170]) {
      await jump(page, s)
      await page.waitForTimeout(900)
      for (const t of await legible(page)) {
        count++
        if (t.ratio < t.need && plain.get(t.text) !== false) low.push(`${t.ratio.toFixed(2)} (needs ${t.need}) "${t.text}"`)
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      if (wide > 0) say(false, `width: ${path} at ${s} s runs ${wide} px over`)
    }
    await stop(page)
  }
  say(!low.length, `words: ${path}: ${count} readings, ${low.length} below the rule that the plain page has right`)
  ;[...new Set(low)].slice(0, 6).forEach((t) => console.log('       ' + t))
  await page.close()
}

/* ---------- the ways out ---------- */
const left = () =>
  [document.documentElement.className.includes('org-mode'), document.querySelectorAll('.org-mode-field, [data-org-mode-ground], [inert]').length, [...document.querySelectorAll('main *')].filter((e) => ['scale', 'rotate', 'translate', 'willChange'].some((k) => e.style[k])).length, document.documentElement.style.length, sessionStorage.length + localStorage.length].join()
{
  const page = await open('/research')
  const clean = await page.evaluate(left)
  await page.evaluate(() => window.scrollTo({ top: 700, behavior: 'instant' }))
  await begin(page)
  await jump(page, 160)
  await page.waitForTimeout(1500)
  const moved = await page.evaluate(() => document.querySelectorAll('main [style*="will-change"]').length)
  await room(page)
  await page.waitForTimeout(1200)
  const full = await page.evaluate(() => !!document.fullscreenElement)
  await page.keyboard.press('k')
  await page.waitForTimeout(500)
  const place = await page.evaluate(() => [scrollY, document.documentElement.className.includes('in-room'), window.orgMode.now.arc > 160, !!document.fullscreenElement].join())
  say(place === '700,false,true,false', `quiet room: a key brings the page back at the same place, the arc still running (${place}; full screen here: ${full})`)
  await stop(page)
  const gone = await page.evaluate(left)
  say(moved > 0 && gone === clean, `ways out: Escape at the height leaves nothing behind (${moved} pieces were moving; ${gone})`)
  await begin(page)
  await jump(page, 160)
  await page.getByRole('link', { name: 'Beliefs', exact: true }).first().click()
  await page.waitForURL(/beliefs$/)
  await page.waitForTimeout(1500)
  const on = await page.evaluate(() => [window.orgMode.now.arc, document.querySelectorAll('main [style*="will-change"]').length, document.querySelectorAll('[data-org-mode-ground]').length])
  say(on[0] > 160 && on[0] < 166 && on[1] > 0 && on[2] > 0, `next page: it goes on (160 s, then ${on[0].toFixed(1)} s, ${on[1]} pieces moving)`)
  await stop(page, () => page.getByRole('button', { name: END }).click())
  say((await page.evaluate(left)) === clean, 'ways out: the button, on another page, leaves nothing behind')

  // the field answers the hand: the same moment, with the pointer here and there
  await begin(page)
  await jump(page, 60)
  await page.mouse.move(200, 430)
  await page.waitForTimeout(1800)
  const touch = await page.evaluate(() => window.orgMode.now.touch)
  say(touch > 0.6, `hand: the field feels the pointer (${touch.toFixed(2)})`)
  await stop(page)

  // the graphics taken away, as a browser may do at any time
  await begin(page)
  await jump(page, 160)
  await page.evaluate(() => document.querySelector('canvas.org-mode-field').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await page.waitForTimeout(150)
  const during = await page.evaluate(() => document.querySelectorAll('.org-mode-field--still').length)
  await page.waitForTimeout(1500)
  const after = await page.evaluate(() => [document.querySelectorAll('.org-mode-field--still').length, document.querySelectorAll('canvas.org-mode-field').length].join())
  say(during === 1 && after === '0,1', `lost graphics: the still ground at once (${during}), the field again after a moment (${after})`)
  await page.close()

  const calm = await open('/community', { reducedMotion: 'reduce' })
  await begin(calm)
  await calm.waitForTimeout(800)
  const differs = async (wait) => {
    const one = await shot(calm)
    await calm.waitForTimeout(wait)
    return one !== (await shot(calm))
  }
  say(!(await differs(3000)) && (await calm.evaluate(() => !document.querySelector('main [style*="will-change"]') && !!document.querySelector('.org-mode-field'))), 'reduced motion: one still picture, the same after three seconds')
  await room(calm)
  await calm.waitForTimeout(800)
  say(!(await differs(3000)), 'reduced motion: the quiet room is still too')
  await calm.close()
}

/* ---------- the shortest arc, lived through ---------- */
if (process.argv.includes('--real')) {
  const page = await open('/community')
  const clean = await page.evaluate(left)
  await begin(page)
  const from = Date.now()
  let lowest = 0
  while (Date.now() - from < 330_000 && (await page.evaluate(() => window.orgMode.now.length > 0))) {
    lowest = Math.max(lowest, await page.evaluate(() => window.orgMode.now.level))
    await page.waitForTimeout(500)
  }
  const seconds = (Date.now() - from) / 1000
  say(seconds > 295 && seconds < 320, `real: it ended by itself after ${seconds.toFixed(0)} s; the lowest drawing level it needed: ${lowest}`)
  say((await page.evaluate(left)) === clean, 'real: nothing is left behind')
  await page.close()
}

await browser.close()
console.log(bad ? `${bad} over the limit` : 'all within the limits')
process.exit(bad ? 1 : 0)
