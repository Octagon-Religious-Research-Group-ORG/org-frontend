import { expect, test } from '@playwright/test'

test.describe('the sheet of tabs', () => {
  test('a tab opens, has an address, and closes three ways', async ({ page }) => {
    await page.goto('/research')
    const tab = page.getByRole('link', { name: /Visual Frequencies/ })
    const dialog = page.getByRole('dialog', { name: /Visual Frequencies/ })

    await tab.click()
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/#visual-frequencies$/)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/research$/)
    await expect(tab).toBeFocused()

    await tab.press('Enter')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(tab).toBeFocused()

    await tab.click()
    await expect(dialog).toBeVisible()
    await page.goBack()
    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL(/\/research$/)
  })

  test('the reader stays where they were on the page', async ({ page }) => {
    await page.goto('/beliefs')
    const tab = page.getByRole('link', { name: 'Christian beliefs' })
    await tab.scrollIntoViewIfNeeded()
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(0)
    await tab.click()
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(4)
  })

  test("a tab's own link opens it on arrival", async ({ page }) => {
    await page.goto('/about#article-2')
    await expect(page.getByRole('dialog', { name: 'Our Mission' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page).toHaveURL(/\/about$/)
  })

  test('search opens the tab that holds the words', async ({ page }) => {
    await page.goto('/research?q=reverse%20tolerance')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('mark').first()).toBeInViewport()
  })

  test("search's shortcut works from inside an open tab", async ({ page }) => {
    await page.goto('/research#visual-frequencies')
    await expect(page.getByRole('dialog', { name: /Visual Frequencies/ })).toBeVisible()
    await page.keyboard.press('Control+k')
    const search = page.getByRole('dialog', { name: 'Search the ORG archive' })
    await expect(page.getByRole('dialog', { name: /Visual Frequencies/ })).toBeHidden()
    await expect(search.getByRole('textbox')).toBeFocused()
  })

  test('all the text can be laid out on the page', async ({ page }) => {
    await page.goto('/legal')
    const line = page.getByText('508(c)(1)(A) religious/spiritual organization', { exact: false }).last()
    await page.getByRole('button', { name: 'Show all the text on this page' }).click()
    await expect(line).toBeVisible()
    await expect(page.getByText('Patchin').last()).toBeVisible()
  })

  test('dark is met first; light and classic are one press away, and kept', async ({ page }) => {
    const html = page.locator('html')
    const ground = () => html.evaluate((el) => getComputedStyle(el).backgroundColor)
    await page.goto('/')
    expect(await ground()).toBe('rgb(11, 13, 18)')
    await expect(page.getByRole('button', { name: 'Dark look' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Light look' }).click()
    await page.goto('/beliefs', { waitUntil: 'commit' })
    await expect(html).toHaveAttribute('data-scheme', 'light')
    expect(await ground()).toBe('rgb(241, 237, 250)')
    await page.getByRole('button', { name: 'Classic look' }).click()
    await page.reload()
    await expect(html).toHaveAttribute('data-scheme', 'classic')
    await expect(page.getByRole('button', { name: 'Classic look' })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Dark look' }).click()
    await page.reload()
    await expect(html).toHaveAttribute('data-scheme', 'dark')
  })

  test('the classic look keeps the windows and the tabs of Community', async ({ page }) => {
    // here the tabs stand behind the Members Community entry: come in as a guest who has been before
    await page.addInitScript(() => localStorage.setItem('org-members-guest', '1'))
    await page.addInitScript(() => localStorage.setItem('org-scheme', 'classic'))
    await page.goto('/research')
    await page.getByRole('link', { name: /Visual Frequencies/ }).click()
    await expect(page.getByRole('dialog', { name: /Visual Frequencies/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.goto('/community')
    await expect(page.getByRole('tab').first()).toBeVisible()
  })
})

test('there is one switch, and it never lies over the words', async ({ page }) => {
  for (const [width, inMenu] of [[390, true], [500, true], [768, true], [900, true], [1280, true], [1500, false]] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/beliefs')
    const group = page.getByRole('group', { name: 'The look of the site' })
    await expect(group).toHaveCount(1)
    await expect(page.locator('header').getByRole('group', { name: 'The look of the site' })).toHaveCount(
      inMenu ? 1 : 0,
    )
    const [b, sheet] = [await group.boundingBox(), await page.locator('.sheet').boundingBox()]
    if (inMenu) {
      const menu = await page.locator('header').boundingBox()
      expect(b!.x + b!.width).toBeLessThanOrEqual(width)
      expect(b!.y).toBeGreaterThanOrEqual(menu!.y)
      expect(b!.y + b!.height).toBeLessThanOrEqual(menu!.y + menu!.height)
    } else expect(b!.x + b!.width).toBeLessThan(sheet!.x)
  }
})

test('the octagon and the Docket button stand side by side', async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/offerings')
    const docket = await page.getByRole('button', { name: /^Open offering docket/ }).boundingBox()
    const octagon = await page.locator('.org-mode-octagon').first().boundingBox()
    expect(docket!.x).toBeGreaterThan(0)
    expect(docket!.x + docket!.width).toBeLessThanOrEqual(octagon!.x)
  }
})

test('on paper every line is there', async ({ page }) => {
  await page.goto('/legal')
  await page.waitForLoadState('networkidle')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('Patchin').last()).toBeVisible()
})

test.describe('without a script', () => {
  test.use({ javaScriptEnabled: false })

  test('every page still shows all its text', async ({ page }) => {
    await page.goto('/legal')
    await expect(page.getByText('Patchin').last()).toBeVisible()
    await page.goto('/about')
    await expect(page.getByText('For examples of this, see').last()).toBeVisible()
  })
})
