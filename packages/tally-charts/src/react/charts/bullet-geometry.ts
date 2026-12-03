export type BulletLevel = 1 | 2 | 3 // 1 = worst = darkest

export interface BulletInput {
  value: number // NaN when missing
  target: number // NaN when missing
  forecast: number // NaN when missing
  ranges: readonly number[] | undefined
  min: number | undefined
  max: number | undefined
  good: 'up' | 'down'
}

export interface BulletBand {
  from: number
  to: number
  level: BulletLevel
}

export interface BulletGeometry {
  min: number
  max: number
  /** false when max <= min: draw texts only. */
  drawable: boolean
  /** Fractions 0–1, clamped; NaN when the number is missing. */
  value: number
  target: number
  /** End of the hatch; NaN unless the forecast is finite and greater than the value. */
  forecastEnd: number
  bands: BulletBand[]
  /** false when `ranges` was given and is invalid (the bands are then one track). */
  rangesValid: boolean
  /** true when a figure lies outside an explicit min or max. */
  outside: boolean
  /** The figure held against the target: the forecast when finite, else the value. */
  compared: number
  status: 'met' | 'missed' | 'none' // 'none' without a finite target or compared figure
  /** compared - target; NaN when status is 'none'. */
  delta: number
  /**
   * Level of the band the compared figure is in; undefined on a track, with a single band, or
   * when the figure is NaN.
   */
  level: BulletLevel | undefined
}

/** Shade of each band, left to right: [3], [1, 3], [1, 2, 3] for 'up'; reversed for 'down'. */
export function bandLevels(count: 1 | 2 | 3, good: 'up' | 'down'): BulletLevel[] {
  const up: BulletLevel[] = count === 1 ? [3] : count === 2 ? [1, 3] : [1, 2, 3]
  return good === 'up' ? up : up.reverse()
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))

export function bulletGeometry(input: BulletInput): BulletGeometry {
  const { value, target, forecast, ranges, good } = input
  const explicitMin = input.min !== undefined && Number.isFinite(input.min)
  const min = explicitMin ? (input.min as number) : 0
  const explicitMax = input.max !== undefined && Number.isFinite(input.max) ? input.max : undefined

  const rangesValid =
    ranges === undefined ||
    (ranges.length >= 1 &&
      ranges.length <= 3 &&
      ranges.every((r, i) => Number.isFinite(r) && r > min && (i === 0 || r > ranges[i - 1]!)))
  const edges = ranges !== undefined && rangesValid ? ranges : []

  const figures = [value, target, forecast].filter(Number.isFinite)
  const largest = figures.length > 0 ? Math.max(...figures) : NaN

  let max: number
  if (explicitMax !== undefined) {
    max = explicitMax
  } else {
    // Headroom from the scale start: 1.1 times the distance from min to the largest figure.
    const headroom = min + (largest - min) * 1.1
    const fromScale =
      edges.length > 0
        ? edges[edges.length - 1]!
        : Number.isFinite(headroom) && headroom > min
          ? headroom
          : min + 1
    max = Number.isFinite(largest) && largest > fromScale ? largest : fromScale
  }

  const drawable = max > min
  const span = max - min
  const fraction = (x: number): number =>
    drawable && Number.isFinite(x) ? clamp01((x - min) / span) : NaN

  const levels = bandLevels((edges.length || 1) as 1 | 2 | 3, good)
  const bands: BulletBand[] = []
  if (drawable) {
    let from = 0
    levels.forEach((level, i) => {
      const to = i === levels.length - 1 ? 1 : Math.max(from, fraction(edges[i]!))
      bands.push({ from, to, level })
      from = to
    })
  }

  const outside = figures.some(
    (f) => (explicitMin && f < min) || (explicitMax !== undefined && f > max),
  )

  const compared = Number.isFinite(forecast) ? forecast : value
  const hasStatus = Number.isFinite(target) && Number.isFinite(compared)
  const status: BulletGeometry['status'] = !hasStatus
    ? 'none'
    : (good === 'up' ? compared >= target : compared <= target)
      ? 'met'
      : 'missed'

  // One band grades nothing, like a track: it has no band name.
  let level: BulletLevel | undefined
  if (edges.length > 1 && Number.isFinite(compared)) {
    // A figure on a band end is in the better band; beyond either end, the nearest band.
    let index = 0
    for (let i = 0; i < edges.length - 1; i++) {
      if (good === 'up' ? compared >= edges[i]! : compared > edges[i]!) index = i + 1
    }
    level = levels[index]
  }

  return {
    min,
    max,
    drawable,
    value: fraction(value),
    target: fraction(target),
    forecastEnd: Number.isFinite(forecast) && forecast > value ? fraction(forecast) : NaN,
    bands,
    rangesValid,
    outside,
    compared,
    status,
    delta: hasStatus ? compared - target : NaN,
    level,
  }
}
