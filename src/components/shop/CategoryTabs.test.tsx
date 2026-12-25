// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { CategoryTabs } from './CategoryTabs'

const TABS = [
  { slug: 'a', name: 'First' },
  { slug: 'b', name: 'Second' },
  { slug: 'c', name: 'Third' },
]

function Tabs() {
  const [selected, setSelected] = useState('a')
  return <CategoryTabs tabs={TABS} selected={selected} onSelect={setSelected} />
}

const chosen = () => screen.getByRole('tab', { selected: true }).textContent

afterEach(cleanup)

it('is one Tab stop, moved through with the arrows, Home and End', async () => {
  const user = userEvent.setup()
  render(<Tabs />)
  await user.tab()
  expect(document.activeElement?.textContent).toBe('First')

  const seen: Array<string | null> = []
  for (const key of ['ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) {
    await user.keyboard(`{${key}}`)
    expect(document.activeElement?.textContent).toBe(chosen())
    seen.push(chosen())
  }
  expect(seen).toEqual(['Second', 'Third', 'First', 'Third', 'First'])

  await user.keyboard('x')
  expect(chosen()).toBe('First')
  await user.tab()
  expect(document.activeElement).toBe(document.body)
})

it('is chosen by a click', async () => {
  const user = userEvent.setup()
  render(<Tabs />)
  await user.click(screen.getByRole('tab', { name: 'Second' }))
  expect(chosen()).toBe('Second')
})
