import type { SVGProps } from 'react'

// Four Nepal symbols, one per answer slot. Order = tile order in the editor and game.
export type AnswerKind = 'mountain' | 'sun' | 'moon' | 'khukuri'
export const ANSWER_KINDS: AnswerKind[] = ['mountain', 'sun', 'moon', 'khukuri']

export const ANSWER_META: Record<AnswerKind, { label: string; bg: string }> = {
  mountain: { label: 'Mountain', bg: 'bg-ans-mountain' },
  sun: { label: 'Sun', bg: 'bg-ans-sun' },
  moon: { label: 'Moon', bg: 'bg-ans-moon' },
  khukuri: { label: 'Khukuri', bg: 'bg-ans-khukuri' },
}

/** Star polygon with `points` rays, as an SVG path. */
function rays(cx: number, cy: number, outer: number, inner: number, points: number, startDeg = -90, spanDeg = 360) {
  // Full star: starts on a tip. Partial fan: starts and ends on the base so the flat side closes cleanly.
  const full = spanDeg === 360
  const steps = full ? points * 2 : points * 2 + 1
  const pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const a = ((startDeg + (spanDeg * i) / (points * 2)) * Math.PI) / 180
    const tip = full ? i % 2 === 0 : i % 2 === 1
    const r = tip ? outer : inner
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`)
  }
  // A partial fan is anchored at its centre so it joins whatever sits below it.
  if (!full) pts.unshift(`${cx} ${cy}`)
  return `M${pts.join(' L')} Z`
}

// Flag sun: 12 rays.
const SUN_PATH = rays(24, 24, 21, 13, 12)
// Flag moon: crescent cupped upward, a half-disc sitting in it, 8 rays rising above.
const MOON_RAYS = rays(24, 29, 15.5, 10, 12, 180, 180)

export function AnswerIcon({ kind, ...props }: { kind: AnswerKind } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" role="img" aria-label={ANSWER_META[kind].label} {...props}>
      {kind === 'mountain' && (
        <g>
          <path d="M1 43 L9 31 L12 32 L17 23 L20 24 L27 6 L30 12 L33 11 L38 22 L41 21 L47 43 Z" />
          {/* shaded faces give the peak its snowy, Himalayan look */}
          <path
            fill="black"
            fillOpacity="0.28"
            d="M27 6 L30 12 L33 11 L38 22 L41 21 L47 43 L31 43 L33 35 L29 30 L32 24 L28 19 L29 13 Z M17 23 L20 24 L22 30 L18 36 L19 43 L12 43 L16 33 Z"
          />
        </g>
      )}
      {kind === 'sun' && <path d={SUN_PATH} />}
      {kind === 'moon' && (
        <g>
          {/* deep crescent bowl, horns up */}
          <path d="M2.5 20 A21.5 21.5 0 0 0 45.5 20 A21.5 12 0 0 1 2.5 20 Z" />
          {/* rayed disc sunk into the bowl: its lower half merges with the crescent */}
          <path d={MOON_RAYS} />
          <circle cx="24" cy="29" r="10" />
        </g>
      )}
      {kind === 'khukuri' && (
        <g transform="translate(24 24) scale(0.8) translate(-24 -24)">
          <Khukuri />
          <g transform="translate(48 0) scale(-1 1)">
            <Khukuri />
          </g>
        </g>
      )}
    </svg>
  )
}

/**
 * One khukuri. Drawn flat (handle left, blade right, edge down) with the bolster at 0,0,
 * then rotated so the handle sits bottom-left and the blade rises to the top-right.
 */
function Khukuri() {
  return (
    <g transform="translate(16.5 32) rotate(-62)">
      {/* blade: short neck, then a ~40° khukuri bend into a long leaf blade, widest ~2/3 along, sharp tip */}
      <path d="M0 -1.2 C5 -1.8 9.5 -2 12.5 -0.6 C20 5 28 11.5 36 19 C32.5 19.6 27 18 23.6 15.8 C19.5 13 16 7.5 12.9 4 C11 4.2 9 4.3 7 4.3 L5.2 4.4 L4.2 5.8 L2.8 4 L0 3.8 Z" />
      {/* bolster */}
      <rect x="-2.2" y="-2" width="2.8" height="7.2" rx="0.8" />
      {/* handle with flared pommel */}
      <path d="M-2 -1.3 L-10.5 -1.6 C-13 -2 -14.4 0.6 -13.8 4.4 C-12.4 5.2 -11.5 5 -10.5 4.6 L-2 4.6 Z" />
      {/* carved rings */}
      <path fill="black" fillOpacity="0.3" d="M-5 -1.5 h1.2 v6.2 h-1.2 Z M-8.4 -1.6 h1.2 v6.3 h-1.2 Z" />
    </g>
  )
}
