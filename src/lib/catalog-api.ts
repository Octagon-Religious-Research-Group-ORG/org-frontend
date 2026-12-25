import type { OfferingCategory, Product } from './api'
import { memberRequest } from './membership-api'

/** Largest picture file the server takes for an offering. */
export const MAX_OFFERING_PICTURE_BYTES = 5 * 1024 * 1024

export type Availability = Product['availability']

export interface AdminOffering extends Product {
  /** Counts edits; sent back with a save so nobody's work is overwritten. */
  revision: number
}

export interface AdminCatalog {
  offerings: Array<AdminOffering>
  categories: Array<OfferingCategory>
}

/** An offering as the server accepts it. */
export interface OfferingInput {
  name: string
  category: string
  summary: string
  description: string
  specifications: Array<string>
  imageUrl: string
  imageAlt: string
  availability: Availability
  variants: Array<{
    id?: string
    label: string
    suggestedDonationCents?: number
    options: Array<{ name: string; value: string }>
  }>
}

const BASE = '/admin/offerings'

function send(
  token: string,
  method: 'POST' | 'PUT',
  body: unknown,
): RequestInit & { token: string } {
  return { token, method, body: JSON.stringify(body) }
}

export function fetchCatalog(token: string) {
  return memberRequest<AdminCatalog>(BASE, { token })
}

export function addOffering(token: string, input: OfferingInput) {
  return memberRequest<{ slug: string }>(
    `${BASE}/items`,
    send(token, 'POST', input),
  )
}

export function updateOffering(
  token: string,
  slug: string,
  baseRevision: number,
  input: OfferingInput,
) {
  return memberRequest<{ slug: string }>(
    `${BASE}/items/${encodeURIComponent(slug)}`,
    send(token, 'PUT', { ...input, baseRevision }),
  )
}

export function setAvailability(
  token: string,
  slug: string,
  availability: Availability,
) {
  return memberRequest<unknown>(
    `${BASE}/items/${encodeURIComponent(slug)}/availability`,
    send(token, 'PUT', { availability }),
  )
}

export function orderOfferings(token: string, slugs: Array<string>) {
  return memberRequest<unknown>(
    `${BASE}/item-order`,
    send(token, 'PUT', { slugs }),
  )
}

export function addCategory(token: string, name: string) {
  return memberRequest<OfferingCategory>(
    `${BASE}/categories`,
    send(token, 'POST', { name }),
  )
}

export function renameCategory(token: string, slug: string, name: string) {
  return memberRequest<OfferingCategory>(
    `${BASE}/categories/${encodeURIComponent(slug)}`,
    send(token, 'PUT', { name }),
  )
}

export function orderCategories(token: string, slugs: Array<string>) {
  return memberRequest<unknown>(
    `${BASE}/category-order`,
    send(token, 'PUT', { slugs }),
  )
}

export function uploadOfferingPicture(token: string, picture: File) {
  const body = new FormData()
  body.append('picture', picture)
  return memberRequest<{ imageUrl: string }>(`${BASE}/pictures`, {
    token,
    method: 'POST',
    body,
  })
}
