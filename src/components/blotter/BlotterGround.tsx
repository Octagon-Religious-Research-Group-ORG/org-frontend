import type { CSSProperties } from 'react'
import { octagonPoints } from '#/components/about/about-document-theme'

/**
 * The printed sheet behind every page: ORG's eight colours as light, its octagon in rings, and the
 * perforation. It stays still while the tabs pass over it, so each tab picks up the colour it is over.
 * In the classic look it is the plain dark page the site had before, with each page's own accent (blotter.css).
 * `turn` (0 to 7) says which colour is at the top, so each page has its own light.
 */
export function BlotterGround({ turn = 0 }: { turn?: number }) {
  return (
    <div
      aria-hidden
      className="blotter-ground"
      data-turn={turn}
      style={{ '--turn': turn } as CSSProperties}
    >
      <svg viewBox="0 0 1000 1000">
        {[480, 400, 320, 240, 160, 80].map((radius) => (
          <polygon key={radius} points={octagonPoints(500, 500, radius)} />
        ))}
      </svg>
    </div>
  )
}
