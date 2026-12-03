import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Profiler } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFormatter, type FormatSpec } from '../../core/format'
import { CHAR_WIDTH } from '../../core/text'
import { ChartsProvider } from '../ChartsProvider'
import { BulletChart, type BulletChartProps } from './BulletChart'
import { TEXT_GAP } from './row-layout'

type Measure = {
  name: string
  value: unknown
  target?: number
  ranges?: unknown
  forecast?: number
  format?: FormatSpec
  good?: 'up' | 'down'
  min?: number
  max?: number
}

const PCT: FormatSpec = { preset: 'percent', digits: 0 }
const targets: Measure[] = [
  { name: 'Gross margin', value: 36, target: 32, ranges: [20, 32, 50], format: PCT },
  { name: 'On-time completion', value: 84, target: 90, ranges: [70, 90, 100], format: PCT },
  { name: 'Crew utilization', value: 78, target: 75, ranges: [60, 80, 100], format: PCT },
  {
    name: 'Revenue, full year',
    value: 1520000,
    target: 2000000,
    ranges: [1200000, 1800000, 2400000],
    forecast: 1840000,
    format: 'currency-compact',
  },
]

/**
 * The "targets" value column: the widest right-hand text, "−$160K forecast", at the estimated
 * 13 px width plus the gap between text columns (wider than the 96 px minimum). The plot is what
 * the 160 px label column and that column leave of 640.
 */
const LONGEST = `${createFormatter('currency-compact', { signed: true })(-160000)} forecast`
const TARGETS_VALUE_COLUMN = Math.max(96, LONGEST.length * CHAR_WIDTH + TEXT_GAP)
const W = 640 - 160 - TARGETS_VALUE_COLUMN
/** The plot of data whose figures all fit the 96 px minimum value column. */
const W_SHORT = 640 - 160 - 96

function renderBullet(props: Partial<BulletChartProps<Measure>> = {}) {
  return render(
    <BulletChart<Measure>
      data={targets}
      label="name"
      value={(d) => d.value as number}
      target="target"
      ranges={(d) => d.ranges as readonly number[] | undefined}
      forecast="forecast"
      rowFormat="format"
      min="min"
      max="max"
      rowGood="good"
      width={640}
      title="Operating targets"
      animate={false}
      {...props}
    />,
  )
}

const parts = (root: Element, selector: string) => [...root.querySelectorAll(selector)]
const num = (el: Element | undefined, name: string) => Number(el?.getAttribute(name))
const bands = (root: Element) => parts(root, '[data-ch-part="bullet-band"]')
/** Bands grouped by row (by their y), top to bottom. */
const bandRows = (root: Element) => {
  const rows = new Map<number, Element[]>()
  for (const band of bands(root)) {
    const y = num(band, 'y')
    rows.set(y, [...(rows.get(y) ?? []), band])
  }
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, row]) => row)
}
const levels = (row: Element[]) => row.map((b) => b.getAttribute('data-ch-level'))
const bars = (root: Element) => parts(root, '[data-ch-part="bullet-bar"] [data-ch-part="bar"]')
const ticks = (root: Element) => parts(root, '[data-ch-part="bullet-target"]')
const forecasts = (root: Element) => parts(root, '[data-ch-part="bullet-forecast"]')
const column = (root: Element, side: 'left' | 'right') =>
  parts(root, `[data-ch-part="row-labels"][data-ch-side="${side}"]`)
const texts = (root: Element, side: 'left' | 'right', part = 'row-label') =>
  column(root, side).flatMap((g) => parts(g, `[data-ch-part="${part}"]`).map((t) => t.textContent))

const pct = createFormatter(PCT)
const pts = createFormatter({ preset: 'pts', digits: 0 }, { signed: true })
const money = createFormatter('currency-compact')
const moneySigned = createFormatter('currency-compact', { signed: true })

