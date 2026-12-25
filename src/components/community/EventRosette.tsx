import type { ReactNode } from 'react'
import type { EventMark } from '#/lib/content-types'

/** The marks, drawn here: no photograph, no instrument, nothing that shows how a thing is done. */
const MARKS: Record<EventMark, ReactNode> = {
  // Three rising lines
  vapor: (
    <>
      <path d="M-7 11c-5-6 4-9 0-15s3-7 1-10" />
      <path d="M0 11c-5-6 4-9 0-15s3-7 1-10" />
      <path d="M7 11c-5-6 4-9 0-15s3-7 1-10" />
    </>
  ),
  // A light beneath a surface
  beneath: (
    <>
      <path d="M-13-5c4-3 9-3 13 0s9 3 13 0" />
      <circle cy="5" r="3" />
      <path d="M-7 5a7 7 0 0 0 14 0" />
    </>
  ),
  // A still point over still water
  stillness: (
    <>
      <circle cy="-5" r="5" />
      <path d="M-12 5h24M-8 9h16M-4 13h8" />
    </>
  ),
  // People in a ring
  circle: (
    <>
      <circle r="11" strokeDasharray="1 7.64" strokeWidth="5" />
      <circle r="3" />
    </>
  ),
  fire: (
    <path d="M0-13c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 3-5 4-9 2 1 3 3 3 5 2-3 2-7 1-12Z" />
  ),
  octagon: (
    <>
      <path d="M-5-12h10l7 7v10l-7 7H-5l-7-7V-5Z" />
      <path d="M-2.5-6h5l3.5 3.5v5L2.5 6h-5L-6 2.5v-5Z" />
    </>
  ),
}

const EIGHT = Array.from({ length: 8 }, (_, index) => index * 45)

/** One mark at the heart of an eight-fold figure, so a kind of gathering is known by its shape as well as its colour. */
export function EventRosette({ mark }: { mark: EventMark }) {
  return (
    <svg
      className="cm-rosette"
      viewBox="-64 -64 128 128"
      aria-hidden="true"
      focusable="false"
    >
      <g className="cm-petals-far">
        {EIGHT.map((turn) => (
          <path
            key={turn}
            transform={`rotate(${turn + 22.5})`}
            d="M0-30C13-40 11-54 0-62-11-54-13-40 0-30Z"
          />
        ))}
      </g>
      <g className="cm-petals-near">
        {EIGHT.map((turn) => (
          <path
            key={turn}
            transform={`rotate(${turn})`}
            d="M0-20C10-28 10-42 0-52-10-42-10-28 0-20Z"
          />
        ))}
      </g>
      <circle className="cm-heart" r="22" />
      <g className="cm-mark">{MARKS[mark]}</g>
    </svg>
  )
}
