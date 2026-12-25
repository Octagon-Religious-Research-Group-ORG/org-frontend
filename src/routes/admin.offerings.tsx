import { createFileRoute } from '@tanstack/react-router'
import { AdminOfferings } from '#/components/admin/offerings/AdminOfferings'
import { MemberGate } from '#/components/shop/MemberGate'
import { ShopShell } from '#/components/shop/ShopShell'

export const Route = createFileRoute('/admin/offerings')({
  head: () => ({
    meta: [
      { title: 'Edit offerings — ORG' },
      {
        name: 'description',
        content: 'Add, edit, pause and arrange ORG offerings.',
      },
    ],
  }),
  component: AdminOfferingsPage,
})

/** Signed-out visitors get the sign-in prompt and no admin call at all. */
function AdminOfferingsPage() {
  return (
    <ShopShell>
      <main className="relative z-[1] mx-auto max-w-[1120px] px-[clamp(16px,4vw,40px)] pb-24 pt-[clamp(132px,16vh,176px)]">
        <MemberGate returnTo="/admin/offerings">
          <AdminOfferings />
        </MemberGate>
      </main>
    </ShopShell>
  )
}
