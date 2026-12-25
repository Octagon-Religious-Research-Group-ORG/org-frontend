import type {
  AdminOffering,
  Availability,
  OfferingInput,
} from '#/lib/catalog-api'

/** One option on the form: text as typed, checked on save. */
export interface VariantDraft {
  /** Only for React; a new option has no id yet. */
  key: string
  id?: string
  label: string
  dollars: string
  /** One detail a line, as "size: 10 cm". */
  details: string
}

export interface OfferingDraft {
  name: string
  category: string
  summary: string
  description: string
  /** One a line. */
  specifications: string
  imageUrl: string
  imageAlt: string
  availability: Availability
  variants: Array<VariantDraft>
}

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  active: 'Available',
  'made-to-order': 'Made to order',
  paused: 'Paused (not on the page)',
}

export function newVariant(): VariantDraft {
  return { key: crypto.randomUUID(), label: '', dollars: '', details: '' }
}

/** A new offering starts paused, so nothing half-written is ever public. */
export function emptyDraft(category: string): OfferingDraft {
  return {
    name: '',
    category,
    summary: '',
    description: '',
    specifications: '',
    imageUrl: '',
    imageAlt: '',
    availability: 'paused',
    variants: [newVariant()],
  }
}

export function draftOf(offering: AdminOffering): OfferingDraft {
  return {
    name: offering.name,
    category: offering.category,
    summary: offering.summary,
    description: offering.description,
    specifications: offering.specifications.join('\n'),
    imageUrl: offering.imageUrl,
    imageAlt: offering.imageAlt,
    availability: offering.availability,
    variants: offering.variants.map((variant) => ({
      key: variant.id,
      id: variant.id,
      label: variant.label,
      dollars:
        variant.suggestedDonationCents === undefined
          ? ''
          : (variant.suggestedDonationCents / 100).toFixed(2),
      // The database drops an empty set of details.
      details: Object.entries(
        (variant.options as Record<string, string> | undefined) ?? {},
      )
        .map(([name, value]) => `${name}: ${value}`)
        .join('\n'),
    })),
  }
}

function linesOf(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

const DOLLARS = /^\d{1,5}(?:\.\d{1,2})?$/
const MAX_DOLLARS = 10_000
const DETAIL = /^([A-Za-z][A-Za-z0-9 _-]{0,39}?)\s*:\s*(\S.*)$/

/**
 * What to send, or what to put right first. Every problem at once, in the
 * order of the form.
 */
export function readDraft(
  draft: OfferingDraft,
): { input: OfferingInput } | { problems: Array<string> } {
  const problems: Array<string> = []
  const need = (value: string, message: string) => {
    if (!value.trim()) problems.push(message)
    return value.trim()
  }

  const name = need(draft.name, 'Give the offering a name.')
  const summary = need(draft.summary, 'Write the short line for the card.')
  const description = need(draft.description, 'Write the description.')
  need(draft.imageUrl, 'Add a picture.')
  const imageAlt = need(
    draft.imageAlt,
    'Say what the picture shows, for people who cannot see it.',
  )

  const variants = draft.variants.map((variant, at) => {
    const label = need(variant.label, `Option ${at + 1}: give it a name.`)
    const which = label || `Option ${at + 1}`
    const dollars = variant.dollars.trim().replace(/^\$/, '')
    if (dollars && (!DOLLARS.test(dollars) || Number(dollars) > MAX_DOLLARS)) {
      problems.push(
        `${which}: write the donation as dollars, such as 12 or 12.50 (at most 10000), or leave it empty.`,
      )
    }
    const options = linesOf(variant.details).flatMap((line) => {
      const match = DETAIL.exec(line)
      if (match) return [{ name: match[1], value: match[2] }]
      problems.push(
        `${which}: write each detail as "name: value", such as "size: 10 cm". This one is not: ${line}`,
      )
      return []
    })
    if (new Set(options.map((option) => option.name)).size < options.length) {
      problems.push(`${which}: each detail needs its own name.`)
    }
    return {
      ...(variant.id ? { id: variant.id } : {}),
      label,
      ...(dollars
        ? { suggestedDonationCents: Math.round(Number(dollars) * 100) }
        : {}),
      options,
    }
  })

  if (problems.length) return { problems }
  return {
    input: {
      name,
      category: draft.category,
      summary,
      description,
      specifications: linesOf(draft.specifications),
      imageUrl: draft.imageUrl,
      imageAlt,
      availability: draft.availability,
      variants,
    },
  }
}
