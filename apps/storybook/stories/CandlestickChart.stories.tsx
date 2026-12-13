import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CSSProperties } from 'react'
import { CandlestickChart, Legend } from 'tally-charts'

// The artboard "CandlestickChart", with fictional data: the daily price of framing lumber over
// 24 trading days. It rises from $512 to $576, 15 days close up (hollow) and 9 down (filled), and
// the volume runs underneath.
const days = [
  { date: '2026-10-19', open: 512, high: 523, low: 506, close: 520, volume: 380 },
  { date: '2026-10-20', open: 520, high: 526, low: 518, close: 524, volume: 290 },
  { date: '2026-10-21', open: 524, high: 527, low: 518, close: 520, volume: 200 },
  { date: '2026-10-22', open: 520, high: 536, low: 518, close: 530, volume: 310 },
  { date: '2026-10-23', open: 530, high: 540, low: 528, close: 534, volume: 360 },
  { date: '2026-10-26', open: 534, high: 536, low: 522, close: 528, volume: 190 },
  { date: '2026-10-27', open: 528, high: 531, low: 520, close: 524, volume: 310 },
  { date: '2026-10-28', open: 524, high: 528, low: 517, close: 520, volume: 210 },
  { date: '2026-10-29', open: 520, high: 535, low: 516, close: 532, volume: 270 },
  { date: '2026-10-30', open: 532, high: 546, low: 530, close: 544, volume: 430 },
  { date: '2026-11-02', open: 544, high: 556, low: 538, close: 550, volume: 280 },
  { date: '2026-11-03', open: 550, high: 566, low: 546, close: 560, volume: 330 },
  { date: '2026-11-04', open: 560, high: 563, low: 552, close: 554, volume: 360 },
  { date: '2026-11-05', open: 554, high: 568, low: 550, close: 562, volume: 410 },
  { date: '2026-11-06', open: 562, high: 576, low: 560, close: 572, volume: 270 },
  { date: '2026-11-09', open: 572, high: 575, low: 558, close: 562, volume: 280 },
  { date: '2026-11-10', open: 562, high: 564, low: 550, close: 552, volume: 410 },
  { date: '2026-11-11', open: 552, high: 568, low: 548, close: 564, volume: 460 },
  { date: '2026-11-12', open: 564, high: 578, low: 558, close: 572, volume: 200 },
  { date: '2026-11-13', open: 572, high: 580, low: 566, close: 576, volume: 400 },
  { date: '2026-11-16', open: 576, high: 578, low: 568, close: 572, volume: 380 },
  { date: '2026-11-17', open: 572, high: 576, low: 556, close: 562, volume: 450 },
  { date: '2026-11-18', open: 562, high: 572, low: 556, close: 570, volume: 290 },
  { date: '2026-11-19', open: 570, high: 578, low: 564, close: 576, volume: 190 },
]

// The chart 584 px wide (card padding 28 on each side), as on the artboard.
const ARTBOARD: CSSProperties = { maxWidth: 640 }

function LumberPrices({ style = ARTBOARD }: { style?: CSSProperties }) {
  return (
    <article className="card card-wide" style={style}>
      <header className="card-header">
        <h2 className="card-title">Lumber price, daily</h2>
        <span className="card-meta">$576 · +12.5% in 24 days</span>
      </header>
      <CandlestickChart
        data={days}
        x="date"
        open="open"
        high="high"
        low="low"
        close="close"
        volume="volume"
        dateFormat={{ month: 'short', day: 'numeric' }}
        format="currency"
        title="Lumber price per thousand board feet, daily"
        description="The price rises from $512 to $576 over 24 trading days; 15 days close up and 9 down."
      />
      <div className="legend-gap">
        <Legend
          items={[
            { label: 'Closed up', tone: 'gain', outline: true, count: 15 },
            { label: 'Closed down', tone: 'loss', count: 9 },
          ]}
        />
      </div>
    </article>
  )
}

const meta = {
  title: 'Charts/CandlestickChart',
  component: LumberPrices,
} satisfies Meta<typeof LumberPrices>

export default meta
type Story = StoryObj<typeof meta>

export const Light: Story = { parameters: { theme: 'light' } }
export const Dark: Story = { parameters: { theme: 'dark' } }

// The same days with the chart 304 px wide: the bodies narrow and the date labels thin out.
export const Narrow: Story = {
  parameters: { theme: 'light' },
  args: { style: { maxWidth: 360 } },
}

// Defaults only: no theme of its own, no volume, the periods written as they are.
const weeks = [
  { week: 'W36', open: 41.2, high: 43.1, low: 40.6, close: 42.6 },
  { week: 'W37', open: 42.6, high: 44.0, low: 41.9, close: 43.4 },
  { week: 'W38', open: 43.4, high: 43.8, low: 40.9, close: 41.5 },
  { week: 'W39', open: 41.5, high: 42.2, low: 39.8, close: 40.3 },
  { week: 'W40', open: 40.3, high: 42.9, low: 40.1, close: 42.5 },
  { week: 'W41', open: 42.5, high: 45.2, low: 42.3, close: 44.8 },
  { week: 'W42', open: 44.8, high: 45.0, low: 43.2, close: 43.6 },
  { week: 'W43', open: 43.6, high: 46.4, low: 43.5, close: 46.1 },
]

export const Plain: Story = {
  render: () => (
    <article className="card card-wide" style={ARTBOARD}>
      <CandlestickChart
        data={weeks}
        x="week"
        open="open"
        high="high"
        low="low"
        close="close"
        title="Copper pipe price per foot, weekly"
      />
    </article>
  ),
}

// Edge cases in one chart: a day without prices keeps its place, a day that opens and closes at
// the same price draws a flat body, and the last close sits near the top of the domain.
const gaps = [
  { day: 'Mon', open: 88, high: 92, low: 86, close: 91, volume: 120 },
  { day: 'Tue', open: 91, high: 94, low: 90, close: 91, volume: 80 },
  { day: 'Wed', open: null, high: null, low: null, close: null, volume: null },
  { day: 'Thu', open: 91, high: 91.5, low: 84, close: 85, volume: 210 },
  { day: 'Fri', open: 85, high: 97, low: 85, close: 96.5, volume: 260 },
]

export const Gaps: Story = {
  parameters: { theme: 'light' },
  render: () => (
    <article className="card card-wide" style={ARTBOARD}>
      <header className="card-header">
        <h2 className="card-title">Diesel, cents per litre</h2>
        <span className="card-meta">No quote on Wednesday</span>
      </header>
      <CandlestickChart
        data={gaps}
        x="day"
        open="open"
        high="high"
        low="low"
        close="close"
        volume="volume"
        height={240}
        title="Diesel price in cents per litre, this week"
      />
    </article>
  ),
}
