import { expect, test } from '@playwright/test'

test.describe('the Community page in tabs', () => {
  // The tabs stand behind the Members Community entry: come in as a guest who has been here before.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => localStorage.setItem('org-members-guest', '1')),
  )

  test('gives each tab an address and the back button steps through them', async ({
    page,
  }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await page.goto('/community')
    await page.waitForLoadState('networkidle')
    const tab = (name: string) => page.getByRole('tab', { name, exact: true })
    await expect(tab('Events and ceremonies')).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await tab('Sober ceremonies').click()
    await expect(page).toHaveURL(/tab=events&kind=sober/)
    await tab('Voting').click()
    await expect(page).toHaveURL(/tab=voting/)
    await expect(page.getByRole('tabpanel')).toContainText(
      'Member-only Voting Seniority',
    )

    await page.goBack()
    await expect(tab('Sober ceremonies')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(pageErrors).toEqual([])
  })

  test('opens a tab from its address', async ({ page }) => {
    await page.goto('/community?tab=events&kind=sober')
    await expect(page.getByRole('main')).toContainText(
      'Sober Spirituality Ceremony',
    )
  })

  test('stands behind the entry until the visitor comes in', async ({
    request,
  }) => {
    const response = await request.get('/community?tab=events&kind=sober')
    const html = (await response.text()).replace(
      /<script[\s\S]*?<\/script>/g,
      '',
    )
    expect(html).toContain('Guest')
    expect(html).not.toContain('Sober Spirituality Ceremony')
  })

  test('works from the keyboard', async ({ page }) => {
    await page.goto('/community')
    await page.waitForLoadState('networkidle')
    await page.getByRole('tab', { name: 'Events and ceremonies' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(
      page.getByRole('tab', { name: 'Meetings and gatherings' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/tab=gatherings/)
  })
})
