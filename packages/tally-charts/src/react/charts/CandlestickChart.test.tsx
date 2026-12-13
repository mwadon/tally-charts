import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChartsProvider } from '../ChartsProvider'
import { useChart } from '../context'
import type { ChartPoint } from '../types'
import { CandlestickChart, type CandlestickChartProps } from './CandlestickChart'

// Records every points array a mark registers, so a test can see whether a re-render with the
// same props registers a new array. The real hook still runs.
const registered = vi.hoisted(() => [] as (readonly ChartPoint[])[])
vi.mock('../useRegisterPoints', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../useRegisterPoints')>()
  return {
    useRegisterPoints: (points: readonly ChartPoint[]) => {
      if (points.length > 0) registered.push(points)
      actual.useRegisterPoints(points)
    },
  }
})

type Day = {
  day: string
  open: number | null
  high: number | null
  low: number | null
  close: number | null
  volume?: number | null
}
// Up, down, flat, up.
const days: Day[] = [
  { day: 'Mon', open: 10, high: 14, low: 9, close: 12, volume: 100 },
  { day: 'Tue', open: 12, high: 13, low: 8, close: 10, volume: 200 },
  { day: 'Wed', open: 10, high: 11, low: 9, close: 10, volume: 50 },
  { day: 'Thu', open: 10, high: 16, low: 10, close: 15, volume: 150 },
]

// A fixed plot: 300 × 240 with margins 16 / 0 / 28 / 40 leaves 260 × 196 for the domain [0, 20].
// Four bands with padding 0.4 and half of it outside: step 65, band 39, first band at 13.
const HEIGHT = 240
const PLOT = 196
const STEP = 65
const DOMAIN = [0, 20] as const
const centerOf = (i: number) => 13 + 39 / 2 + i * STEP
const yOf = (v: number, pane = PLOT) => pane - (v * pane) / 20

function renderChart(props: Partial<CandlestickChartProps<Day>> = {}) {
  return render(
    <CandlestickChart<Day>
      data={days}
      x="day"
      open="open"
      high="high"
      low="low"
      close="close"
      width={300}
      height={HEIGHT}
      domain={DOMAIN}
      lastClose={false}
      title="Lumber price"
      animate={false}
      {...props}
    />,
  )
}

const parts = (root: HTMLElement, part: string) => [
  ...root.querySelectorAll<SVGElement>(`[data-ch-part="${part}"]`),
]
const num = (el: Element | null | undefined, attr: string) => Number(el?.getAttribute(attr))
const candles = (root: HTMLElement) => parts(root, 'candle')
const hits = (root: HTMLElement) => parts(root, 'bar-hit')
const body = (candle: Element) => candle.querySelector('[data-ch-part="candle-body"]')
const wick = (candle: Element) => candle.querySelector('[data-ch-part="candle-wick"]')
const liveOf = (root: HTMLElement) => root.querySelector('[aria-live="polite"]') as HTMLElement
const pillOf = (root: HTMLElement) =>
  parts(root, 'pill-segment').map((segment) => segment.textContent)
const quiet = () => vi.spyOn(console, 'warn').mockImplementation(() => {})
const tableRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .map((row) => [...row.querySelectorAll('th,td')].map((cell) => cell.textContent))

