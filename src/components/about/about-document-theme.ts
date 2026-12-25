export function octagonPoints(cx: number, cy: number, radius: number) {
  const points: Array<string> = []
  for (let index = 0; index < 8; index++) {
    const angle = (Math.PI / 4) * index - Math.PI / 8
    points.push(
      `${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`,
    )
  }
  return points.join(' ')
}

export const ABOUT_DOCUMENT_STYLES = `
html { scroll-behavior: smooth; }
@keyframes ab-rise {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: none; }
}
.ab-rise { opacity: 0; animation: ab-rise 720ms cubic-bezier(0.2,0.7,0.2,1) forwards; }
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .ab-rise { animation: none; opacity: 1; transform: none; }
}
`
