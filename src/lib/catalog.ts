import type { OfferingCategory, Product } from './api'

export interface OfferingGroup<T extends Product = Product> {
  slug: string
  name: string
  offerings: Array<T>
}

/** Words for a category nobody named: `laboratory-tools`, "laboratory tools". */
function wordsOf(slug: string) {
  return slug.replaceAll('-', ' ')
}

/**
 * The offerings by category, categories in the admins' order and offerings in
 * the order the server sent. An offering whose category is not in the list
 * (the list did not load) still gets a group, so nothing is hidden by a fault.
 */
export function groupOfferings<T extends Product>(
  offerings: ReadonlyArray<T>,
  categories: ReadonlyArray<OfferingCategory>,
): Array<OfferingGroup<T>> {
  const named = new Map(categories.map(({ slug, name }) => [slug, name]))
  for (const { category } of offerings) {
    if (!named.has(category)) named.set(category, wordsOf(category))
  }
  return [...named].map(([slug, name]) => ({
    slug,
    name,
    offerings: offerings.filter((offering) => offering.category === slug),
  }))
}

/** The list with one entry moved one place, or as it was at either end. */
export function moved<T>(list: ReadonlyArray<T>, from: number, by: -1 | 1) {
  const next = [...list]
  const to = from + by
  if (to < 0 || to >= next.length) return next
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}
