import { useCallback, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useRouter } from '@tanstack/react-router'

export interface SheetControl {
  /** The tabs that open, in the page's order. */
  ids: string[]
  openId: string
  open: (id: string) => void
  close: () => void
  readAll: boolean
  toggleReadAll: () => void
}

/** Keeps the open tab in the page address, so a tab can be linked to and Back closes it. */
export function useSheet(ids: string[]): SheetControl {
  const { hash } = useLocation()
  const navigate = useNavigate()
  const router = useRouter()
  const [readAll, setReadAll] = useState(false)
  // True while the open tab has an entry of its own in the browser's history.
  const ownEntry = useRef(false)

  const key = ids.join(' ')
  const openId = ids.includes(hash) ? hash : ''

  const go = useCallback(
    (nextHash: string, replace: boolean) =>
      void navigate({
        to: '.',
        search: true,
        hash: nextHash,
        replace,
        resetScroll: false,
        hashScrollIntoView: false,
      }),
    [navigate],
  )

  const open = useCallback(
    (id: string) => {
      if (id === openId) return
      if (!openId) ownEntry.current = true
      go(id, openId !== '')
    },
    [go, openId],
  )

  const close = useCallback(() => {
    if (!openId) return
    if (ownEntry.current) {
      ownEntry.current = false
      router.history.back()
    } else {
      go('', true)
    }
  }, [go, openId, router])

  const toggleReadAll = useCallback(() => setReadAll((value) => !value), [])

  return useMemo(
    () => ({ ids: key ? key.split(' ') : [], openId, open, close, readAll, toggleReadAll }),
    [key, openId, open, close, readAll, toggleReadAll],
  )
}
