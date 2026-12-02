type Props = {
  className?: string
  /** Background colour behind the logo – the ridge is filled with it so it "cuts" the line. */
  bg?: string
  sun?: string
}

/** कhood wordmark, drawn from the original SVG. Colour comes from `currentColor`. */
export default function Logo({ className = '', bg = 'var(--color-crimson)', sun = 'var(--color-sun)' }: Props) {
  return (
    <svg viewBox="-20 -95 840 300" className={`kh-logo ${className}`} role="img" aria-label="कhood">
      <circle cx="590" cy="-46" r="26" fill={sun} />
      <path className="ridge" fill={bg} d="M436 50 L500 -36 L524 -8 L552 -58 L622 50" />
      <path className="st" d="M112 114 C80 80 30 86 28 128 C26 166 76 170 112 130" />
      <path className="st" strokeLinecap="round" d="M112 118 C150 90 198 102 194 142 C190 176 150 184 128 166" />
      <path className="st" d="M243 190 V128 C243 70 330 70 330 128 V190" />
      <circle className="st" cx="428" cy="124" r="54" />
      <circle className="st" cx="576" cy="124" r="54" />
      <circle className="st" cx="718" cy="124" r="54" />
      <rect className="ink" x="-4" y="40" width="808" height="20" />
      <rect className="ink" x="100" y="58" width="24" height="132" />
      <path className="ink" d="M231 -10 L255 -22 L255 190 L231 190 Z" />
      <path className="ink" d="M766 -10 L790 -22 L790 190 L766 190 Z" />
    </svg>
  )
}
