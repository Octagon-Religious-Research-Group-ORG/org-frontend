import type { ChangeEvent } from 'react'
import { useState } from 'react'
import { offeringImage } from '#/lib/api'
import {
  MAX_OFFERING_PICTURE_BYTES,
  uploadOfferingPicture,
} from '#/lib/catalog-api'
import { useAdminAction } from '#/components/admin/dashboard/admin-shared'
import { labelStyle } from '#/components/members/editor-styles'

/** Chooses, checks and uploads a picture; the form keeps only its address. */
export function PictureField({
  imageUrl,
  imageAlt,
  onUploaded,
  onBusy,
}: {
  imageUrl: string
  imageAlt: string
  onUploaded: (imageUrl: string) => void
  /** So the form is not saved with the old picture while this one travels. */
  onBusy: (busy: boolean) => void
}) {
  const upload = useAdminAction()
  const [problem, setProblem] = useState('')

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const field = event.target
    const picture = field.files?.[0]
    if (!picture) return
    setProblem('')
    if (picture.size > MAX_OFFERING_PICTURE_BYTES) {
      setProblem('That picture is over 5 MB. Please choose a smaller one.')
    } else {
      onBusy(true)
      await upload.run(
        async (token) =>
          onUploaded((await uploadOfferingPicture(token, picture)).imageUrl),
        () => undefined,
      )
      onBusy(false)
    }
    // The same file can then be chosen again after a failure.
    field.value = ''
  }

  const error = problem || upload.error
  return (
    <div className="flex flex-wrap items-start gap-5">
      {imageUrl ? (
        <img
          src={offeringImage(imageUrl)}
          alt={imageAlt}
          className="aspect-square w-40 border border-[#ece2c4]/20 object-cover"
        />
      ) : (
        <div className="grid aspect-square w-40 place-items-center border border-dashed border-[#ece2c4]/30 text-xs text-[#9f9676]">
          No picture yet
        </div>
      )}
      <label className="min-w-0 flex-1 basis-60">
        <span className={labelStyle}>Picture</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          disabled={upload.busy}
          onChange={(event) => void choose(event)}
          aria-describedby="picture-help"
          className="mt-2 block w-full text-sm text-[#ece2c4] file:mr-3 file:border file:border-[#78aea2] file:bg-transparent file:px-3 file:py-2 file:text-[#78aea2]"
        />
        <span
          id="picture-help"
          className="mt-2 block text-xs leading-5 text-[#9f9676]"
        >
          JPEG, PNG, WebP or GIF, at most 5 MB. A square one fits the card best.
        </span>
        {upload.busy && (
          <span role="status" className="mt-2 block text-sm text-[#9dcf83]">
            Uploading…
          </span>
        )}
        {error && (
          <span role="alert" className="mt-2 block text-sm text-[#f1a07a]">
            {error}
          </span>
        )}
      </label>
    </div>
  )
}
