import { useState } from 'react'
import { useCart } from '#/lib/cart'

/** What a member put on the docket and ORG has since stopped offering. */
export function UnavailableLines() {
  const { cart, removeItem } = useCart()
  const [error, setError] = useState('')
  const lines = cart?.unavailableItems ?? []
  if (!lines.length) return null

  async function remove(itemId: string) {
    setError('')
    try {
      await removeItem(itemId)
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'That line was not removed.',
      )
    }
  }

  return (
    <section
      aria-label="No longer offered"
      className="mb-5 border border-[#c98b63]/50 bg-[#c98b63]/10 p-4 text-sm text-[#e7c3a9]"
    >
      <p>
        No longer offered as you chose it. Remove it to go on with the rest of
        your request.
      </p>
      <ul className="mt-3 space-y-2">
        {lines.map((line) => {
          const name = line.productSlug.replaceAll('-', ' ')
          return (
            <li
              key={line.itemId}
              className="flex items-center justify-between gap-3"
            >
              <span>
                {line.quantity} × {name}
              </span>
              <button
                type="button"
                onClick={() => void remove(line.itemId)}
                aria-label={`Remove ${name}`}
                className="min-h-11 shrink-0 border border-[#c98b63]/70 px-4 font-mono text-[11px] uppercase tracking-[0.14em] hover:bg-[#c98b63]/20"
              >
                Remove
              </button>
            </li>
          )
        })}
      </ul>
      {error ? (
        <p role="alert" className="mt-3">
          {error}
        </p>
      ) : null}
    </section>
  )
}
