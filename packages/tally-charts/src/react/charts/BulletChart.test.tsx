import { render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createFormatter, type FormatSpec } from '../../core/format'
import { ChartsProvider } from '../ChartsProvider'
import { BulletChart, type BulletChartProps } from './BulletChart'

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

/** The plot between the 160 px label column and the 96 px value column. */
const W = 640 - 160 - 96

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
    const { container } = renderBullet()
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
    const { container } = renderBullet({ layout, width })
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
    expect(num(bars(container)[0], 'width')).toBeCloseTo(W)
    const [row] = bandRows(container)
    expect(num(row?.[0], 'width')).toBeCloseTo((20 / 60) * W)
    const last = row?.at(-1)
    expect(num(last, 'x') + num(last, 'width')).toBeCloseTo(W)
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
      expect.closeTo(W),
      expect.closeTo(W),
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
    expect(num(bars(container)[0], 'width')).toBeCloseTo(0.5 * W)
    expect(num(ticks(container)[0], 'x') + 1.5).toBeCloseTo(0.75 * W)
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
      expect(num(hatch, 'x') + num(hatch, 'width')).toBeCloseTo(W)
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
