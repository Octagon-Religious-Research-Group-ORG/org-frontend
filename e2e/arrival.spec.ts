import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { CARD, WELCOME } from '../src/components/arrival/words'
import { WORDS } from '../src/components/mode/words'

const welcome = (page: Page) =>
  page.getByRole('dialog', { name: WELCOME.title })
const card = (page: Page) => page.getByRole('dialog', { name: CARD.title })
const foot = (page: Page) => page.getByRole('contentinfo')
const stored = (page: Page) =>
  page.evaluate(() => [
    ...Object.keys(localStorage),
    ...Object.keys(sessionStorage),
  ])

test.describe('a first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('is greeted once, and can be greeted again from the foot', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(welcome(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(welcome(page)).toBeHidden()
    await page.reload()
    await expect(foot(page)).toBeVisible()
    await page.waitForTimeout(600)
    await expect(welcome(page)).toBeHidden()

    const again = foot(page).getByRole('button', { name: 'Welcome' })
    await again.press('Enter')
    await expect(welcome(page)).toBeVisible()
    await welcome(page).getByRole('button', { name: 'Light look' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-scheme', 'light')
    await welcome(page).getByRole('button', { name: WELCOME.enter }).click()
    await expect(again).toBeFocused()
  })

  test('is not stopped on the way to one line, a search, or signing in', async ({
    page,
  }) => {
    for (const path of ['/about#article-2', '/research?q=tolerance', '/join']) {
      await page.goto(path)
      await expect(foot(page)).toBeAttached()
      await page.waitForTimeout(500)
      await expect(welcome(page)).toBeHidden()
    }
  })

  test('is greeted once a visit, and nothing is kept, with the browser’s signal', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }),
    )
    await page.goto('/beliefs')
    await expect(welcome(page)).toBeVisible()
    await welcome(page).getByRole('button', { name: WELCOME.enter }).click()
    await page.getByRole('button', { name: CARD.title }).first().click()
    await expect(card(page)).toContainText('Global Privacy Control')
    await expect(
      card(page).getByRole('button', { name: CARD.ask }),
    ).toHaveCount(0)
    await page.reload()
    await page.waitForTimeout(600)
    await expect(welcome(page)).toBeHidden()
    expect(await stored(page)).toEqual([])
  })
})

test('asked not to remember, the site keeps the answer and nothing else', async ({
  page,
}) => {
  await page.goto('/community')
  await page.getByRole('button', { name: 'Light look' }).first().click()
  await page.getByRole('button', { name: CARD.title }).first().click()
  await expect(card(page)).toContainText('“light”')
  await card(page).getByRole('button', { name: CARD.ask }).click()
  await expect(card(page)).toContainText(CARD.asked)
  expect(await stored(page)).toEqual(['org-remember'])
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.scrollTo(0, 700))
  await page.getByRole('link', { name: 'Research' }).first().click()
  await expect(page).toHaveURL(/research$/)
  await page.reload()
  expect(await stored(page)).toEqual(['org-remember'])
  await expect(page.locator('html')).not.toHaveAttribute('data-scheme')

  await page.getByRole('button', { name: CARD.title }).first().click()
  await card(page).getByRole('button', { name: CARD.undo }).click()
  expect((await stored(page)).sort()).toEqual(['org-welcome'])
})

test('one press to the foot of the page, and one back', async ({ page }) => {
  await page.goto('/beliefs')
  const up = page.getByRole('button', { name: 'Back to the top' })
  const down = page.getByRole('button', { name: 'To the foot of the page' })
  await expect(up).toHaveAttribute('aria-disabled', 'true')
  await down.click()
  await expect(down).toHaveAttribute('aria-disabled', 'true')
  await expect(
    foot(page).getByRole('link', { name: 'ORG on GitHub' }),
  ).toBeInViewport()
  await up.click()
  await expect(up).toHaveAttribute('aria-disabled', 'true')
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(8)
})

test('the corner and the octagon never lie over each other', async ({
  page,
}) => {
  for (const width of [340, 390, 500, 768, 1130, 1280, 1500])
    for (const path of ['/', '/beliefs']) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto(path)
      await page.getByRole('button', { name: WORDS.offer }).waitFor()
      const boxes = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '.corner, .org-mode-octagon, .scheme-switch',
          ),
        ]
          .map((el) => el.getBoundingClientRect())
          .filter((b) => b.width > 0)
          .map(({ left, right, top, bottom }) => ({
            left,
            right,
            top,
            bottom,
          })),
      )
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          expect(
            a.right <= b.left ||
              b.right <= a.left ||
              a.bottom <= b.top ||
              b.bottom <= a.top,
            `${path} at ${width}: ${JSON.stringify([a, b])}`,
          ).toBe(true)
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
      ).toBe(0)
    }
})
