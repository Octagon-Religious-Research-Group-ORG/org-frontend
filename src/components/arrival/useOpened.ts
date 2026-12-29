import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'

/** A native dialog that is drawn only while it is open: what it needs to open, and to close from its own edge. */
export function useOpened(close: () => void) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const box = dialog.current
    const from = document.activeElement
    if (!box) return
    box.showModal()
    box.querySelector<HTMLElement>('[tabindex="-1"]')?.focus()
    return () => {
      box.close()
      if (from instanceof HTMLElement && from.isConnected) from.focus()
    }
  }, [])

  return {
    ref: dialog,
    onClose: close,
    onClick: (event: MouseEvent) => {
      if (event.target === event.currentTarget) close()
    },
  }
}