describe('<CandlestickChart>', () => {
  it('draws one candle per row: gain for a close at or above the open, loss below it', () => {
    const { container } = renderChart()
    expect(candles(container).map((c) => c.getAttribute('data-ch-direction'))).toEqual([
      'up',
      'down',
      'up',
      'up',
    ])
    expect(candles(container).map((c) => c.getAttribute('data-ch-tone'))).toEqual([
      'gain',
      'loss',
      'gain',
      'gain',
    ])
    expect(candles(container)[1]?.getAttribute('style')).toContain('var(--ch-loss)')
  })

  it('places the wick on the band centre from high to low and the body between open and close', () => {
    const { container } = renderChart()
    const [mon, tue, wed] = candles(container) as [SVGElement, SVGElement, SVGElement]
    expect(num(wick(mon), 'x1')).toBeCloseTo(centerOf(0))
    expect(num(wick(mon), 'x2')).toBeCloseTo(centerOf(0))
    expect(num(wick(mon), 'y1')).toBeCloseTo(yOf(14))
    expect(num(wick(mon), 'y2')).toBeCloseTo(yOf(9))
    // The band is 39 px wide; the body stops at 24.
    expect(num(body(mon), 'width')).toBe(24)
    expect(num(body(mon), 'x')).toBeCloseTo(centerOf(0) - 12)
    expect(num(body(mon), 'y')).toBeCloseTo(yOf(12))
    expect(num(body(mon), 'height')).toBeCloseTo(yOf(10) - yOf(12))
    expect(num(wick(tue), 'x1')).toBeCloseTo(centerOf(1))
    expect(num(body(tue), 'y')).toBeCloseTo(yOf(12))
    // Open equals close: a 1 px body centred on the price.
    expect(num(body(wed), 'height')).toBe(1)
    expect(num(body(wed), 'y')).toBeCloseTo(yOf(10) - 0.5)
  })

  it('infers a nice price domain from the lows and highs, without zero', () => {
    const { container } = renderChart({ domain: undefined })
    const ticks = parts(container, 'axis-label')
      .map((t) => Number(t.textContent))
      .filter(Number.isFinite)
    expect(Math.min(...ticks)).toBe(8)
    expect(Math.max(...ticks)).toBe(16)
    expect(parts(container, 'grid-line')).toHaveLength(ticks.length)
  })

  it('labels the periods under the plot and the prices on the left', () => {
    const { container } = renderChart()
    const axes = parts(container, 'axis')
    expect(axes.map((a) => a.getAttribute('data-ch-side'))).toEqual(['left', 'bottom'])
    expect([...(axes[1] as Element).children].map((t) => t.textContent)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
    ])
    // The period labels hang under the whole plot.
    expect(num((axes[1] as Element).children[0], 'y')).toBe(PLOT + 8)
  })

  it('hides the axes and the grid on request and gives their margins back', () => {
    const { container } = renderChart({ axis: 'none', valueAxis: 'none', grid: false })
    expect(parts(container, 'axis')).toHaveLength(0)
    expect(parts(container, 'grid-line')).toHaveLength(0)
    // No left margin: the plot is 300 px wide, so the first band starts at 15 (step 75, band 45).
    expect(num(wick(candles(container)[0] as Element), 'x1')).toBeCloseTo(15 + 22.5)
  })

  it('keeps the grid at the default ticks without a price axis', () => {
    const { container } = renderChart({ valueAxis: 'none' })
    expect(parts(container, 'grid-line').length).toBeGreaterThan(2)
  })

  describe('volume', () => {
    // A fifth of the 196 px plot (39 px) under a 12 px gap: the prices keep 145 px.
    const PRICE = 145
    const VOLUME_TOP = 157

    it('draws a strip of bars under the prices, each in its candle tone and width', () => {
      const { container } = renderChart({ volume: 'volume' })
      const bars = parts(container, 'candle-volume')
      expect(bars).toHaveLength(4)
      expect(bars.map((b) => b.getAttribute('data-ch-tone'))).toEqual([
        'gain',
        'loss',
        'gain',
        'gain',
      ])
      // The largest volume (Tue, 200) fills the strip; the others are in proportion.
      expect(bars.map((b) => num(b, 'height'))).toEqual([19.5, 39, 9.75, 29.25])
      for (const bar of bars) expect(num(bar, 'y') + num(bar, 'height')).toBeCloseTo(PLOT)
      expect(num(bars[0], 'x')).toBeCloseTo(centerOf(0) - 12)
      expect(num(bars[0], 'width')).toBe(24)
      const base = parts(container, 'candle-baseline')[0]
      expect(num(base, 'y1')).toBe(PLOT)
      expect(num(base, 'x2')).toBe(260)
    })

    it('draws the prices, the grid and the price axis in the pane above the strip', () => {
      const { container } = renderChart({ volume: 'volume' })
      const [mon] = candles(container) as [SVGElement]
      expect(num(wick(mon), 'y1')).toBeCloseTo(yOf(14, PRICE))
      expect(num(body(mon), 'y')).toBeCloseTo(yOf(12, PRICE))
      for (const line of parts(container, 'grid-line')) {
        expect(num(line, 'y1')).toBeLessThanOrEqual(PRICE)
      }
      const left = parts(container, 'axis')[0] as Element
      const labels = [...left.children]
      expect(labels.every((t) => num(t, 'y') <= PRICE)).toBe(true)
      // The period labels stay under the strip.
      expect(num((parts(container, 'axis')[1] as Element).children[0], 'y')).toBe(PLOT + 8)
    })

    it('names the strip on the price axis side', () => {
      const { container } = renderChart({ volume: 'volume' })
      const label = parts(container, 'candle-volumes')[0]?.querySelector('text')
      expect(label).toHaveTextContent('Vol')
      expect(num(label, 'y')).toBeCloseTo(VOLUME_TOP + 19.5)
      const without = renderChart({ volume: 'volume', valueAxis: 'none' })
      expect(parts(without.container, 'candle-volumes')[0]?.querySelector('text')).toBeNull()
    })

    it('draws no bar for a missing, zero or negative volume', () => {
      const data = [
        { ...days[0], volume: null },
        { ...days[1], volume: 0 },
        { ...days[2], volume: -5 },
        days[3],
      ] as Day[]
      const { container } = renderChart({ data, volume: 'volume' })
      expect(parts(container, 'candle-volume')).toHaveLength(1)
      expect(candles(container)).toHaveLength(4)
    })

    it('draws no strip without the prop', () => {
      const { container } = renderChart()
      expect(parts(container, 'candle-volumes')).toHaveLength(0)
    })
  })

  describe('last close', () => {
    it('rules the last close across the prices and writes it on a tag in the right margin', () => {
      const { container } = renderChart({ lastClose: true, format: 'currency' })
      const line = parts(container, 'candle-last-line')[0]
      const tag = parts(container, 'candle-last-tag')[0] as SVGElement
      // "$15" is 3 characters: 20 px of text and 8 px padding either side, after a 4 px gap.
      const plot = 300 - 40 - 40
      expect(num(line, 'y1')).toBeCloseTo(yOf(15))
      expect(num(line, 'x1')).toBe(0)
      expect(num(line, 'x2')).toBe(plot + 4)
      expect(tag.querySelector('text')).toHaveTextContent('$15')
      expect(num(tag.querySelector('rect'), 'x')).toBe(plot + 4)
      expect(num(tag.querySelector('rect'), 'width')).toBe(36)
      expect(num(tag.querySelector('rect'), 'y')).toBeCloseTo(yOf(15) - 10)
    })

    it('is on by default and writes the tag like the price axis', () => {
      const { container } = renderChart({
        lastClose: undefined,
        valueAxisFormat: (v) => `${v} pts`,
      })
      expect(parts(container, 'candle-last-tag')[0]?.querySelector('text')).toHaveTextContent(
        '15 pts',
      )
    })

    it('takes the last row that has a candle', () => {
      const warn = quiet()
      const data = [...days, { day: 'Fri', open: null, high: null, low: null, close: null }]
      const { container } = renderChart({ data, lastClose: true })
      expect(parts(container, 'candle-last-tag')[0]?.querySelector('text')).toHaveTextContent('15')
      warn.mockRestore()
    })

    it('draws nothing when off, without candles, or for a close outside the domain', () => {
      expect(parts(renderChart().container, 'candle-last')).toHaveLength(0)
      expect(
        parts(renderChart({ lastClose: true, domain: [0, 12] }).container, 'candle-last'),
      ).toHaveLength(0)
    })
  })

  describe('rows that cannot be drawn', () => {
    it('skips a row with a missing price, keeps its band and warns once', () => {
      const warn = quiet()
      const data = [days[0], { ...days[1], high: null }, days[2], days[3]] as Day[]
      const { container } = renderChart({ data })
      expect(candles(container)).toHaveLength(3)
      expect(hits(container)).toHaveLength(3)
      // Wed keeps its own band.
      expect(num(wick(candles(container)[1] as Element), 'x1')).toBeCloseTo(centerOf(2))
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('skipped the row at index 1')
      // The table marks every empty cell.
      expect(tableRows()[2]).toEqual(['Tue', ...Array(4).fill('—no value')])
      warn.mockRestore()
    })

    it('widens a wick that would not cover its body, with a warning', () => {
      const warn = quiet()
      const data = [{ day: 'Mon', open: 10, high: 11, low: 10.5, close: 12 }]
      const { container } = renderChart({ data })
      const [mon] = candles(container) as [SVGElement]
      expect(num(wick(mon), 'y1')).toBeCloseTo(yOf(12))
      expect(num(wick(mon), 'y2')).toBeCloseTo(yOf(10))
      expect(warn.mock.calls[0]?.[0]).toContain('moved the high or low at index 0')
      warn.mockRestore()
    })

    it('warns about repeated periods', () => {
      const warn = quiet()
      renderChart({ data: [days[0], days[0]] as Day[] })
      expect(warn.mock.calls.some(([message]) => String(message).includes('repeated values'))).toBe(
        true,
      )
      warn.mockRestore()
    })

    it('shows the empty state without data', () => {
      const { container } = renderChart({ data: [] })
      expect(parts(container, 'empty')[0]).toHaveTextContent('No data')
      expect(candles(container)).toHaveLength(0)
    })
  })

  describe('interaction', () => {
    it('gives every candle a column-wide hit area over the whole height', () => {
      const { container } = renderChart({ volume: 'volume' })
      const areas = hits(container)
      expect(areas).toHaveLength(4)
      expect(num(areas[0], 'x')).toBeCloseTo(centerOf(0) - STEP / 2)
      expect(num(areas[0], 'width')).toBeCloseTo(STEP)
      expect(num(areas[1], 'x')).toBeCloseTo(num(areas[0], 'x') + STEP)
      expect(num(areas[0], 'y')).toBe(-16)
      expect(num(areas[0], 'height')).toBe(HEIGHT)
    })

    it('shows the period, the four prices and the volume in the tooltip, the close in its tone', () => {
      const { container } = renderChart({ volume: 'volume', format: 'currency' })
      fireEvent.pointerEnter(hits(container)[1] as Element)
      expect(pillOf(container)).toEqual([
        'Tue',
        '$12Open',
        '$13High',
        '$8Low',
        '$10Close',
        '200Volume',
      ])
      const close = parts(container, 'pill-segment')[4]
      expect(close).toHaveAttribute('data-ch-tone', 'loss')
      expect(parts(container, 'pill-segment')[1]).not.toHaveAttribute('data-ch-tone')
    })

    it('leaves the volume out of the tooltip without the prop and for a row without one', () => {
      const plain = renderChart()
      fireEvent.pointerEnter(hits(plain.container)[0] as Element)
      expect(pillOf(plain.container)).toHaveLength(5)
      plain.unmount()
      const data = [{ ...days[0], volume: null }, ...days.slice(1)] as Day[]
      const { container } = renderChart({ data, volume: 'volume' })
      fireEvent.pointerEnter(hits(container)[0] as Element)
      expect(pillOf(container)).toHaveLength(5)
    })

    it('marks the active candle and its volume bar and dims the others', () => {
      const { container } = renderChart({ volume: 'volume' })
      fireEvent.pointerEnter(hits(container)[2] as Element)
      const state = (part: string) =>
        parts(container, part).map(
          (el) => el.getAttribute('data-ch-active') ?? el.getAttribute('data-ch-dimmed') ?? '',
        )
      expect(candles(container).map((c) => c.getAttribute('data-ch-active'))).toEqual([
        null,
        null,
        'true',
        null,
      ])
      expect(candles(container).map((c) => c.getAttribute('data-ch-dimmed'))).toEqual([
        'true',
        'true',
        null,
        'true',
      ])
      expect(state('candle-volume')).toEqual(['true', 'true', 'true', 'true'])
      expect(parts(container, 'candle-volume')[2]).toHaveAttribute('data-ch-active', 'true')
    })

    it('does not dim with dimInactive off', () => {
      const { container } = renderChart({ dimInactive: false })
      fireEvent.pointerEnter(hits(container)[2] as Element)
      expect(container.querySelector('[data-ch-dimmed]')).toBeNull()
    })

    it('moves along the candles with the arrow keys and reads each one', () => {
      const { container } = renderChart({ volume: 'volume', format: 'currency' })
      const chart = screen.getByRole('application')
      fireEvent.focus(chart)
      expect(liveOf(container)).toHaveTextContent(
        '1 of 4, Mon, open $10, high $14, low $9, close $12, volume 100',
      )
      fireEvent.keyDown(chart, { key: 'ArrowRight' })
      expect(liveOf(container)).toHaveTextContent(
        '2 of 4, Tue, open $12, high $13, low $8, close $10, volume 200',
      )
      fireEvent.keyDown(chart, { key: 'End' })
      expect(candles(container)[3]).toHaveAttribute('data-ch-active', 'true')
      fireEvent.keyDown(chart, { key: 'Escape' })
      expect(container.querySelector('[data-ch-active]')).toBeNull()
    })

    it('reads a candle without the volume when there is none', () => {
      const { container } = renderChart()
      fireEvent.focus(screen.getByRole('application'))
      expect(liveOf(container)).toHaveTextContent(
        /^1 of 4, Mon, open 10, high 14, low 9, close 12$/,
      )
    })

    it('anchors the point on the top of the wick', () => {
      const onActiveChange = vi.fn()
      const { container } = renderChart({ onActiveChange })
      fireEvent.pointerEnter(hits(container)[3] as Element)
      const point = onActiveChange.mock.calls[0]?.[1] as ChartPoint<Day>
      expect(point.x).toBeCloseTo(centerOf(3))
      expect(point.y).toBeCloseTo(yOf(16))
      expect(point.datum).toBe(days[3])
    })

    it('selects with a click and with Enter, with the row id and the row', () => {
      const onSelect = vi.fn()
      const { container } = renderChart({ onSelect, id: 'day' })
      expect(hits(container)[0]).toHaveAttribute('data-ch-selectable', 'true')
      fireEvent.click(hits(container)[1] as Element)
      expect(onSelect).toHaveBeenLastCalledWith('Tue', expect.objectContaining({ datum: days[1] }))
      const chart = screen.getByRole('application')
      fireEvent.focus(chart)
      fireEvent.keyDown(chart, { key: 'Enter' })
      expect(onSelect).toHaveBeenLastCalledWith('Mon', expect.objectContaining({ datum: days[0] }))
    })

    it('uses the data index as the id by default', () => {
      const onActiveChange = vi.fn()
      const { container } = renderChart({ onActiveChange })
      fireEvent.pointerEnter(hits(container)[2] as Element)
      expect(onActiveChange).toHaveBeenLastCalledWith(2, expect.anything())
    })

    it('renders a custom tooltip with the row, and none when off', () => {
      const custom = renderChart({ tooltip: (point) => <b>{point.datum.day} custom</b> })
      fireEvent.pointerEnter(hits(custom.container)[0] as Element)
      expect(parts(custom.container, 'tooltip')[0]).toHaveTextContent('Mon custom')
      custom.unmount()
      const off = renderChart({ tooltip: false })
      fireEvent.pointerEnter(hits(off.container)[0] as Element)
      expect(parts(off.container, 'tooltip')).toHaveLength(0)
    })

    it('registers the same points again when nothing changed', () => {
      const { rerender } = renderChart()
      const first = registered.at(-1)
      rerender(
        <CandlestickChart<Day>
          data={days}
          x="day"
          open="open"
          high="high"
          low="low"
          close="close"
          width={300}
          height={HEIGHT}
          domain={DOMAIN}
          lastClose={false}
          title="Lumber price"
          animate={false}
        />,
      )
      expect(registered.at(-1)).toBe(first)
    })
  })

  describe('labels and dates', () => {
    const dated = [
      { date: '2026-10-19', open: 10, high: 14, low: 9, close: 12 },
      { date: '2026-10-20', open: 12, high: 13, low: 8, close: 10 },
      { date: '2026-10-21', open: 10, high: 11, low: 9, close: 10 },
    ]
    const renderDated = (props: Partial<CandlestickChartProps<(typeof dated)[number]>> = {}) =>
      render(
        <CandlestickChart
          data={dated}
          x="date"
          open="open"
          high="high"
          low="low"
          close="close"
          width={400}
          lastClose={false}
          title="Lumber price"
          {...props}
        />,
      )
    const bottom = (root: HTMLElement) =>
      [...(root.querySelector('[data-ch-side="bottom"]')?.children ?? [])].map((t) => t.textContent)

    it('writes the periods as they are without a date format', () => {
      const { container } = renderDated()
      expect(bottom(container)).toEqual(['2026-10-19', '2026-10-20', '2026-10-21'])
      expect(tableRows()[0]?.[0]).toBe('Date')
      expect(tableRows()[1]?.[0]).toBe('2026-10-19')
    })

    it('writes dates in the given format on the axis, in the tooltip, aloud and in the table', () => {
      const { container } = renderDated({ dateFormat: { month: 'short', day: 'numeric' } })
      expect(bottom(container)).toEqual(['Oct 19', 'Oct 20', 'Oct 21'])
      fireEvent.pointerEnter(hits(container)[1] as Element)
      expect(pillOf(container)[0]).toBe('Oct 20')
      expect(tableRows()[1]?.[0]).toBe('Oct 19')
      fireEvent.focus(screen.getByRole('application'))
      fireEvent.keyDown(screen.getByRole('application'), { key: 'Home' })
      expect(liveOf(container)).toHaveTextContent('1 of 3, Oct 19, open 10')
    })

    it("writes daily dates in full with 'auto' and months for monthly rows", () => {
      const daily = renderDated({ dateFormat: 'auto', axis: 'ends' })
      expect(bottom(daily.container)).toEqual(['Oct 19, 2026', 'Oct 21, 2026'])
      daily.unmount()
      const monthly = dated.map((row, i) => ({ ...row, date: `2026-0${i + 1}-01` }))
      const { container } = renderDated({ data: monthly, dateFormat: 'auto' })
      expect(bottom(container)).toEqual(['Jan 2026', 'Feb 2026', 'Mar 2026'])
    })

    it('reads Date objects and epoch milliseconds, in the provider locale', () => {
      const data = dated.map((row) => ({ ...row, date: new Date(row.date) }))
      const { container } = render(
        <ChartsProvider locale="pl-PL">
          <CandlestickChart
            data={data}
            x={(d) => d.date.getTime()}
            open="open"
            high="high"
            low="low"
            close="close"
            width={400}
            lastClose={false}
            dateFormat={{ month: 'short', day: 'numeric' }}
            title="Lumber price"
          />
        </ChartsProvider>,
      )
      expect(bottom(container)).toEqual(['19 paź', '20 paź', '21 paź'])
    })

    it('writes a value that is not a date as it is, with a warning', () => {
      const warn = quiet()
      const data = [{ ...dated[0], date: 'someday' }, ...dated.slice(1)] as typeof dated
      const { container } = renderDated({ data, dateFormat: 'day' })
      expect(bottom(container)[0]).toBe('someday')
      expect(warn.mock.calls.some(([message]) => String(message).includes('`dateFormat`'))).toBe(
        true,
      )
      warn.mockRestore()
    })

    it('names the periods with `label` in the tooltip and the table, the axis keeping `x`', () => {
      const { container } = renderDated({ label: (d) => `Day ${d.date.slice(-2)}` })
      expect(bottom(container)[0]).toBe('2026-10-19')
      fireEvent.pointerEnter(hits(container)[0] as Element)
      expect(pillOf(container)[0]).toBe('Day 19')
      expect(tableRows()[1]?.[0]).toBe('Day 19')
    })

    it('keeps the dates on the axis when `label` names the periods', () => {
      const { container } = renderDated({
        label: (d) => `Day ${d.date.slice(-2)}`,
        dateFormat: { month: 'short', day: 'numeric' },
      })
      expect(bottom(container)).toEqual(['Oct 19', 'Oct 20', 'Oct 21'])
      fireEvent.pointerEnter(hits(container)[0] as Element)
      expect(pillOf(container)[0]).toBe('Day 19')
    })

    it('labels the period axis with a function', () => {
      const { container } = renderDated({ axisFormat: (value) => String(value).slice(5) })
      expect(bottom(container)).toEqual(['10-19', '10-20', '10-21'])
    })
  })

  describe('data table', () => {
    it('lists the period and the four prices, and the volume when given', () => {
      renderChart({ volume: 'volume', format: 'currency' })
      expect(tableRows()).toEqual([
        ['Day', 'Open', 'High', 'Low', 'Close', 'Volume'],
        ['Mon', '$10', '$14', '$9', '$12', '100'],
        ['Tue', '$12', '$13', '$8', '$10', '200'],
        ['Wed', '$10', '$11', '$9', '$10', '50'],
        ['Thu', '$10', '$16', '$10', '$15', '150'],
      ])
      expect(screen.getByRole('table')).toHaveAccessibleName('Lumber price')
    })

    it('has no volume column without the prop', () => {
      renderChart()
      expect(tableRows()[0]).toEqual(['Day', 'Open', 'High', 'Low', 'Close'])
    })

    it('names function accessors from the messages and formats the volume on its own', () => {
      render(
        <ChartsProvider messages={{ open: 'Otwarcie', volume: 'Wolumen', headerPeriod: 'Okres' }}>
          <CandlestickChart<Day>
            data={days}
            x={(d) => d.day}
            open={(d) => d.open as number}
            high="high"
            low="low"
            close="close"
            volume={(d) => (d.volume as number) * 1000}
            volumeFormat="currency-compact"
            width={300}
            title="Lumber price"
          />
        </ChartsProvider>,
      )
      expect(tableRows()[0]).toEqual(['Okres', 'Otwarcie', 'High', 'Low', 'Close', 'Wolumen'])
      expect(tableRows()[1]?.[5]).toBe('$100K')
    })

    it('renames headers and the caption, and can be turned off', () => {
      const { unmount } = renderChart({
        dataTable: { caption: 'Daily prices', columns: { Day: 'Session' } },
      })
      expect(tableRows()[0]?.[0]).toBe('Session')
      expect(screen.getByRole('table')).toHaveAccessibleName('Daily prices')
      unmount()
      renderChart({ dataTable: false })
      expect(screen.queryByRole('table')).toBeNull()
    })
  })

  it('takes its spoken and shown texts from the messages', () => {
    const { container } = render(
      <ChartsProvider
        messages={{
          candle: '{label}: {open} → {close} ({low}–{high})',
          candleVolume: 'obrót {value}',
          close: 'Zamknięcie',
          volumeAxis: 'Wol.',
        }}
      >
        <CandlestickChart<Day>
          data={days}
          x="day"
          open="open"
          high="high"
          low="low"
          close="close"
          volume="volume"
          width={300}
          title="Lumber price"
        />
      </ChartsProvider>,
    )
    fireEvent.focus(screen.getByRole('application'))
    expect(liveOf(container)).toHaveTextContent('1 of 4, Mon: 10 → 12 (9–14), obrót 100')
    expect(pillOf(container)[4]).toBe('12Zamknięcie')
    expect(parts(container, 'candle-volumes')[0]?.querySelector('text')).toHaveTextContent('Wol.')
  })

  it('gives children the price pane, so a custom mark stays clear of the volume', () => {
    const seen: number[] = []
    function Probe() {
      const chart = useChart()
      seen.push(chart.innerHeight)
      const y = chart.y.kind === 'linear' ? chart.y.scale(20) : Number.NaN
      return <circle data-testid="probe" cy={y} />
    }
    renderChart({ volume: 'volume', children: <Probe /> })
    expect(seen.at(-1)).toBe(145)
    expect(screen.getByTestId('probe')).toHaveAttribute('cy', '0')
  })

  it('is 280 px high by default and follows an aspect ratio', () => {
    const fixed = renderChart({ height: undefined })
    expect(fixed.container.querySelector('svg')).toHaveAttribute('height', '280')
    fixed.unmount()
    const { container } = renderChart({ height: undefined, aspectRatio: 2 })
    expect(container.querySelector('svg')).toHaveAttribute('height', '150')
  })

  it('makes room with `margin` and spaces the candles with `padding`', () => {
    const { container } = renderChart({ margin: { left: 60 }, padding: 0 })
    // 240 px over four bands without padding: 60 px each.
    expect(num(wick(candles(container)[0] as Element), 'x1')).toBeCloseTo(30)
    expect(num(hits(container)[0], 'width')).toBeCloseTo(60)
  })
})
