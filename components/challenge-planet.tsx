/** Pure SVG challenge planet. No hooks, no raster, no external URLs. */

export type PlanetKind = 'mercury' | 'mars' | 'jupiter' | 'earth' | 'saturn'

export function ChallengePlanet({
  kind,
  id,
  className,
}: {
  kind: PlanetKind
  /** Unique gradient id prefix, e.g. `challenge-planet-10000`. */
  id: string
  className?: string
}) {
  const clipId = `${id}-clip`
  const shadeId = `${id}-shade`

  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={shadeId} cx="34%" cy="28%" r="78%">
          <stop offset="0%" stopColor={SPHERE[kind].light} />
          <stop offset="55%" stopColor={SPHERE[kind].mid} />
          <stop offset="100%" stopColor={SPHERE[kind].dark} />
        </radialGradient>
        <clipPath id={clipId}>
          <circle cx="60" cy="60" r="46" />
        </clipPath>
      </defs>

      {kind === 'saturn' ? (
        <ellipse
          cx="60"
          cy="60"
          rx="56"
          ry="17"
          transform="rotate(-18 60 60)"
          fill="none"
          stroke="#9a7a52"
          strokeWidth="8"
          opacity="0.55"
        />
      ) : null}

      <g clipPath={`url(#${clipId})`}>
        <circle cx="60" cy="60" r="46" fill={`url(#${shadeId})`} />
        <Details kind={kind} />
      </g>

      {kind === 'saturn' ? (
        <path
          d="M4 60 A56 17 0 0 1 116 60"
          transform="rotate(-18 60 60)"
          fill="none"
          stroke="#e3c9a1"
          strokeWidth="8"
          strokeLinecap="round"
        />
      ) : null}
    </svg>
  )
}

const SPHERE: Record<PlanetKind, { light: string; mid: string; dark: string }> = {
  mercury: { light: '#b4b8c0', mid: '#8b8f98', dark: '#4b505a' },
  mars: { light: '#d98b6a', mid: '#c96b4a', dark: '#7a2f22' },
  jupiter: { light: '#e8d3a8', mid: '#d8b48a', dark: '#8a5a3c' },
  earth: { light: '#7aa6ff', mid: '#3b82f6', dark: '#0f2d6b' },
  saturn: { light: '#ecd5ad', mid: '#e3c9a1', dark: '#9a7a52' },
}

function Details({ kind }: { kind: PlanetKind }) {
  if (kind === 'mercury') {
    return (
      <>
        {[[72, 38, 6], [48, 66, 8], [76, 72, 5], [58, 48, 4], [42, 88, 5], [84, 58, 3], [66, 86, 4], [50, 100, 3]].map(
          ([cx, cy, r], index) => (
            <circle key={index} cx={cx} cy={cy} r={r} fill="#4b505a" opacity="0.35" />
          ),
        )}
      </>
    )
  }
  if (kind === 'mars') {
    return (
      <>
        <ellipse cx="44" cy="68" rx="12" ry="8" fill="#7a2f22" opacity="0.5" />
        <ellipse cx="78" cy="50" rx="9" ry="6" fill="#7a2f22" opacity="0.45" />
        <ellipse cx="62" cy="92" rx="14" ry="7" fill="#7a2f22" opacity="0.4" />
        <path d="M70 30 A18 18 0 0 1 88 44" fill="none" stroke="#a5442e" strokeWidth="4" opacity="0.5" />
      </>
    )
  }
  if (kind === 'jupiter') {
    return (
      <>
        {[36, 48, 58, 70, 80, 92].map((y) => (
          <rect key={y} x="14" y={y} width="92" height={y % 24 === 12 ? 5 : 7} fill={y % 24 === 12 ? '#9a6a44' : '#c99a64'} opacity="0.45" />
        ))}
        <ellipse cx="78" cy="66" rx="9" ry="6" fill="#b3764f" opacity="0.6" />
      </>
    )
  }
  if (kind === 'earth') {
    return (
      <>
        <path d="M30 52 Q42 40 52 48 Q58 60 46 70 Q34 72 28 62 Q26 56 30 52 Z" fill="#22c55e" opacity="0.85" />
        <path d="M66 40 Q78 34 86 44 Q90 56 80 62 Q70 62 64 54 Q62 46 66 40 Z" fill="#22c55e" opacity="0.8" />
        <path d="M54 84 Q64 78 72 86 Q74 96 64 100 Q54 100 50 92 Q50 88 54 84 Z" fill="#22c55e" opacity="0.75" />
        <ellipse cx="44" cy="36" rx="12" ry="6" fill="#e0f2fe" opacity="0.6" />
        <ellipse cx="78" cy="78" rx="11" ry="6" fill="#e0f2fe" opacity="0.5" />
        <ellipse cx="70" cy="50" rx="8" ry="5" fill="#e0f2fe" opacity="0.5" />
      </>
    )
  }
  return (
    <>
      {[40, 52, 62, 74].map((y) => (
        <rect key={y} x="14" y={y} width="92" height="5" fill="#9a7a52" opacity="0.3" />
      ))}
    </>
  )
}
