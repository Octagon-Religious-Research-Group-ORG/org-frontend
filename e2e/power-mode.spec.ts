import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { WORDS } from '../src/components/mode/words'

const openCard = (page: Page) =>
  page.getByRole('button', { name: WORDS.offer }).click()
const early = (page: Page) =>
  page.getByRole('dialog', { name: WORDS.early.title })

test.describe('the power mode', () => {
  test('the quiet room lets out onto the same place, and the arc goes on', async ({ page }) => {
    await page.goto('/research')
    await page.evaluate(() => window.scrollTo({ top: 500, behavior: 'instant' }))
    await openCard(page)
    await page.getByRole('button', { name: WORDS.room, exact: true }).click()
    const room = page.getByRole('dialog', { name: WORDS.room })
    await expect(room).toBeVisible()
    await page.waitForTimeout(1500)
    // drawing through it with the button held is not a tap
    await page.mouse.move(300, 300)
    await page.mouse.down()
    await page.mouse.move(700, 420, { steps: 5 })
    await page.mouse.up()
    await expect(room).toBeVisible()
    await page.mouse.click(400, 300)
    await expect(room).toBeHidden()
    await expect(early(page)).toBeHidden()
    expect(await page.evaluate(() => window.scrollY)).toBe(500)
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull()
    const arc = () =>
      page.evaluate(
        () => (window as unknown as { orgMode: { now: { arc: number } } }).orgMode.now.arc,
      )
    const before = await arc()
    expect(before).toBeGreaterThan(1)
    await page.waitForTimeout(700)
    expect(await arc()).toBeGreaterThan(before)
  })

  test('ended early, by Escape or by the octagon, a short window opens and stays', async ({ page }) => {
    await page.goto('/beliefs')
    await openCard(page)
    await page.getByRole('button', { name: 'Begin' }).click()
    await page.keyboard.press('Escape')
    await expect(early(page)).toBeVisible()
    await expect(page.locator('html')).not.toHaveClass(/org-mode/)
    await page.waitForTimeout(300)
    await expect(early(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(early(page)).toBeHidden()

    await openCard(page)
    await page.getByRole('button', { name: 'Begin' }).click()
    await page.getByRole('button', { name: WORDS.end }).click()
    await early(page).getByRole('button', { name: WORDS.early.close }).click()
    await expect(early(page)).toBeHidden()
  })
})

const touch = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { orgMode: { now: { touch: number } } }).orgMode.now.touch,
  )

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('the field feels it, also while it scrolls the page, and lets go of it', async ({ page }) => {
    await page.goto('/beliefs')
    await openCard(page)
    await page.getByRole('button', { name: 'Begin' }).click()
    const cdp = await page.context().newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }],
      })
    await send('touchStart', 600)
    for (let y = 600; y > 300; y -= 10) {
      await send('touchMove', y)
      await page.waitForTimeout(25)
    }
    expect(await touch(page)).toBeGreaterThan(0.4)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
    const held = await touch(page)
    await send('touchEnd')
    await page.waitForTimeout(1500)
    expect(await touch(page)).toBeLessThan(held * 0.6)
  })
})

test.describe('where less motion is asked for', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('the pointer moves nothing', async ({ page }) => {
    await page.goto('/beliefs')
    await openCard(page)
    await page.getByRole('button', { name: 'Show the still picture' }).click()
    await page.mouse.move(200, 300)
    await page.mouse.move(900, 500, { steps: 10 })
    await page.waitForTimeout(500)
    expect(await touch(page)).toBe(0)
    await page.keyboard.press('Escape')
    await expect(page.locator('html')).not.toHaveClass(/org-mode/)
    await expect(early(page)).toBeHidden()
  })
})
