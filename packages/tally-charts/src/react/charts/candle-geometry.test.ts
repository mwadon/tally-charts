import { describe, expect, it } from 'vitest'
import { linearScale } from '../../core/linear'
import {
  candleShape,
  MAX_BODY,
  PANE_GAP,
  priceDomain,
  readCandle,
  splitPanes,
} from './candle-geometry'

describe('readCandle', () => {
  it('reads an up candle', () => {
    expect(readCandle(10, 14, 9, 12)).toEqual({
      open: 10,
      high: 14,
      low: 9,
      close: 12,
      up: true,
      widened: false,
    })
  })
  it('reads a down candle', () => {
    expect(readCandle(12, 14, 9, 10)?.up).toBe(false)
  })
  it('counts a close equal to the open as up', () => {
    expect(readCandle(10, 11, 9, 10)?.up).toBe(true)
  })
  it.each([
    [Number.NaN, 14, 9, 12],
    [10, Number.NaN, 9, 12],
    [10, 14, Number.POSITIVE_INFINITY, 12],
    [10, 14, 9, Number.NaN],
  ])('skips a row with a price that is not finite (%s, %s, %s, %s)', (o, h, l, c) => {
    expect(readCandle(o, h, l, c)).toBeUndefined()
  })
  it('moves a high below the body and a low above it to the body edge', () => {
    expect(readCandle(10, 11, 9.5, 12)).toMatchObject({ high: 12, low: 9.5, widened: true })
    expect(readCandle(10, 13, 11, 12)).toMatchObject({ high: 13, low: 10, widened: true })
  })
})

describe('priceDomain', () => {
  it('covers every low and high with nice ends, without zero', () => {
    const candles = [readCandle(62, 62.8, 61.6, 62.4), readCandle(62.4, 71, 62, 70.2)]
    expect(priceDomain(candles)).toEqual([60, 72])
  })
  it('skips missing candles', () => {
    expect(priceDomain([undefined, readCandle(10, 14, 9, 12)])).toEqual([9, 14])
  })
  it('falls back to [0, 1] without candles', () => {
    expect(priceDomain([undefined])).toEqual([0, 1])
  })
})

describe('splitPanes', () => {
  it('keeps the whole plot for the prices without a volume', () => {
    expect(splitPanes(236, false)).toEqual({ price: 236, volumeTop: 236, volume: 0 })
  })
  it('gives the volume a fifth of the plot under a gap', () => {
    expect(splitPanes(236, true)).toEqual({
      price: 236 - 47 - PANE_GAP,
      volumeTop: 189,
      volume: 47,
    })
  })
  it('keeps the volume between 24 and 56 px', () => {
    expect(splitPanes(100, true).volume).toBe(24)
    expect(splitPanes(600, true).volume).toBe(56)
  })
  it('drops the volume from a plot under 72 px', () => {
    expect(splitPanes(71, true)).toEqual({ price: 71, volumeTop: 71, volume: 0 })
  })
})

describe('candleShape', () => {
  // 10 px per unit: 20 at the top (0), 0 at the bottom (200).
  const scale = linearScale([0, 20], [200, 0])
  const candle = (o: number, h: number, l: number, c: number) => {
    const read = readCandle(o, h, l, c)
    if (!read) throw new Error('not a candle')
    return read
  }

  it('draws the wick from the high to the low and the body between open and close', () => {
    expect(candleShape(scale, candle(10, 14, 9, 12), 50, 12)).toEqual({
      x: 50,
      wickTop: 60,
      wickBottom: 110,
      body: { x: 44, y: 80, width: 12, height: 20 },
    })
  })
  it('draws a down candle with the same body', () => {
    expect(candleShape(scale, candle(12, 14, 9, 10), 50, 12).body).toEqual({
      x: 44,
      y: 80,
      width: 12,
      height: 20,
    })
  })
  it('keeps a flat body 1 px high, centred on its price', () => {
    expect(candleShape(scale, candle(10, 11, 9, 10), 50, 12).body).toMatchObject({
      y: 99.5,
      height: 1,
    })
  })
  it('caps the body width and never draws it under 1 px', () => {
    expect(candleShape(scale, candle(10, 14, 9, 12), 50, 80).body).toMatchObject({
      x: 50 - MAX_BODY / 2,
      width: MAX_BODY,
    })
    expect(candleShape(scale, candle(10, 14, 9, 12), 50, 0.4).body.width).toBe(1)
  })
  it('clamps prices outside the domain to the pane', () => {
    const shape = candleShape(scale, candle(18, 30, -5, 25), 50, 12)
    expect(shape.wickTop).toBe(0)
    expect(shape.wickBottom).toBe(200)
    expect(shape.body).toMatchObject({ y: 0, height: 20 })
    // A flat body at the pane's edge stays inside it.
    expect(candleShape(scale, candle(0, 1, 0, 0), 50, 12).body).toMatchObject({ y: 199, height: 1 })
  })
})