const quiet = () => vi.spyOn(console, 'warn').mockImplementation(() => {})
const warned = (spy: ReturnType<typeof quiet>, text: string) =>
  spy.mock.calls.filter((call) => String(call[0]).includes(text))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('<BulletChart> marks', () => {
  it('draws three bands per row, sized from the band ends', () => {
    const { container } = renderBullet()
    const rows = bandRows(container)
    expect(rows).toHaveLength(4)
    const ends = [
      [0.4, 0.64, 1],
      [0.7, 0.9, 1],
      [0.6, 0.8, 1],
      [0.5, 0.75, 1],
    ]
    rows.forEach((row, i) => {
      expect(levels(row)).toEqual(['1', '2', '3'])
      let from = 0
      row.forEach((band, j) => {
        const to = ends[i]?.[j] as number
        expect(num(band, 'x')).toBeCloseTo(from * W)
        expect(num(band, 'width')).toBeCloseTo((to - from) * W)
        expect(num(band, 'height')).toBe(20)
        // Centred in the 60 px row.
        expect(num(band, 'y')).toBe(i * 60 + 20)
        from = to
      })
    })
  })

  it('draws the result bars 8 px high, from the value fractions, in the status tone', () => {
    const { container } = renderBullet()
    const drawn = bars(container)
    expect(drawn.map((b) => num(b, 'width'))).toEqual([
      expect.closeTo(0.72 * W),
      expect.closeTo(0.84 * W),
      expect.closeTo(0.78 * W),
      expect.closeTo((1.52 / 2.4) * W),
    ])
    expect(drawn.map((b) => num(b, 'x'))).toEqual([0, 0, 0, 0])
    expect(drawn.map((b) => num(b, 'height'))).toEqual([8, 8, 8, 8])
    expect(drawn.map((b) => num(b, 'y'))).toEqual([26, 86, 146, 206])
    expect(drawn.map((b) => b.getAttribute('data-ch-tone'))).toEqual([
      'accent',
      'loss',
      'accent',
      'accent',
    ])
  })

  it('hatches the forecast from the value to the forecast, on the forecast row only', () => {
    const { container } = renderBullet()
    const [hatch] = forecasts(container)
    expect(forecasts(container)).toHaveLength(1)
    expect(num(hatch, 'x')).toBeCloseTo((1.52 / 2.4) * W)
    expect(num(hatch, 'width')).toBeCloseTo((0.32 / 2.4) * W)
    expect(num(hatch, 'y')).toBe(206)
    expect(num(hatch, 'height')).toBe(8)
    expect(hatch).toHaveAttribute('data-ch-fill', 'hatch')
    expect(hatch?.getAttribute('fill')).toMatch(/^url\(#.*-hatch-accent\)$/)
  })

  it('draws a 3 × 28 target tick centred on the target fraction of every row', () => {
    const { container } = renderBullet()
    const drawn = ticks(container)
    expect(drawn).toHaveLength(4)
    const fractions = [0.64, 0.9, 0.75, 2 / 2.4]
    drawn.forEach((tick, i) => {
      expect(num(tick, 'width')).toBe(3)
      expect(num(tick, 'height')).toBe(28)
      expect(num(tick, 'x') + 1.5).toBeCloseTo((fractions[i] as number) * W)
      expect(num(tick, 'y')).toBe(i * 60 + 16)
    })
  })

  it('wraps the marks in the bullet root part', () => {
    const { container } = renderBullet()
    const root = container.querySelector('[data-ch-part="bullet"]')
    expect(root).not.toBeNull()
    expect(root?.querySelectorAll('[data-ch-part="bullet-band"]')).toHaveLength(12)
    expect(root).toHaveAttribute('data-ch-layout', 'columns')
  })
})

describe('<BulletChart> texts', () => {
  it('writes the labels and the target texts on the left', () => {
    const { container } = renderBullet()
    expect(texts(container, 'left')).toEqual(targets.map((t) => t.name))
    expect(texts(container, 'left', 'row-sublabel')).toEqual([
      `target ${pct(32)}`,
      `target ${pct(90)}`,
      `target ${pct(75)}`,
      `target ${money(2000000)}`,
    ])
    expect(texts(container, 'left', 'row-sublabel')[0]).toBe('target 32%')
  })

  it('writes the headline and the difference on the right, the forecast row with its forecast', () => {
    const { container } = renderBullet()
    expect(texts(container, 'right')).toEqual([pct(36), pct(84), pct(78), money(1840000)])
    expect(texts(container, 'right', 'row-sublabel')).toEqual([
      pts(4),
      pts(-6),
      pts(3),
      `${moneySigned(-160000)} forecast`,
    ])
    expect(texts(container, 'right', 'row-sublabel')[0]).toBe('+4 pts')
  })

  it('tones the texts of missed rows only', () => {
    const { container } = renderBullet()
    const right = column(container, 'right').flatMap((g) => parts(g, '[data-ch-part="row-label"]'))
    expect(right.map((t) => t.getAttribute('data-ch-tone'))).toEqual([null, 'loss', null, 'loss'])
    const left = column(container, 'left').flatMap((g) => parts(g, '[data-ch-part="row-label"]'))
    expect(left.every((t) => !t.hasAttribute('data-ch-tone'))).toBe(true)
  })

  it('formats every row with `format` when there is no rowFormat', () => {
    const { container } = renderBullet({ rowFormat: undefined, format: 'number' })
    expect(texts(container, 'right')[0]).toBe(createFormatter('number')(36))
    expect(texts(container, 'right', 'row-sublabel')[0]).toBe(
      createFormatter('number', { signed: true })(4),
    )
  })

  it('cuts a 40-character label and keeps the full text in a title', () => {
    const long = 'Average days from estimate to signed job'
    expect(long).toHaveLength(40)
    const { container } = renderBullet({ data: [{ ...targets[0], name: long } as Measure] })
    const [label] = parts(container, '[data-ch-part="row-labels"][data-ch-side="left"] text')
    expect(label?.textContent).toMatch(/…$/)
    expect(label?.textContent?.length).toBeLessThan(long.length)
    const title = column(container, 'left')[0]?.querySelector('title')
    expect(title?.textContent).toContain(long)
  })

  it('reads the target and forecast texts from the messages', () => {
    const { container } = render(
      <ChartsProvider messages={{ target: 'cel {value}', deltaForecast: '{delta} prognoza' }}>
        <BulletChart<Measure>
          data={targets}
          label="name"
          value={(d) => d.value as number}
          target="target"
          forecast="forecast"
          rowFormat="format"
          width={640}
          title="Operating targets"
          animate={false}
        />
      </ChartsProvider>,
    )
    expect(texts(container, 'left', 'row-sublabel')[0]).toBe(`cel ${pct(32)}`)
    expect(texts(container, 'right', 'row-sublabel')[3]).toBe(`${moneySigned(-160000)} prognoza`)
  })

  it('follows the locale of ChartsProvider', () => {
    const { container } = render(
      <ChartsProvider locale="pl-PL">
        <BulletChart<Measure>
          data={targets}
          label="name"
          value={(d) => d.value as number}
          target="target"
          ranges={(d) => d.ranges as readonly number[] | undefined}
          forecast="forecast"
          rowFormat="format"
          width={640}
          title="Operating targets"
          animate={false}
        />
      </ChartsProvider>,
    )
    const pl = { locale: 'pl-PL' }
    const plPct = createFormatter(PCT, pl)
    const plMoney = createFormatter('currency-compact', pl)
    const plPts = createFormatter({ preset: 'pts', digits: 0 }, { ...pl, signed: true })
    const plMoneySigned = createFormatter('currency-compact', { ...pl, signed: true })
    expect(texts(container, 'right')).toEqual([plPct(36), plPct(84), plPct(78), plMoney(1840000)])
    expect(texts(container, 'right', 'row-sublabel')).toEqual([
      plPts(4),
      plPts(-6),
      plPts(3),
      `${plMoneySigned(-160000)} forecast`,
    ])
    expect(texts(container, 'left', 'row-sublabel')[3]).toBe(`target ${plMoney(2000000)}`)
    // The locale really changes the text.
    expect(plMoney(1840000)).not.toBe(money(1840000))
  })
})

describe('<BulletChart> direction', () => {
  it('flips the statuses and the band shades with good="down"', () => {
    const { container } = renderBullet({ good: 'down' })
    for (const row of bandRows(container)) expect(levels(row)).toEqual(['3', '2', '1'])
    expect(bars(container).map((b) => b.getAttribute('data-ch-tone'))).toEqual([
      'loss',
      'accent',
      'loss',
      'accent',
    ])
    const right = column(container, 'right').flatMap((g) => parts(g, '[data-ch-part="row-label"]'))
    expect(right.map((t) => t.getAttribute('data-ch-tone'))).toEqual(['loss', null, 'loss', null])
  })

  it('lets rowGood override good on one row', () => {
    const data = targets.map((t, i) => (i === 0 ? { ...t, good: 'down' as const } : t))
    const { container } = renderBullet({ data })
    expect(levels(bandRows(container)[0] as Element[])).toEqual(['3', '2', '1'])
    expect(levels(bandRows(container)[1] as Element[])).toEqual(['1', '2', '3'])
    expect(bars(container).map((b) => b.getAttribute('data-ch-tone'))).toEqual([
      'loss',
      'loss',
      'accent',
      'accent',
    ])
  })

  it('meets a target exactly on a band end, for up and for down', () => {
    for (const good of ['up', 'down'] as const) {
      const data: Measure[] = [
        { name: 'Edge', value: 32, target: 32, ranges: [20, 32, 50], format: PCT },
      ]
      const { container, unmount } = renderBullet({ data, good })
      expect(bars(container)[0]).toHaveAttribute('data-ch-tone', 'accent')
      expect(texts(container, 'right', 'row-sublabel')).toEqual([pts(0)])
      const [headline] = column(container, 'right').flatMap((g) =>
        parts(g, '[data-ch-part="row-label"]'),
      )
      expect(headline).not.toHaveAttribute('data-ch-tone')
      unmount()
    }
  })
})

describe('<BulletChart> value column', () => {
  /** The right-hand text runs: headlines (15 px) and difference lines (13 px). */
  const rightTexts = (root: Element) =>
    column(root, 'right').flatMap((g) =>
      parts(g, '[data-ch-part="row-label"], [data-ch-part="row-sublabel"]').map((t) => ({
        text: t.textContent ?? '',
        x: num(t, 'x'),
        sub: t.getAttribute('data-ch-part') === 'row-sublabel',
      })),
    )
  const plotEnd = (root: Element) =>
    Math.max(...bands(root).map((b) => num(b, 'x') + num(b, 'width')))

  it('fits the widest figure without valueWidth, so the text starts after the bands', () => {
    const { container } = renderBullet()
    const end = plotEnd(container)
    const right = 640 - 160 - end
    expect(texts(container, 'right', 'row-sublabel')).toContain(LONGEST)
    expect(right).toBeGreaterThanOrEqual(LONGEST.length * CHAR_WIDTH + TEXT_GAP)
    expect(right).toBeGreaterThan(96)
    // Every right-hand run, right-aligned at the chart's edge, starts at least the gap past the
    // bands at its estimated width (15 px text one px wider per character than 13 px text).
    const runs = rightTexts(container)
    expect(runs.length).toBe(8)
    for (const run of runs) {
      const width = run.text.length * (run.sub ? CHAR_WIDTH : CHAR_WIDTH + 1)
      expect(run.x - width).toBeGreaterThanOrEqual(end + TEXT_GAP - 0.01)
    }
  })

  it('keeps 96 when every figure is short', () => {
    const data: Measure[] = [
      { name: 'Gross margin', value: 36, target: 32, ranges: [20, 32, 50], format: PCT },
      { name: 'Crew utilization', value: 78, target: 75, ranges: [60, 80, 100], format: PCT },
    ]
    const { container } = renderBullet({ data })
    expect(plotEnd(container)).toBeCloseTo(W_SHORT)
  })

  it('honours an explicit valueWidth exactly, even with the long text', () => {
    const { container } = renderBullet({ valueWidth: 96 })
    expect(texts(container, 'right', 'row-sublabel')).toContain(LONGEST)
    expect(plotEnd(container)).toBeCloseTo(W_SHORT)
  })

  it('takes no value column without showValues', () => {
    const { container } = renderBullet({ showValues: false })
    expect(plotEnd(container)).toBeCloseTo(640 - 160)
  })
})

describe('<BulletChart> rows without some figures', () => {
  it('draws no tick and no difference for a row without a target, and an accent bar', () => {
    const data: Measure[] = [{ name: 'Open', value: 40, ranges: [20, 50], format: PCT }]
    const { container } = renderBullet({ data })
    expect(ticks(container)).toHaveLength(0)
    expect(texts(container, 'left', 'row-sublabel')).toEqual([])
    expect(texts(container, 'right', 'row-sublabel')).toEqual([])
    expect(texts(container, 'right')).toEqual([pct(40)])
    expect(bars(container)[0]).toHaveAttribute('data-ch-tone', 'accent')
  })

  it('draws one light track over the whole plot without ranges', () => {
    const { container } = renderBullet({ ranges: undefined })
    const rows = bandRows(container)
    expect(rows).toHaveLength(4)
    for (const row of rows) {
      expect(levels(row)).toEqual(['3'])
      expect(num(row[0], 'x')).toBe(0)
      expect(num(row[0], 'width')).toBeCloseTo(W)
    }
  })

  it('shades two bands as levels 1 and 3, and one band as level 3', () => {
    const data: Measure[] = [
      { name: 'Two', value: 30, target: 40, ranges: [20, 50] },
      { name: 'One', value: 30, target: 40, ranges: [50] },
    ]
    const { container } = renderBullet({ data })
    expect(bandRows(container).map(levels)).toEqual([['1', '3'], ['3']])
  })
})

describe('<BulletChart> layout', () => {
  it('sizes the chart from the row count', () => {
    const { container } = renderBullet({ legend: false })
    expect(container.querySelector('svg')).toHaveAttribute('height', '240')
    expect(container.querySelector('svg > g')).toHaveAttribute('transform', 'translate(160,0)')
  })

  it('drops the right column with showValues={false}: the plot ends at the chart edge', () => {
    const { container } = renderBullet({ showValues: false })
    expect(column(container, 'right')).toHaveLength(0)
    const last = bandRows(container)[0]?.at(-1)
    expect(num(last, 'x') + num(last, 'width')).toBeCloseTo(640 - 160)
  })

  it.each([
    ['stacked', 640],
    ['stacked', 300],
    ['auto', 300],
  ] as const)('layout="%s" at %i px stacks the text above full-width bands', (layout, width) => {
    const { container } = renderBullet({ layout, width, legend: false })
    expect(container.querySelector('[data-ch-part="bullet"]')).toHaveAttribute(
      'data-ch-layout',
      'stacked',
    )
    expect(container.querySelector('svg > g')).toHaveAttribute('transform', 'translate(0,0)')
    const [first] = bandRows(container)
    expect(num(first?.[0], 'x')).toBe(0)
    const end = first?.at(-1)
    expect(num(end, 'x') + num(end, 'width')).toBeCloseTo(width)
    // 4 rows × (60 + 26 + 18).
    expect(container.querySelector('svg')).toHaveAttribute('height', '416')
    const label = parts(container, '[data-ch-part="row-label"]').find(
      (t) => t.textContent === 'Gross margin',
    )
    const headline = parts(container, '[data-ch-part="row-label"]').find(
      (t) => t.textContent === pct(36),
    )
    // The label and the headline share the first line, above the bands.
    expect(label?.getAttribute('y')).toBe(headline?.getAttribute('y'))
    expect(label).toHaveAttribute('x', '0')
    expect(headline).toHaveAttribute('x', String(width))
    const sub = parts(container, '[data-ch-part="row-sublabel"]').find(
      (t) => t.textContent === 'target 32%',
    )
    const tick = ticks(container)[0]
    // The tick clears the second text line (13 px text from its hanging baseline).
    expect(num(tick, 'y')).toBeGreaterThan(num(sub, 'y') + 13)
    expect(num(first?.[0], 'y')).toBeGreaterThan(num(sub, 'y'))
  })

  it("keeps columns with 'auto' at 640 px", () => {
    const { container } = renderBullet({ layout: 'auto' })
    expect(container.querySelector('[data-ch-part="bullet"]')).toHaveAttribute(
      'data-ch-layout',
      'columns',
    )
  })

  it('draws no negative width with layout="columns" at 200 px', () => {
    const { container } = renderBullet({ layout: 'columns', width: 200 })
    expect(container.querySelector('svg > g')).toHaveAttribute('transform', 'translate(160,0)')
    for (const rect of parts(container, 'rect')) {
      const width = rect.getAttribute('width')
      if (width !== null) {
        expect(Number.isFinite(Number(width))).toBe(true)
        expect(Number(width)).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('draws no NaN and no negative attribute in a 60 px chart', () => {
    const data: Measure[] = [
      ...targets,
      { name: 'Missing', value: null, target: 5 },
      { name: 'Below', value: -4, target: 0, min: 0, max: 10 },
    ]
    quiet()
    const { container } = renderBullet({ data, width: 60 })
    expect(container.innerHTML).not.toContain('NaN')
    for (const el of parts(container, '*')) {
      for (const attr of el.getAttributeNames()) {
        const value = el.getAttribute(attr) ?? ''
        expect(value).not.toContain('NaN')
        if (value.trim() !== '' && Number.isFinite(Number(value))) {
          expect(Number(value), `${el.tagName} ${attr}`).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })

  it('shows the empty state of the chart for empty data', () => {
    const { container } = renderBullet({ data: [] })
    expect(container.querySelector('[data-ch-part="empty"]')).toHaveTextContent('No data')
    expect(bands(container)).toHaveLength(0)
  })
})

describe('<BulletChart> rows that cannot be drawn (review focus 1)', () => {
  it.each([
    ['null', null],
    ['NaN', Number.NaN],
    ['a string', 'n/a'],
  ])('keeps the texts and bands of a row with a %s value, without a bar', (_, value) => {
    const spy = quiet()
    const data = targets.map((t, i) => (i === 1 || i === 2 ? { ...t, value } : t))
    const { container } = renderBullet({ data })
    expect(texts(container, 'left')).toEqual(targets.map((t) => t.name))
    expect(texts(container, 'left', 'row-sublabel')).toHaveLength(4)
    expect(bandRows(container)).toHaveLength(4)
    expect(bars(container)).toHaveLength(2)
    // Not a point: only the drawn bars have hit areas.
    expect(parts(container, '[data-ch-part="bar-hit"]')).toHaveLength(2)
    // No headline and no difference for the rows without a value.
    expect(texts(container, 'right')).toEqual([pct(36), money(1840000)])
    expect(container.innerHTML).not.toContain('NaN')
    expect(warned(spy, 'BulletChart skipped the bar')).toHaveLength(1)
    expect(spy).toHaveBeenCalledTimes(1)
  })
})

describe('<BulletChart> scale edges (review focus 2)', () => {
  it('grows the scale to a value above the last range when there is no max', () => {
    const spy = quiet()
    const data: Measure[] = [{ name: 'Over', value: 60, ranges: [20, 32, 50] }]
    const { container } = renderBullet({ data })
    expect(num(bars(container)[0], 'width')).toBeCloseTo(W_SHORT)
    const [row] = bandRows(container)
    expect(num(row?.[0], 'width')).toBeCloseTo((20 / 60) * W_SHORT)
    const last = row?.at(-1)
    expect(num(last, 'x') + num(last, 'width')).toBeCloseTo(W_SHORT)
    expect(spy).not.toHaveBeenCalled()
  })

  it('draws a value above an explicit max at the edge, with one warning', () => {
    const spy = quiet()
    const data: Measure[] = [
      { name: 'A', value: 60, ranges: [20, 32, 50], max: 50 },
      { name: 'B', value: 70, ranges: [20, 32, 50], max: 50 },
    ]
    const { container } = renderBullet({ data })
    expect(bars(container).map((b) => num(b, 'width'))).toEqual([
      expect.closeTo(W_SHORT),
      expect.closeTo(W_SHORT),
    ])
    expect(warned(spy, 'outside')).toHaveLength(1)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('draws a zero-width bar for a negative value with min 0', () => {
    quiet()
    const data: Measure[] = [{ name: 'Neg', value: -5, target: 10, min: 0, max: 20 }]
    const { container } = renderBullet({ data })
    expect(num(bars(container)[0], 'width')).toBe(0)
  })

  it('places figures on a scale that starts above zero', () => {
    const data: Measure[] = [{ name: 'Mid', value: 30, target: 40, min: 10, max: 50 }]
    const { container } = renderBullet({ data })
    expect(num(bars(container)[0], 'width')).toBeCloseTo(0.5 * W_SHORT)
    expect(num(ticks(container)[0], 'x') + 1.5).toBeCloseTo(0.75 * W_SHORT)
  })

  it('draws only the texts of a row whose max is not above its min, with one warning', () => {
    const spy = quiet()
    const data: Measure[] = [
      { name: 'Flat', value: 30, target: 40, min: 50, max: 50 },
      { name: 'Fine', value: 30, target: 40, ranges: [20, 50] },
    ]
    const { container } = renderBullet({ data })
    expect(texts(container, 'left')).toEqual(['Flat', 'Fine'])
    expect(bandRows(container)).toHaveLength(1)
    expect(bars(container)).toHaveLength(1)
    expect(ticks(container)).toHaveLength(1)
    expect(warned(spy, 'max is not greater than its min')).toHaveLength(1)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('draws a value of exactly 0 as an empty bar with its text', () => {
    const data: Measure[] = [{ name: 'Zero', value: 0, target: 10, ranges: [5, 20], format: PCT }]
    const { container } = renderBullet({ data })
    expect(num(bars(container)[0], 'width')).toBe(0)
    expect(texts(container, 'right')).toEqual([pct(0)])
  })
})

describe('<BulletChart> ranges input (review focus 3)', () => {
  it.each([
    ['descending', [50, 20]],
    ['with NaN', [20, Number.NaN]],
    ['four numbers', [10, 20, 30, 40]],
    ['empty', []],
    ['a single number', 30],
  ])('falls back to a track for %s ranges, with one warning', (_, ranges) => {
    const spy = quiet()
    const data: Measure[] = [
      { name: 'A', value: 25, target: 30, ranges },
      { name: 'B', value: 25, target: 30, ranges },
    ]
    const { container } = renderBullet({ data })
    expect(bandRows(container).map(levels)).toEqual([['3'], ['3']])
    expect(warned(spy, 'BulletChart drew a plain track')).toHaveLength(1)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('mixes rows with and without ranges without a warning', () => {
    const spy = quiet()
    const data: Measure[] = [
      { name: 'A', value: 25, target: 30, ranges: [10, 20, 40] },
      { name: 'B', value: 25, target: 30 },
    ]
    const { container } = renderBullet({ data })
    expect(bandRows(container).map(levels)).toEqual([['1', '2', '3'], ['3']])
    expect(spy).not.toHaveBeenCalled()
  })

  it('warns once when rangeLabels is shorter than the bands need', () => {
    const spy = quiet()
    renderBullet({ rangeLabels: ['Weak', 'Strong'] })
    expect(warned(spy, 'rangeLabels')).toHaveLength(1)
  })

  it('does not warn for rangeLabels that name every band', () => {
    const spy = quiet()
    renderBullet({ rangeLabels: ['Weak', 'Okay', 'Strong'] })
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('<BulletChart> boundaries and direction (review focus 4)', () => {
  it('puts the darkest band last with good="down"', () => {
    const data: Measure[] = [{ name: 'Cost', value: 40, target: 32, ranges: [20, 32, 50] }]
    const { container } = renderBullet({ data, good: 'down' })
    expect(levels(bandRows(container)[0] as Element[])).toEqual(['3', '2', '1'])
    expect(bars(container)[0]).toHaveAttribute('data-ch-tone', 'loss')
  })
})

describe('<BulletChart> forecast (review focus 5)', () => {
  it('shows a forecast at or below the value in the texts only', () => {
    const data: Measure[] = [
      { name: 'Down', value: 50, forecast: 40, target: 45, ranges: [20, 60] },
      { name: 'Same', value: 50, forecast: 50, target: 45, ranges: [20, 60] },
    ]
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(0)
    const number = createFormatter('number')
    const signed = createFormatter('number', { signed: true })
    expect(texts(container, 'right')).toEqual([number(40), number(50)])
    expect(texts(container, 'right', 'row-sublabel')).toEqual([
      `${signed(-5)} forecast`,
      `${signed(5)} forecast`,
    ])
    // A forecast row keeps an accent bar, missed or not.
    expect(bars(container).map((b) => b.getAttribute('data-ch-tone'))).toEqual(['accent', 'accent'])
  })

  it('ends a forecast beyond the scale at the plot edge', () => {
    quiet()
    const data: Measure[] = [
      { name: 'Explicit', value: 50, forecast: 150, target: 80, max: 100 },
      { name: 'Grown', value: 50, forecast: 150, target: 80, ranges: [40, 100] },
    ]
    const { container } = renderBullet({ data })
    for (const hatch of forecasts(container)) {
      expect(num(hatch, 'x') + num(hatch, 'width')).toBeCloseTo(W_SHORT)
    }
    expect(forecasts(container)).toHaveLength(2)
  })

  it('shows a forecast without a target with no difference and no status', () => {
    const data: Measure[] = [{ name: 'Open', value: 50, forecast: 70, ranges: [20, 100] }]
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(1)
    expect(texts(container, 'right', 'row-sublabel')).toEqual([])
    const [headline] = column(container, 'right').flatMap((g) =>
      parts(g, '[data-ch-part="row-label"]'),
    )
    expect(headline).not.toHaveAttribute('data-ch-tone')
  })

  it('draws no hatch and no forecast text when no row has a forecast', () => {
    const data = targets.map(({ forecast: _, ...t }) => t)
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(0)
    expect(texts(container, 'right')[3]).toBe(money(1520000))
    expect(texts(container, 'right', 'row-sublabel')[3]).toBe(moneySigned(-480000))
    expect(bars(container)[3]).toHaveAttribute('data-ch-tone', 'loss')
  })
})

const keyItems = (root: Element) =>
  parts(root, '[data-ch-part="bullet-key-item"]').map((g) => ({
    kind: g.getAttribute('data-ch-kind'),
    level: g.getAttribute('data-ch-level'),
    text: g.querySelector('text')?.textContent,
  }))
const keyWords = (root: Element) => keyItems(root).map((item) => item.text)
const svgHeight = (root: Element) => Number(root.querySelector('svg')?.getAttribute('height'))
const live = (root: Element) => root.querySelector('[aria-live]')?.textContent
const pressOn = (key: string) => fireEvent.keyDown(screen.getByRole('application'), { key })
/** Two bands: the first range number dropped. */
const twoBands = (t: Measure): Measure => ({ ...t, ranges: (t.ranges as number[]).slice(1) })

/** The four "targets" rows read aloud, from the formatters. */
const SPOKEN = [
  `Gross margin, ${pct(36)}, target ${pct(32)}, ${pts(4)}, Good`,
  `On-time completion, ${pct(84)}, target ${pct(90)}, ${pts(-6)}, Fair`,
  `Crew utilization, ${pct(78)}, target ${pct(75)}, ${pts(3)}, Fair`,
  `Revenue, full year, ${money(1520000)}, target ${money(2000000)}, forecast ${money(1840000)}, ${moneySigned(-160000)}, Good`,
]

describe('<BulletChart> key', () => {
  it('lists the band names, the target and the forecast for "targets"', () => {
    const { container } = renderBullet()
    expect(keyItems(container)).toEqual([
      { kind: 'band', level: '1', text: 'Poor' },
      { kind: 'band', level: '2', text: 'Fair' },
      { kind: 'band', level: '3', text: 'Good' },
      { kind: 'target', level: null, text: 'Target' },
      { kind: 'forecast', level: null, text: 'Forecast' },
    ])
    // The forecast swatch is the hatched accent of the bars.
    const hatch = container.querySelector('[data-ch-kind="forecast"] rect')
    expect(hatch).toHaveAttribute('data-ch-fill', 'hatch')
    expect(hatch?.getAttribute('fill')).toMatch(/^url\(#.*-hatch-accent\)$/)
    // The target item is a small tick.
    const tick = container.querySelector('[data-ch-kind="target"] rect')
    expect(num(tick ?? undefined, 'width')).toBe(3)
  })

  it('drops the forecast item when no row has a forecast', () => {
    const data = targets.map(({ forecast: _, ...t }) => t)
    expect(keyWords(renderBullet({ data }).container)).toEqual(['Poor', 'Fair', 'Good', 'Target'])
  })

  it('drops the forecast item when the chart reads a forecast that every row lacks', () => {
    const data = targets.map((t) => ({ ...t, forecast: undefined }))
    expect(keyWords(renderBullet({ data }).container)).toEqual(['Poor', 'Fair', 'Good', 'Target'])
  })

  it('names the first and the last band for two bands', () => {
    const data = targets.slice(0, 3).map(twoBands)
    expect(keyWords(renderBullet({ data }).container)).toEqual(['Poor', 'Good', 'Target'])
  })

  it('draws no key without ranges and without a forecast, and the rows keep their height', () => {
    const data = targets.map(({ ranges: _, forecast: __, ...t }) => t)
    const { container } = renderBullet({ data })
    expect(container.querySelector('[data-ch-part="bullet-key"]')).toBeNull()
    expect(svgHeight(container)).toBe(240)
  })

  it('draws no key for rows with a single band each and no forecast', () => {
    const data = targets.map(({ forecast: _, ...t }) => ({ ...t, ranges: [100] }))
    const { container } = renderBullet({ data, rowFormat: undefined })
    expect(container.querySelector('[data-ch-part="bullet-key"]')).toBeNull()
  })

  it('lists no forecast when every forecast is at or below its value, yet tables it', () => {
    const data: Measure[] = targets.map((t) => ({ ...t, forecast: (t.value as number) * 0.9 }))
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(0)
    expect(keyWords(container)).toEqual(['Poor', 'Fair', 'Good', 'Target'])
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toContain('Forecast')
  })

  it('lists no forecast for a forecast on a row without a value', () => {
    quiet()
    const data: Measure[] = targets.map(({ forecast: _, ...t }, i) =>
      i === 1 ? { ...t, value: null, forecast: 95 } : t,
    )
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(0)
    expect(keyWords(container)).toEqual(['Poor', 'Fair', 'Good', 'Target'])
  })

  it('lists the forecast once one forecast is above its value', () => {
    const data: Measure[] = targets.map(({ forecast: _, ...t }, i) =>
      i === 0 ? { ...t, forecast: 40 } : { ...t, forecast: (t.value as number) * 0.9 },
    )
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(1)
    expect(keyWords(container)).toEqual(['Poor', 'Fair', 'Good', 'Target', 'Forecast'])
  })

  it('lists the target and the forecast when only the forecast calls for a key', () => {
    const data = targets.map(({ ranges: _, ...t }) => t)
    expect(keyWords(renderBullet({ data }).container)).toEqual(['Target', 'Forecast'])
  })

  it('lists no target when no row has one', () => {
    const data = targets.map(({ target: _, ...t }) => t)
    expect(keyWords(renderBullet({ data }).container)).toEqual(['Poor', 'Fair', 'Good', 'Forecast'])
  })

  it('draws no key with legend={false}', () => {
    const { container } = renderBullet({ legend: false })
    expect(container.querySelector('[data-ch-part="bullet-key"]')).toBeNull()
    expect(svgHeight(container)).toBe(240)
  })

  it('takes the band names from rangeLabels', () => {
    const { container } = renderBullet({ rangeLabels: ['Behind', 'On track', 'Ahead'] })
    expect(keyWords(container)).toEqual(['Behind', 'On track', 'Ahead', 'Target', 'Forecast'])
  })

  it('fills in the default names after a short rangeLabels, with one warning', () => {
    const spy = quiet()
    const { container } = renderBullet({ rangeLabels: ['Behind'] })
    expect(keyWords(container)).toEqual(['Behind', 'Fair', 'Good', 'Target', 'Forecast'])
    expect(warned(spy, 'rangeLabels has 1 names')).toHaveLength(1)
  })

  it('reads the key words from the messages', () => {
    const { container } = render(
      <ChartsProvider
        messages={{ rangePoor: 'Słabo', legendTarget: 'Cel', legendForecast: 'Prognoza' }}
      >
        <BulletChart<Measure>
          data={targets}
          label="name"
          value={(d) => d.value as number}
          target="target"
          ranges={(d) => d.ranges as readonly number[] | undefined}
          forecast="forecast"
          width={640}
          title="Operating targets"
        />
      </ChartsProvider>,
    )
    expect(keyWords(container)).toEqual(['Słabo', 'Fair', 'Good', 'Cel', 'Prognoza'])
  })

  it('grows the chart by one 24 px key line and an 8 px gap under the rows', () => {
    const { container } = renderBullet()
    // 4 × 60 rows + 8 + 24.
    expect(svgHeight(container)).toBe(272)
    const key = container.querySelector('[data-ch-part="bullet-key"]')
    // From the chart's left edge, under the rows.
    expect(key).toHaveAttribute('transform', 'translate(-160,248)')
    // 18 px swatch, 6 px gap, 7 px a character, 20 px between items.
    expect(
      parts(container, '[data-ch-part="bullet-key-item"]').map((g) => g.getAttribute('transform')),
    ).toEqual([
      'translate(0,0)',
      'translate(72,0)',
      'translate(144,0)',
      'translate(216,0)',
      'translate(302,0)',
    ])
  })

  it('wraps the key on a narrow chart and grows by each line', () => {
    const { container } = renderBullet({ width: 300 })
    // Stacked rows 4 × 104, then two key lines: Forecast does not fit after Target in 300 px.
    expect(svgHeight(container)).toBe(416 + 8 + 48)
    expect(
      parts(container, '[data-ch-part="bullet-key-item"]').map((g) => g.getAttribute('transform')),
    ).toEqual([
      'translate(0,0)',
      'translate(72,0)',
      'translate(144,0)',
      'translate(216,0)',
      'translate(0,24)',
    ])
  })

  it('keeps the rows at 0 px, not less, under a fixed height lower than the key', () => {
    const { container } = renderBullet({ height: 20 })
    expect(svgHeight(container)).toBe(20)
    expect(container.innerHTML).not.toContain('NaN')
    // The rows get 0 px and the key starts its gap at the top of the chart.
    expect(container.querySelector('[data-ch-part="bullet-key"]')).toHaveAttribute(
      'transform',
      'translate(-160,8)',
    )
    for (const el of parts(container, '[data-ch-part="bullet-key"] *')) {
      for (const attr of el.getAttributeNames()) {
        const value = el.getAttribute(attr) ?? ''
        if (value.trim() !== '' && Number.isFinite(Number(value))) {
          expect(Number(value), `${el.tagName} ${attr}`).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })

  it('keeps a fixed height: the rows share what the key leaves', () => {
    const { container } = renderBullet({ height: 300 })
    expect(svgHeight(container)).toBe(300)
    // 300 − 32 for the key, over 4 rows: 67 px each.
    expect(num(bandRows(container)[1]?.[0], 'y')).toBe(67 + 67 / 2 - 10)
  })
})

describe('<BulletChart> band names', () => {
  it('names the bands of mixed two- and three-band rows, filling in after a short rangeLabels', () => {
    quiet()
    const data = [targets[0] as Measure, twoBands(targets[1] as Measure)]
    // The second row: 84 in [0, 90) of a two-band row is level 1; with 95 it is level 3.
    const rows = [data[0] as Measure, { ...(data[1] as Measure), value: 95 }]
    const { container } = renderBullet({ data: rows, rangeLabels: ['Low', 'High'] })
    // Three bands in use, two names: level 2 takes the second name, level 3 the default.
    expect(keyWords(container)).toEqual(['Low', 'High', 'Good', 'Target'])
    pressOn('ArrowDown')
    expect(live(container)).toMatch(/, Good$/)
    pressOn('ArrowDown')
    expect(live(container)).toMatch(/, Good$/)
  })

  it('gives the last name to the best band of two-band rows when the names cover them', () => {
    const data = targets.slice(0, 2).map(twoBands)
    const rows = [data[0] as Measure, { ...(data[1] as Measure), value: 95 }]
    const { container } = renderBullet({ data: rows, rangeLabels: ['Low', 'High'] })
    expect(keyWords(container)).toEqual(['Low', 'High', 'Target'])
    pressOn('ArrowDown')
    expect(live(container)).toMatch(/, High$/)
  })

  it('gives the last of three names to the best band of every row, two bands or three', () => {
    const data = [targets[0] as Measure, { ...twoBands(targets[1] as Measure), value: 95 }]
    const { container } = renderBullet({ data, rangeLabels: ['Low', 'Mid', 'High'] })
    expect(keyWords(container)).toEqual(['Low', 'Mid', 'High', 'Target'])
    pressOn('ArrowDown')
    expect(live(container)).toMatch(/, High$/)
    pressOn('ArrowDown')
    expect(live(container)).toMatch(/, High$/)
  })
})

describe('<BulletChart> accessible text and keyboard', () => {
  it('reads each row: label, value, target, difference and band', () => {
    const { container } = renderBullet()
    pressOn('ArrowDown')
    expect(SPOKEN[0]).toBe('Gross margin, 36%, target 32%, +4 pts, Good')
    expect(live(container)).toBe(`1 of 4, ${SPOKEN[0]}`)
    pressOn('ArrowDown')
    expect(live(container)).toBe(`2 of 4, ${SPOKEN[1]}`)
  })

  it('reads the forecast row with its forecast and the difference without the suffix', () => {
    const { container } = renderBullet()
    for (let i = 0; i < 4; i++) pressOn('ArrowDown')
    expect(live(container)).toBe(`4 of 4, ${SPOKEN[3]}`)
  })

  it('skips a row with a missing value: it is not a point', () => {
    quiet()
    const onActiveChange = vi.fn()
    const data = targets.map((t, i) => (i === 1 ? { ...t, value: null } : t))
    const { container } = renderBullet({ data, onActiveChange })
    for (let i = 0; i < 4; i++) pressOn('ArrowDown')
    expect(onActiveChange.mock.calls.map((call) => call[0])).toEqual([0, 2, 3])
    expect(live(container)).toBe(`3 of 3, ${SPOKEN[3]}`)
  })

  it('moves between rows with Up and Down and clears with Escape', () => {
    const onActiveChange = vi.fn()
    renderBullet({ onActiveChange })
    pressOn('ArrowDown')
    pressOn('ArrowDown')
    pressOn('ArrowUp')
    pressOn('Escape')
    expect(onActiveChange.mock.calls.map((call) => call[0])).toEqual([0, 1, 0, null])
    expect(onActiveChange.mock.calls[1]?.[1].datum).toBe(targets[1])
  })

  it.each(['Enter', ' '])('calls onSelect with the row id and datum on %j', (key) => {
    const onSelect = vi.fn()
    renderBullet({ onSelect, id: 'name' })
    pressOn('ArrowDown')
    pressOn('ArrowDown')
    pressOn(key)
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(
      'On-time completion',
      expect.objectContaining({ id: 'On-time completion', datum: targets[1] }),
    )
  })

  it('marks a controlled active row and dims no other row', () => {
    const { container } = renderBullet({ activeId: 1 })
    expect(bars(container).map((b) => b.getAttribute('data-ch-active'))).toEqual([
      null,
      'true',
      null,
      null,
    ])
    expect(container.querySelector('[data-ch-dimmed]')).toBeNull()
  })

  it('dims no other row on hover', () => {
    const onActiveChange = vi.fn()
    const { container } = renderBullet({ onActiveChange })
    fireEvent.pointerEnter(parts(container, '[data-ch-part="bar-hit"]')[2] as Element)
    expect(onActiveChange).toHaveBeenLastCalledWith(
      2,
      expect.objectContaining({ datum: targets[2] }),
    )
    expect(bars(container)[2]).toHaveAttribute('data-ch-active', 'true')
    expect(container.querySelector('[data-ch-dimmed]')).toBeNull()
  })
})

describe('<BulletChart> tooltip', () => {
  const pill = (root: Element) =>
    parts(root, '[data-ch-part="pill-segment"]').map((s) => ({
      text: s.textContent,
      tone: s.getAttribute('data-ch-tone'),
    }))

  it('shows label, value, target and the difference of a met row', () => {
    const { container } = renderBullet({ activeId: 0 })
    expect(pill(container)).toEqual([
      { text: 'Gross margin', tone: null },
      { text: pct(36), tone: null },
      { text: `target ${pct(32)}`, tone: null },
      { text: pts(4), tone: null },
    ])
  })

  it('tones the difference of a missed row', () => {
    const { container } = renderBullet({ activeId: 1 })
    expect(pill(container)).toEqual([
      { text: 'On-time completion', tone: null },
      { text: pct(84), tone: null },
      { text: `target ${pct(90)}`, tone: null },
      { text: pts(-6), tone: 'loss' },
    ])
  })

  it('adds the forecast of the forecast row', () => {
    const { container } = renderBullet({ activeId: 3 })
    expect(pill(container)).toEqual([
      { text: 'Revenue, full year', tone: null },
      { text: money(1520000), tone: null },
      { text: `target ${money(2000000)}`, tone: null },
      { text: `forecast ${money(1840000)}`, tone: null },
      { text: `${moneySigned(-160000)} forecast`, tone: 'loss' },
    ])
  })

  it('shows no tooltip with tooltip={false}', () => {
    const { container } = renderBullet({ activeId: 0, tooltip: false })
    expect(container.querySelector('[data-ch-part="tooltip"]')).toBeNull()
  })

  it('renders a tooltip function with the user row', () => {
    const { getByTestId } = renderBullet({
      activeId: 2,
      tooltip: (point) => <span data-testid="custom">{(point.datum as Measure).name}</span>,
    })
    expect(getByTestId('custom')).toHaveTextContent('Crew utilization')
  })
})

describe('<BulletChart> data table', () => {
  const EMPTY = '—no value'
  const table = () => screen.getByRole('table', { name: 'Operating targets' })
  const headers = () =>
    within(table())
      .getAllByRole('columnheader')
      .map((th) => th.textContent)
  const rows = () =>
    within(table())
      .getAllByRole('row')
      .slice(1)
      .map((row) => [
        within(row).getByRole('rowheader').textContent,
        ...within(row)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      ])

  it('lists every figure of "targets"', () => {
    renderBullet()
    expect(headers()).toEqual(['Name', 'Value', 'Target', 'Forecast', 'Difference', 'Range'])
    expect(rows()).toEqual([
      ['Gross margin', pct(36), pct(32), EMPTY, pts(4), 'Good'],
      ['On-time completion', pct(84), pct(90), EMPTY, pts(-6), 'Fair'],
      ['Crew utilization', pct(78), pct(75), EMPTY, pts(3), 'Fair'],
      [
        'Revenue, full year',
        money(1520000),
        money(2000000),
        money(1840000),
        `${moneySigned(-160000)} forecast`,
        'Good',
      ],
    ])
  })

  it('has no Forecast column when no row has a forecast', () => {
    renderBullet({ data: targets.map(({ forecast: _, ...t }) => t) })
    expect(headers()).toEqual(['Name', 'Value', 'Target', 'Difference', 'Range'])
  })

  it('has no Range column without ranges, and no Target or Difference column without targets', () => {
    renderBullet({ data: targets.map(({ ranges: _, target: __, ...t }) => t) })
    expect(headers()).toEqual(['Name', 'Value', 'Forecast'])
  })

  it('keeps the Difference column once one row has a target', () => {
    const data = targets.map(({ ranges: _, target, ...t }, i) => (i === 0 ? { ...t, target } : t))
    renderBullet({ data })
    expect(headers()).toEqual(['Name', 'Value', 'Target', 'Forecast', 'Difference'])
    expect(rows()[1]).toEqual(['On-time completion', pct(84), EMPTY, EMPTY, EMPTY])
  })

  it('takes the default headers from the messages when the accessors are functions', () => {
    renderBullet({
      label: (d) => d.name,
      target: (d) => d.target,
      forecast: (d) => d.forecast,
    })
    expect(headers()).toEqual(['Item', 'Value', 'Target', 'Forecast', 'Difference', 'Range'])
  })

  it('renames columns and the caption through dataTable options', () => {
    renderBullet({ dataTable: { caption: 'Targets', columns: { Target: 'Goal' } } })
    const named = screen.getByRole('table', { name: 'Targets' })
    expect(
      within(named)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Name', 'Value', 'Goal', 'Forecast', 'Difference', 'Range'])
  })

  it('renders no table with dataTable={false}', () => {
    renderBullet({ dataTable: false })
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('keeps the row of a missing value with empty cells but its target', () => {
    quiet()
    renderBullet({ data: targets.map((t, i) => (i === 1 ? { ...t, value: null } : t)) })
    expect(rows()[1]).toEqual(['On-time completion', EMPTY, pct(90), EMPTY, EMPTY, EMPTY])
  })
})

describe('<BulletChart> server rendering and hydration (review focus 6)', () => {
  const element = () => (
    <BulletChart<Measure>
      data={targets}
      label="name"
      value={(d) => d.value as number}
      target="target"
      ranges={(d) => d.ranges as readonly number[] | undefined}
      forecast="forecast"
      rowFormat="format"
      title="Operating targets"
    />
  )
  const drawn = (root: Element) => ({
    height: svgHeight(root),
    layout: root.querySelector('[data-ch-part="bullet"]')?.getAttribute('data-ch-layout'),
    key: keyWords(root),
    bars: bars(root).length,
    // The end of the bands: the plot width the value column leaves.
    plotEnd: Math.max(...bands(root).map((b) => num(b, 'x') + num(b, 'width'))),
  })

  async function hydrateAt(width: number) {
    const html = renderToString(element())
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width,
    } as DOMRect)
    const container = document.createElement('div')
    container.innerHTML = html
    const server = drawn(container)
    document.body.appendChild(container)
    const onRecoverableError = vi.fn()
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element(), { onRecoverableError })
    })
    const client = drawn(container)
    await act(async () => {
      root?.unmount()
    })
    container.remove()
    return { server, client, errors, onRecoverableError }
  }

  it('renders at initialWidth on the server as the first client render at that width', async () => {
    const { server, client, errors, onRecoverableError } = await hydrateAt(640)
    expect(server).toEqual({
      height: 272,
      layout: 'columns',
      key: ['Poor', 'Fair', 'Good', 'Target', 'Forecast'],
      bars: 4,
      plotEnd: expect.closeTo(W),
    })
    expect(client).toEqual(server)
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(errors).not.toHaveBeenCalled()
  })

  it('hydrates at a narrow measured width without an error, then stacks', async () => {
    const { server, client, errors, onRecoverableError } = await hydrateAt(300)
    expect(server.layout).toBe('columns')
    expect(client).toEqual({ ...server, height: 472, layout: 'stacked', plotEnd: 300 })
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(errors).not.toHaveBeenCalled()
  })

  it('renders the server markup without NaN, deterministically', () => {
    const html = renderToString(element())
    expect(html).toBe(renderToString(element()))
    expect(html).not.toContain('NaN')
  })
})

describe('<BulletChart> stable registration (review focus 7)', () => {
  it('re-renders with inline accessors without a render loop and keeps its points', () => {
    let commits = 0
    const onActiveChange = vi.fn()
    const chart = () => (
      <Profiler id="bullet" onRender={() => commits++}>
        <BulletChart<Measure>
          data={targets}
          label={(d) => d.name}
          value={(d) => d.value as number}
          target={(d) => d.target}
          ranges={(d) => d.ranges as readonly number[] | undefined}
          forecast={(d) => d.forecast}
          rowFormat={(d) => d.format}
          id={(d) => d.name}
          width={640}
          title="Operating targets"
          onActiveChange={onActiveChange}
        />
      </Profiler>
    )
    const { rerender, container } = render(chart())
    const first = commits
    expect(first).toBeLessThanOrEqual(3)
    rerender(chart())
    rerender(chart())
    // Each rerender commits once or twice (the points re-register), never in a loop.
    expect(commits - first).toBeLessThanOrEqual(4)
    expect(onActiveChange).not.toHaveBeenCalled()
    for (let i = 0; i < 4; i++) pressOn('ArrowDown')
    expect(onActiveChange.mock.calls.map((call) => call[0])).toEqual([
      'Gross margin',
      'On-time completion',
      'Crew utilization',
      'Revenue, full year',
    ])
    expect(live(container)).toBe(`4 of 4, ${SPOKEN[3]}`)
  })
})

describe('<BulletChart> function formats (final review 1)', () => {
  const jobs = (v: number) => `${v} jobs`
  const table = () => screen.getByRole('table', { name: 'Operating targets' })
  const headers = () =>
    within(table())
      .getAllByRole('columnheader')
      .map((th) => th.textContent)
  const tableRows = () =>
    within(table())
      .getAllByRole('row')
      .slice(1)
      .map((row) => [
        within(row).getByRole('rowheader').textContent,
        ...within(row)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      ])
  const pill = (root: Element) =>
    parts(root, '[data-ch-part="pill-segment"]').map((s) => s.textContent)
  const EMPTY = '—no value'

  it.each([
    ['without a forecast prop', undefined],
    ['with a forecast no row has', 'forecast'],
  ] as const)('prints no NaN and no Forecast column with a function format, %s', (_, forecast) => {
    quiet()
    const data: Measure[] = [
      { name: 'Full', value: 40, target: 30 },
      { name: 'No target', value: 20 },
      { name: 'No value', value: null, target: 10 },
    ]
    const { container, rerender } = renderBullet({
      data,
      format: jobs,
      rowFormat: undefined,
      forecast,
      ranges: undefined,
    })
    expect(document.body.innerHTML).not.toContain('NaN')
    expect(headers()).toEqual(['Name', 'Value', 'Target', 'Difference'])
    expect(tableRows()).toEqual([
      ['Full', '40 jobs', '30 jobs', '10 jobs'],
      ['No target', '20 jobs', EMPTY, EMPTY],
      ['No value', EMPTY, '10 jobs', EMPTY],
    ])
    expect(texts(container, 'left', 'row-sublabel')).toEqual(['target 30 jobs', 'target 10 jobs'])
    expect(texts(container, 'right')).toEqual(['40 jobs', '20 jobs'])
    expect(texts(container, 'right', 'row-sublabel')).toEqual(['10 jobs'])
    expect(keyWords(container)).toEqual([])
    pressOn('ArrowDown')
    expect(live(container)).toBe('1 of 2, Full, 40 jobs, target 30 jobs, 10 jobs')
    pressOn('ArrowDown')
    expect(live(container)).toBe('2 of 2, No target, 20 jobs')
    rerender(
      <BulletChart<Measure>
        data={data}
        label="name"
        value={(d) => d.value as number}
        target="target"
        forecast={forecast}
        format={jobs}
        width={640}
        title="Operating targets"
        animate={false}
        activeId={1}
      />,
    )
    expect(pill(container)).toEqual(['No target', '20 jobs'])
    expect(document.body.innerHTML).not.toContain('NaN')
  })

  it('prints no NaN with a rowFormat accessor that returns a function', () => {
    quiet()
    const data: Measure[] = [
      { name: 'Full', value: 40, target: 30, forecast: 50 },
      { name: 'No target', value: 20 },
      { name: 'No forecast', value: 10, target: 15 },
      { name: 'No value', value: null, target: 10 },
    ]
    const { container } = renderBullet({ data, rowFormat: () => jobs, ranges: undefined })
    expect(document.body.innerHTML).not.toContain('NaN')
    expect(headers()).toEqual(['Name', 'Value', 'Target', 'Forecast', 'Difference'])
    expect(tableRows()).toEqual([
      ['Full', '40 jobs', '30 jobs', '50 jobs', '20 jobs forecast'],
      ['No target', '20 jobs', EMPTY, EMPTY, EMPTY],
      ['No forecast', '10 jobs', '15 jobs', EMPTY, '-5 jobs'],
      ['No value', EMPTY, '10 jobs', EMPTY, EMPTY],
    ])
    expect(texts(container, 'left', 'row-sublabel')).toEqual([
      'target 30 jobs',
      'target 15 jobs',
      'target 10 jobs',
    ])
    expect(texts(container, 'right')).toEqual(['50 jobs', '20 jobs', '10 jobs'])
    pressOn('ArrowDown')
    expect(live(container)).toBe('1 of 3, Full, 40 jobs, target 30 jobs, forecast 50 jobs, 20 jobs')
    pressOn('ArrowDown')
    expect(live(container)).toBe('2 of 3, No target, 20 jobs')
    pressOn('ArrowDown')
    expect(live(container)).toBe('3 of 3, No forecast, 10 jobs, target 15 jobs, -5 jobs')
    expect(pill(container)).toEqual(['No forecast', '10 jobs', 'target 15 jobs', '-5 jobs'])
    expect(document.body.innerHTML).not.toContain('NaN')
  })
})

describe('<BulletChart> repeated ids (spec §6)', () => {
  it('warns about repeated ids and does not throw', () => {
    const spy = quiet()
    const { container } = renderBullet({ id: (d, i) => (i < 2 ? 'same' : d.name) })
    expect(warned(spy, 'duplicate id')).toHaveLength(1)
    expect(bars(container)).toHaveLength(4)
    for (let i = 0; i < 4; i++) pressOn('ArrowDown')
    expect(live(container)).toBe(`4 of 4, ${SPOKEN[3]}`)
  })
})

describe('<BulletChart> forecast clamped to the scale end (final review 7)', () => {
  it('draws no zero-width hatch and lists no forecast when value and forecast both clamp to max', () => {
    quiet()
    const data: Measure[] = [
      { name: 'Over', value: 120, forecast: 150, target: 80, ranges: [40, 100], max: 100 },
    ]
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(0)
    expect(keyWords(container)).toEqual(['Poor', 'Good', 'Target'])
    // The outline still frames the full bar.
    expect(parts(container, '[data-ch-part="bullet-outline"]')).toHaveLength(1)
  })

  it('still draws and lists a hatch that keeps some width at the scale end', () => {
    quiet()
    const data: Measure[] = [
      { name: 'Near', value: 90, forecast: 150, target: 80, ranges: [40, 100], max: 100 },
    ]
    const { container } = renderBullet({ data })
    expect(forecasts(container)).toHaveLength(1)
    expect(num(forecasts(container)[0], 'width')).toBeGreaterThan(0)
    expect(keyWords(container)).toEqual(['Poor', 'Good', 'Target', 'Forecast'])
  })
})

describe('<BulletChart> layout props (review focus 6)', () => {
  it('sizes each row from rowHeight', () => {
    const { container } = renderBullet({ rowHeight: 40, legend: false })
    expect(svgHeight(container)).toBe(160)
    const [first, second] = bandRows(container)
    // 20 px bands centred in 40 px rows.
    expect(num(first?.[0], 'y')).toBe(10)
    expect(num(second?.[0], 'y')).toBe(50)
  })

  it('takes the label column width from labelWidth', () => {
    const { container } = renderBullet({ labelWidth: 120, legend: false })
    expect(container.querySelector('svg > g')).toHaveAttribute('transform', 'translate(120,0)')
    const end = bandRows(container)[0]?.at(-1)
    expect(num(end, 'x') + num(end, 'width')).toBeCloseTo(640 - 120 - TARGETS_VALUE_COLUMN)
  })

  it('lets a user margin win over the computed one', () => {
    const { container } = renderBullet({
      margin: { left: 100, top: 12, bottom: 8 },
      legend: false,
    })
    expect(container.querySelector('svg > g')).toHaveAttribute('transform', 'translate(100,12)')
    expect(svgHeight(container)).toBe(240 + 12 + 8)
    const end = bandRows(container)[0]?.at(-1)
    expect(num(end, 'x') + num(end, 'width')).toBeCloseTo(640 - 100 - TARGETS_VALUE_COLUMN)
  })

  it('draws a single-row chart: one row of marks, its key and its reading', () => {
    const data = targets.slice(0, 1)
    const { container } = renderBullet({ data })
    expect(bandRows(container)).toHaveLength(1)
    expect(bars(container)).toHaveLength(1)
    expect(ticks(container)).toHaveLength(1)
    expect(forecasts(container)).toHaveLength(0)
    // One 60 px row, then the 8 px gap and one 24 px key line.
    expect(svgHeight(container)).toBe(60 + 8 + 24)
    expect(keyWords(container)).toEqual(['Poor', 'Fair', 'Good', 'Target'])
    const tick = ticks(container)[0]
    expect(num(tick, 'x') + 1.5).toBeCloseTo((32 / 50) * W_SHORT)
    expect(num(tick, 'y')).toBe(30 - 14)
    pressOn('ArrowDown')
    expect(live(container)).toBe(`1 of 1, ${SPOKEN[0]}`)
  })
})
