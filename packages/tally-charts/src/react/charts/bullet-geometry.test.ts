import { describe, expect, it } from 'vitest'
import { type BulletInput, bandLevels, bulletGeometry } from './bullet-geometry'

const base: BulletInput = {
  value: NaN,
  target: NaN,
  forecast: NaN,
  ranges: undefined,
  min: undefined,
  max: undefined,
  good: 'up',
}
const make = (over: Partial<BulletInput>): BulletInput => ({ ...base, ...over })

describe('bandLevels', () => {
  it('shades one band as the lightest', () => {
    expect(bandLevels(1, 'up')).toEqual([3])
    expect(bandLevels(1, 'down')).toEqual([3])
  })
  it('shades two bands', () => {
    expect(bandLevels(2, 'up')).toEqual([1, 3])
    expect(bandLevels(2, 'down')).toEqual([3, 1])
  })
  it('shades three bands', () => {
    expect(bandLevels(3, 'up')).toEqual([1, 2, 3])
    expect(bandLevels(3, 'down')).toEqual([3, 2, 1])
  })
})

describe('bulletGeometry targets table', () => {
  it('gross margin', () => {
    const g = bulletGeometry(make({ value: 36, target: 32, ranges: [20, 32, 50] }))
    expect(g.max).toBe(50)
    expect(g.value).toBeCloseTo(0.72)
    expect(g.target).toBeCloseTo(0.64)
    expect(g.bands.map((b) => b.to)).toEqual([0.4, 0.64, 1])
    expect(g.bands.map((b) => b.level)).toEqual([1, 2, 3])
    expect(g.status).toBe('met')
    expect(g.delta).toBeCloseTo(4)
    expect(g.level).toBe(3)
  })
  it('on-time completion', () => {
    const g = bulletGeometry(make({ value: 84, target: 90, ranges: [70, 90, 100] }))
    expect(g.value).toBeCloseTo(0.84)
    expect(g.target).toBeCloseTo(0.9)
    expect(g.status).toBe('missed')
    expect(g.delta).toBeCloseTo(-6)
    expect(g.level).toBe(2)
  })
  it('crew utilization', () => {
    const g = bulletGeometry(make({ value: 78, target: 75, ranges: [60, 80, 100] }))
    expect(g.value).toBeCloseTo(0.78)
    expect(g.target).toBeCloseTo(0.75)
    expect(g.status).toBe('met')
    expect(g.delta).toBeCloseTo(3)
    expect(g.level).toBe(2)
  })
  it('revenue with a forecast', () => {
    const g = bulletGeometry(
      make({
        value: 1520000,
        target: 2000000,
        forecast: 1840000,
        ranges: [1200000, 1800000, 2400000],
      }),
    )
    expect(g.value).toBeCloseTo(1.52 / 2.4)
    expect(g.forecastEnd).toBeCloseTo(1.84 / 2.4)
    expect(g.target).toBeCloseTo(2 / 2.4)
    expect(g.compared).toBe(1840000)
    expect(g.status).toBe('missed')
    expect(g.delta).toBeCloseTo(-160000)
    expect(g.level).toBe(3)
  })
})

describe('bulletGeometry scale', () => {
  it('defaults max to 1.1 times the largest figure and draws a track', () => {
    const g = bulletGeometry(make({ value: 40, target: 50 }))
    expect(g.max).toBeCloseTo(55)
    expect(g.bands).toEqual([{ from: 0, to: 1, level: 3 }])
    expect(g.rangesValid).toBe(true)
    expect(g.level).toBeUndefined()
  })
  it('grows a default max to a value above the last range', () => {
    const g = bulletGeometry(make({ value: 60, ranges: [20, 32, 50] }))
    expect(g.max).toBe(60)
    expect(g.bands[2]!.to).toBe(1)
    expect(g.bands[0]!.to).toBeCloseTo(20 / 60)
    expect(g.bands[1]!.to).toBeCloseTo(32 / 60)
    expect(g.level).toBe(3)
  })
  it('clamps above an explicit max', () => {
    const g = bulletGeometry(make({ value: 60, max: 50 }))
    expect(g.value).toBe(1)
    expect(g.outside).toBe(true)
  })
  it('clamps below an explicit min', () => {
    const g = bulletGeometry(make({ value: 5, min: 10, max: 50 }))
    expect(g.value).toBe(0)
    expect(g.outside).toBe(true)
  })
  it('is not outside when everything fits', () => {
    expect(bulletGeometry(make({ value: 5, max: 50 })).outside).toBe(false)
  })
  it('is not drawable when max equals min', () => {
    expect(bulletGeometry(make({ value: 50, min: 50, max: 50 })).drawable).toBe(false)
  })
  it('stays drawable with no figures at all', () => {
    const g = bulletGeometry(base)
    expect(g.drawable).toBe(true)
    expect(g.max).toBe(g.min + 1)
    expect(g.value).toBeNaN()
    expect(g.status).toBe('none')
    expect(g.delta).toBeNaN()
  })
  it('uses min + 1 when 1.1 times the largest figure is not above min', () => {
    const g = bulletGeometry(make({ value: -5, min: 0 }))
    expect(g.max).toBe(1)
    expect(g.value).toBe(0)
  })
  it('leaves headroom from the scale start on a negative scale', () => {
    // min + (largest − min) × 1.1 = −10 + 5 × 1.1.
    const g = bulletGeometry(make({ value: -5, target: -8, min: -10 }))
    expect(g.max).toBeCloseTo(-4.5)
    expect(g.value).toBeCloseTo(5 / 5.5)
    expect(g.value).toBeLessThan(1)
  })
  it('leaves headroom from a positive scale start', () => {
    const g = bulletGeometry(make({ value: 40, min: 20 }))
    expect(g.max).toBeCloseTo(42)
  })
  it('uses min + 1 when the headroom rule is not above min', () => {
    const g = bulletGeometry(make({ value: -12, min: -10 }))
    expect(g.max).toBe(-9)
  })
  it('never yields a negative fraction', () => {
    const g = bulletGeometry(make({ value: -8, target: -3, forecast: -1, min: 0, max: 50 }))
    for (const f of [g.value, g.target, g.forecastEnd]) {
      if (!Number.isNaN(f)) expect(f).toBeGreaterThanOrEqual(0)
    }
    expect(g.value).toBe(0)
    expect(g.target).toBe(0)
    for (const b of g.bands) {
      expect(b.from).toBeGreaterThanOrEqual(0)
      expect(b.to).toBeGreaterThanOrEqual(b.from)
    }
  })
})

