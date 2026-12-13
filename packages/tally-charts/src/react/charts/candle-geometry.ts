import { type LinearScale, niceDomain } from '../../core/linear'
import { inferLinearDomain } from '../../core/scale'

/** One period's prices, as drawn: the wick always covers the body. */
export interface Candle {
  open: number
  high: number
  low: number
  close: number
  /** The close is at or above the open. */
  up: boolean
  /** The data had a high below, or a low above, the open or the close. */
  widened: boolean
}

/**
 * The candle of one row, or undefined when any of the four prices is not a finite number. A high
 * below the body, or a low above it, is moved to the body's edge.
 */
export function readCandle(
  open: number,
  high: number,
  low: number,
  close: number,
): Candle | undefined {
  if (![open, high, low, close].every(Number.isFinite)) return undefined
  const top = Math.max(open, close)
  const bottom = Math.min(open, close)
  return {
    open,
    close,
    high: Math.max(high, top),
    low: Math.min(low, bottom),
    up: close >= open,
    widened: high < top || low > bottom,
  }
}

/** The price domain: every low and high, rounded out to tick values. Zero is not included. */
export function priceDomain(
  candles: readonly (Candle | undefined)[],
  ticks?: number,
): [number, number] {
  const values: number[] = []
  for (const candle of candles) if (candle) values.push(candle.low, candle.high)
  return niceDomain(inferLinearDomain(values, false), ticks)
}

/** Space between the price pane and the volume pane in px. */
export const PANE_GAP = 12

/** The plot split into the price pane (from 0) and, below a gap, the volume pane. */
export interface Panes {
  /** Height of the price pane. */
  price: number
  /** Top of the volume pane; the plot height when there is none. */
  volumeTop: number
  /** Height of the volume pane; 0 when there is none. */
  volume: number
}

/** The volume pane takes a fifth of the plot, between 24 and 56 px; a plot under 72 px has none. */
export function splitPanes(innerHeight: number, hasVolume: boolean): Panes {
  if (!hasVolume || innerHeight < 72)
    return { price: innerHeight, volumeTop: innerHeight, volume: 0 }
  const volume = Math.min(56, Math.max(24, Math.round(innerHeight * 0.2)))
  return { price: innerHeight - volume - PANE_GAP, volumeTop: innerHeight - volume, volume }
}

/** Widest body in px, so a chart of few candles doesn't draw slabs. */
export const MAX_BODY = 24

export interface CandleShape {
  /** Centre of the candle. */
  x: number
  /** The wick: from the high to the low. */
  wickTop: number
  wickBottom: number
  /** The body: between the open and the close, at least 1 px high. */
  body: { x: number; y: number; width: number; height: number }
}

/** A candle in px: `center` is the middle of its band and `bandwidth` the band's width. */
export function candleShape(
  scale: LinearScale,
  candle: Candle,
  center: number,
  bandwidth: number,
): CandleShape {
  const [r0, r1] = scale.range()
  const lo = Math.min(r0, r1)
  const hi = Math.max(r0, r1)
  const px = (value: number) => Math.min(hi, Math.max(lo, scale(value)))
  const a = px(candle.open)
  const b = px(candle.close)
  const width = Math.max(1, Math.min(MAX_BODY, bandwidth))
  const height = Math.max(1, Math.abs(a - b))
  // A flat body (open = close) stays centred on its price, inside the pane.
  const y = Math.min(hi - height, Math.max(lo, Math.min(a, b) - (height - Math.abs(a - b)) / 2))
  return {
    x: center,
    wickTop: Math.min(px(candle.high), px(candle.low)),
    wickBottom: Math.max(px(candle.high), px(candle.low)),
    body: { x: center - width / 2, y, width, height },
  }
}
