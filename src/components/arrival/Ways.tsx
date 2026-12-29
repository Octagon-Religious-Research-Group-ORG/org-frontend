import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'

type Place = 'none' | 'top' | 'between' | 'foot'

/**
 * The way up and the way down, of the page or of a long card (`of`). Where everything fits the window there is
 * nothing to show. The one with nowhere to go is dimmed and keeps the keyboard's place.
 */
export function Ways({
  words,
  of,
}: {
  words: { up: string; down: string }
  of?: RefObject<HTMLElement | null>
}) {
  const [place, setPlace] = useState<Place>('none')

  useEffect(() => {
    const box = of ? of.current : document.documentElement
    if (!box) return
    const look = () => {
      const room = box.scrollHeight - box.clientHeight
      setPlace(
        room < 80
          ? 'none'
          : box.scrollTop < 8
            ? 'top'
            : box.scrollTop > room - 8
              ? 'foot'
              : 'between',
      )
    }
    look()
    const target = of ? box : window
    target.addEventListener('scroll', look, { passive: true })
    const sizes = new ResizeObserver(look)
    sizes.observe(of ? box : document.body)
    return () => {
      target.removeEventListener('scroll', look)
      sizes.disconnect()
    }
  }, [of])

  if (place === 'none') return null

  const go = (down: boolean) => {
    const box = of ? of.current : document.documentElement
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    box?.scrollTo({
      top: down ? box.scrollHeight : 0,
      behavior: calm ? 'instant' : 'smooth',
    })
  }

  return (
    <>
      <button
        type="button"
        className="corner-way"
        aria-label={words.up}
        title={words.up}
        aria-disabled={place === 'top'}
        onClick={() => go(false)}
      >
        <ArrowUp size={18} aria-hidden />
      </button>
      <button
        type="button"
        className="corner-way"
        aria-label={words.down}
        title={words.down}
        aria-disabled={place === 'foot'}
        onClick={() => go(true)}
      >
        <ArrowDown size={18} aria-hidden />
      </button>
    </>
  )
}