describe('bulletGeometry boundaries and direction', () => {
  const ranges = [20, 32, 50]
  it('puts a figure on a band end in the better band for up', () => {
    const g = bulletGeometry(make({ value: 32, target: 32, ranges }))
    expect(g.level).toBe(3)
    expect(g.status).toBe('met')
  })
  it('puts a figure on a band end in the better band for down', () => {
    const g = bulletGeometry(make({ value: 32, target: 32, ranges, good: 'down' }))
    expect(g.level).toBe(2)
    expect(g.status).toBe('met')
  })
  it('misses for down when above the target', () => {
    const g = bulletGeometry(make({ value: 40, target: 32, ranges, good: 'down' }))
    expect(g.status).toBe('missed')
    expect(g.level).toBe(1)
  })
})

describe('bulletGeometry ranges validation', () => {
  it.each([
    ['descending', [50, 20]],
    ['with NaN', [20, NaN]],
    ['four numbers', [1, 2, 3, 4]],
    ['empty', []],
    ['not above min', [0]],
  ])('falls back to a track for %s ranges', (_, ranges) => {
    const g = bulletGeometry(make({ value: 5, min: 0, ranges }))
    expect(g.rangesValid).toBe(false)
    expect(g.bands).toEqual([{ from: 0, to: 1, level: 3 }])
  })
  it('treats undefined ranges as valid', () => {
    expect(bulletGeometry(make({ value: 5, ranges: undefined })).rangesValid).toBe(true)
  })
})

describe('bulletGeometry forecast', () => {
  it('has no hatch when the forecast is not above the value, yet compares it', () => {
    const g = bulletGeometry(make({ value: 50, forecast: 40, target: 45, max: 100 }))
    expect(g.forecastEnd).toBeNaN()
    expect(g.compared).toBe(40)
    expect(g.status).toBe('missed')
  })
  it('ends the hatch at 1 beyond an explicit max', () => {
    const g = bulletGeometry(make({ value: 50, forecast: 150, max: 100 }))
    expect(g.forecastEnd).toBe(1)
    expect(g.outside).toBe(true)
  })
})

describe('bulletGeometry follow-ups', () => {
  it('places a value on a scale with a nonzero min', () => {
    expect(bulletGeometry(make({ value: 30, min: 10, max: 50 })).value).toBeCloseTo(0.5)
  })
  it('has no bands when the scale cannot be drawn', () => {
    const g = bulletGeometry(make({ value: 50, ranges: [20, 32, 50], min: 50, max: 50 }))
    expect(g.drawable).toBe(false)
    expect(g.bands).toEqual([])
  })
  it('orders the band levels darkest last under good down', () => {
    const g = bulletGeometry(make({ value: 10, ranges: [20, 32, 50], good: 'down' }))
    expect(g.bands.map((b) => b.level)).toEqual([3, 2, 1])
    expect(bulletGeometry(make({ value: 10, ranges: [20, 50], good: 'down' })).bands).toEqual([
      { from: 0, to: 0.4, level: 3 },
      { from: 0.4, to: 1, level: 1 },
    ])
  })
  it('leaves a row with a single range ungraded, like a track', () => {
    const g = bulletGeometry(make({ value: 30, target: 20, ranges: [50] }))
    expect(g.rangesValid).toBe(true)
    expect(g.max).toBe(50)
    expect(g.bands).toEqual([{ from: 0, to: 1, level: 3 }])
    expect(g.level).toBeUndefined()
  })
  it('grades two bands', () => {
    expect(bulletGeometry(make({ value: 30, ranges: [20, 50] })).level).toBe(3)
    expect(bulletGeometry(make({ value: 10, ranges: [20, 50] })).level).toBe(1)
  })
  it('has no status with a value but no target', () => {
    const g = bulletGeometry(make({ value: 30, ranges: [20, 50] }))
    expect(g.status).toBe('none')
    expect(g.delta).toBeNaN()
  })
  it('meets a target exactly under good down', () => {
    const g = bulletGeometry(make({ value: 40, target: 40, max: 100, good: 'down' }))
    expect(g.status).toBe('met')
    expect(g.delta).toBe(0)
  })
  it('extends the last band to an explicit max past the ranges', () => {
    const g = bulletGeometry(make({ value: 30, ranges: [20, 40], max: 80 }))
    expect(g.bands).toEqual([
      { from: 0, to: 0.25, level: 1 },
      { from: 0.25, to: 1, level: 3 },
    ])
    expect(g.outside).toBe(false)
  })
  it('treats a NaN min as no min when deciding whether a figure is outside', () => {
    const g = bulletGeometry(make({ value: -5, min: Number.NaN, max: 10 }))
    expect(g.min).toBe(0)
    expect(g.outside).toBe(false)
  })
})
