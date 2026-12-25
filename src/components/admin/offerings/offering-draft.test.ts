import { describe, expect, it } from 'vitest'
import type { AdminOffering } from '#/lib/catalog-api'
import { draftOf, emptyDraft, readDraft } from './offering-draft'

const offering: AdminOffering = {
  _id: '1',
  slug: 'sample',
  name: 'Sample',
  category: 'tools',
  summary: 'Short',
  description: 'Long',
  specifications: ['One', 'Two'],
  imageUrl: '/offerings/sample.webp',
  imageAlt: 'A sample',
  availability: 'active',
  revision: 2,
  variants: [
    {
      id: 'small',
      label: 'Small',
      suggestedDonationCents: 1250,
      options: { size: '10 cm', quality: 'High' },
    },
    { id: 'custom', label: 'Custom', options: undefined as never },
  ],
}

function inputOf(draft: ReturnType<typeof draftOf>) {
  const read = readDraft(draft)
  if ('problems' in read) throw new Error(read.problems.join(' '))
  return read.input
}

describe('the offering form', () => {
  it('sends back exactly what it was given when nothing changes', () => {
    const { _id, slug, revision, variants, ...same } = offering
    expect(inputOf(draftOf(offering))).toEqual({
      ...same,
      variants: [
        {
          id: 'small',
          label: 'Small',
          suggestedDonationCents: 1250,
          options: [
            { name: 'size', value: '10 cm' },
            { name: 'quality', value: 'High' },
          ],
        },
        { id: 'custom', label: 'Custom', options: [] },
      ],
    })
  })

  it('starts a new offering paused, and lists all that is missing', () => {
    const draft = emptyDraft('tools')
    expect(draft.availability).toBe('paused')
    expect(readDraft(draft)).toEqual({
      problems: [
        'Give the offering a name.',
        'Write the short line for the card.',
        'Write the description.',
        'Add a picture.',
        'Say what the picture shows, for people who cannot see it.',
        'Option 1: give it a name.',
      ],
    })
  })

  const withVariant = (change: object) => {
    const draft = draftOf(offering)
    return { ...draft, variants: [{ ...draft.variants[0], ...change }] }
  }

  it.each([
    ['12', 1200],
    ['$12.5', 1250],
    ['0', 0],
    ['19.99', 1999],
    ['10000', 1000000],
    ['  ', undefined],
  ])('reads %j as cents', (dollars, cents) => {
    const [variant] = inputOf(withVariant({ dollars })).variants
    expect(variant.suggestedDonationCents).toBe(cents)
  })

  it.each(['twelve', '-1', '1.234', '1,000', '10000.01'])(
    'does not guess at %j',
    (dollars) => {
      const read = readDraft(withVariant({ dollars }))
      expect(read).toMatchObject({
        problems: [expect.stringContaining('Small: write the donation')],
      })
    },
  )

  it('asks for details as "name: value", each name once', () => {
    const read = readDraft(
      withVariant({ details: 'just words\nsize: 1\nsize: 2' }),
    )
    expect(read).toEqual({
      problems: [
        expect.stringContaining('This one is not: just words'),
        'Small: each detail needs its own name.',
      ],
    })
    expect(
      inputOf(withVariant({ details: ' ratio : 1:2 \n\n' })).variants[0]
        .options,
    ).toEqual([{ name: 'ratio', value: '1:2' }])
  })
})
