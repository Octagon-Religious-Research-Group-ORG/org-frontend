import { useState } from 'react'
import { offeringImage } from '#/lib/api'
import { groupOfferings } from '#/lib/catalog'
import { orderOfferings, setAvailability } from '#/lib/catalog-api'
import type {
  AdminCatalog,
  AdminOffering,
  Availability,
} from '#/lib/catalog-api'
import {
  actionName,
  useAdminAction,
} from '#/components/admin/dashboard/admin-shared'
import { buttonStyle, primaryStyle } from '#/components/members/editor-styles'
import { AVAILABILITY_LABELS } from './offering-draft'

/**
 * Every offering under its category. Moving changes the screen only, until
 * "Save this order": one write for any number of moves.
 */
export function OfferingList({
  catalog,
  onEdit,
  onChanged,
}: {
  catalog: AdminCatalog
  onEdit: (offering: AdminOffering) => void
  /** Says what happened, and reads the catalogue again. */
  onChanged: (message?: string) => void
}) {
  const action = useAdminAction()
  // Moves belong to the answer they were made on: a fresh one drops them.
  const [moves, setMoves] = useState({
    on: catalog.offerings,
    offerings: catalog.offerings,
  })
  const offerings =
    moves.on === catalog.offerings ? moves.offerings : catalog.offerings
  const reordered = offerings !== catalog.offerings
  const setOfferings = (next: Array<AdminOffering>) =>
    setMoves({ on: catalog.offerings, offerings: next })

  /** Trades places with its neighbour in the same category. */
  function swap(one: AdminOffering, other: AdminOffering) {
    setOfferings(
      offerings.map((offering) =>
        offering === one ? other : offering === other ? one : offering,
      ),
    )
  }

  function change(offering: AdminOffering, to: Availability) {
    void action.run(
      (token) => setAvailability(token, offering.slug, to),
      () => onChanged(`${offering.name}: ${AVAILABILITY_LABELS[to]}.`),
      onChanged,
    )
  }

  return (
    <div>
      {action.error && (
        <p role="alert" className="mt-4 text-sm text-[#f1a07a]">
          {action.error}
        </p>
      )}
      {groupOfferings(offerings, catalog.categories).map((group) => (
        <section
          key={group.slug}
          aria-labelledby={`group-${group.slug}`}
          className="mt-8"
        >
          <h3
            id={`group-${group.slug}`}
            className="border-b border-[#ece2c4]/18 pb-2 text-lg text-[#f6efd9]"
          >
            {group.name}
          </h3>
          {group.offerings.length === 0 && (
            <p className="mt-3 text-sm text-[#9f9676]">
              Nothing here yet, so this tab is not on the page.
            </p>
          )}
          <ul>
            {group.offerings.map((offering, at) => {
              const { name, availability } = offering
              const paused = availability === 'paused'
              return (
                <li
                  key={offering.slug}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-[#ece2c4]/16 py-4"
                >
                  <img
                    src={offeringImage(offering.imageUrl)}
                    alt=""
                    className={`h-16 w-16 object-cover ${paused ? 'opacity-40' : ''}`}
                  />
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="text-[#ece2c4]">{name}</p>
                    <p
                      className={`mt-1 text-xs ${paused ? 'text-[#f1a07a]' : 'text-[#9f9676]'}`}
                    >
                      {AVAILABILITY_LABELS[availability]} ·{' '}
                      {offering.variants.length === 1
                        ? '1 option'
                        : `${offering.variants.length} options`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={at === 0 || action.busy}
                      aria-label={actionName('Move up', name)}
                      onClick={() => swap(offering, group.offerings[at - 1])}
                      className={buttonStyle}
                    >
                      <span aria-hidden>↑</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        at === group.offerings.length - 1 || action.busy
                      }
                      aria-label={actionName('Move down', name)}
                      onClick={() => swap(offering, group.offerings[at + 1])}
                      className={buttonStyle}
                    >
                      <span aria-hidden>↓</span>
                    </button>
                    {paused ? (
                      (['active', 'made-to-order'] as const).map((to) => (
                        <button
                          key={to}
                          type="button"
                          disabled={reordered || action.busy}
                          aria-label={actionName(AVAILABILITY_LABELS[to], name)}
                          onClick={() => change(offering, to)}
                          className={buttonStyle}
                        >
                          {AVAILABILITY_LABELS[to]}
                        </button>
                      ))
                    ) : (
                      <button
                        type="button"
                        disabled={reordered || action.busy}
                        aria-label={actionName('Pause', name)}
                        onClick={() => change(offering, 'paused')}
                        className={buttonStyle}
                      >
                        Pause
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={reordered || action.busy}
                      aria-label={actionName('Edit', name)}
                      onClick={() => onEdit(offering)}
                      className={primaryStyle}
                    >
                      Edit
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {reordered && (
        <div className="sticky bottom-4 mt-6 flex flex-wrap items-center gap-3 border border-[#78aea2] bg-[#0b0d12] px-4 pb-3">
          <p role="status" className="mt-3 text-sm text-[#ece2c4]">
            The new order is not saved yet.
          </p>
          <button
            type="button"
            disabled={action.busy}
            onClick={() =>
              void action.run(
                (token) =>
                  orderOfferings(
                    token,
                    offerings.map(({ slug }) => slug),
                  ),
                () => onChanged('The order is saved.'),
                onChanged,
              )
            }
            className={primaryStyle}
          >
            Save this order
          </button>
          <button
            type="button"
            disabled={action.busy}
            onClick={() => setOfferings(catalog.offerings)}
            className={buttonStyle}
          >
            Put it back
          </button>
        </div>
      )}
    </div>
  )
}
