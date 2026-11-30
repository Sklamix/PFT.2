import { DEMO } from './demo-data'

/**
 * Deterministic inline chart: a fixed series, no Math.random / Date.now in the
 * render path. `id` keeps gradient ids unique when several charts share a page.
 */
const SERIES = [
  25_180, 25_240, 25_210, 25_320, 25_400, 25_380, 25_520, 25_610, 25_580, 25_720, 25_810, 25_760,
  25_900, 26_020, 25_980, 26_140, 26_260, 26_210, 26_380, 26_520, 26_460, 26_640, 26_780, 26_720,
  26_900, 27_040, 26_980, 27_160, 27_280, 27_284.6,
]

const WIDTH = 640
const HEIGHT = 220
const MIN = Math.min(...SERIES) - 120
const MAX = Math.max(...SERIES) + 120

const x = (index: number) => (index / (SERIES.length - 1)) * WIDTH
const y = (value: number) => ((MAX - value) / (MAX - MIN)) * HEIGHT

const LINE = SERIES.map((value, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(' ')
const AREA = `${LINE} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`
const STOP_LOSS_Y = y(DEMO.startingBalance + 820)

export function TerminalChart({ id, className = 'h-52 w-full' }: { id: string; className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label="Demo equity curve rising from $25,000 to $27,284.60"
    >
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.38" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-stroke`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="var(--highlight)" />
          <stop offset="100%" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1="0"
          x2={WIDTH}
          y1={HEIGHT * ratio}
          y2={HEIGHT * ratio}
          stroke="var(--border)"
          strokeDasharray="3 6"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <line
        x1="0"
        x2={WIDTH}
        y1={STOP_LOSS_Y}
        y2={STOP_LOSS_Y}
        stroke="var(--danger)"
        strokeOpacity="0.8"
        strokeDasharray="4 5"
        vectorEffect="non-scaling-stroke"
      />
      <path d={AREA} fill={`url(#${id}-fill)`} />
      <path d={LINE} fill="none" stroke={`url(#${id}-stroke)`} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
