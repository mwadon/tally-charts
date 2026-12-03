import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CSSProperties } from 'react'
import { BulletChart, type FormatSpec } from 'tally-charts'

// The artboard "BulletChart": four fictional operating targets, each on its own scale. Gross
// margin and crew utilization meet their targets, on-time completion misses (a loss bar), and
// revenue is forecast to miss (an accent bar with a hatched forecast).
const PERCENT: FormatSpec = { preset: 'percent', digits: 0 }

const targets: {
  name: string
  value: number
  target: number
  ranges: number[]
  forecast?: number
  format: FormatSpec
}[] = [
  { name: 'Gross margin', value: 36, target: 32, ranges: [20, 32, 50], format: PERCENT },
  { name: 'On-time completion', value: 84, target: 90, ranges: [70, 90, 100], format: PERCENT },
  { name: 'Crew utilization', value: 78, target: 75, ranges: [60, 80, 100], format: PERCENT },
  {
    name: 'Revenue, full year',
    value: 1520000,
    target: 2000000,
    ranges: [1200000, 1800000, 2400000],
    forecast: 1840000,
    format: 'currency-compact',
  },
]

// The chart 664 px wide (card padding 28 on each side): labels, bands and values side by side.
const ARTBOARD: CSSProperties = { maxWidth: 720 }

function OperatingTargets({ style = ARTBOARD }: { style?: CSSProperties }) {
  return (
    <article className="card card-wide" style={style}>
      <header className="card-header">
        <h2 className="card-title">Operating targets</h2>
        <span className="card-meta">2 of 4 targets met</span>
      </header>
      <BulletChart
        data={targets}
        label="name"
        value="value"
        target="target"
        ranges="ranges"
        forecast="forecast"
        rowFormat="format"
        title="Operating targets, Q3"
        description="Gross margin and crew utilization meet their targets; on-time completion misses by 6 points and revenue is forecast $160K short."
      />
    </article>
  )
}

const meta = {
  title: 'Charts/BulletChart',
  component: OperatingTargets,
} satisfies Meta<typeof OperatingTargets>

export default meta
type Story = StoryObj<typeof meta>

export const Light: Story = { parameters: { theme: 'light' } }
export const Dark: Story = { parameters: { theme: 'dark' } }

// The targets with the chart 360 px wide (card padding 28 on each side): the plot would get
// 104 px between the columns, so the rows stack, the texts above the bands.
export const Narrow: Story = {
  parameters: { theme: 'light' },
  args: { style: { maxWidth: 416 } },
}

// Defaults only: no theme of its own, a label, a value and a target, one format. Without ranges
// each row is a plain track, so there is no key.
const crews = [
  { crew: 'North crew', billed: 34, goal: 32 },
  { crew: 'South crew', billed: 29, goal: 32 },
  { crew: 'East crew', billed: 31.5, goal: 30 },
  { crew: 'West crew', billed: 26, goal: 30 },
  { crew: 'Service van', billed: 38, goal: 36 },
]

export const Plain: Story = {
  render: () => (
    <article className="card card-wide" style={ARTBOARD}>
      <BulletChart
        data={crews}
        label="crew"
        value="billed"
        target="goal"
        format="hours"
        title="Billed hours per crew member, last week"
      />
    </article>
  ),
}

// Lower is better: the darkest band is on the right. Overtime is over its target (a loss bar);
// the other three are under theirs.
const costs: {
  line: string
  actual: number
  cap: number
  ranges: number[]
  format: FormatSpec
}[] = [
  { line: 'Labor hours', actual: 412, cap: 440, ranges: [380, 440, 520], format: 'hours' },
  { line: 'Overtime hours', actual: 64, cap: 48, ranges: [40, 60, 90], format: 'hours' },
  {
    line: 'Material cost',
    actual: 182000,
    cap: 190000,
    ranges: [170000, 200000, 240000],
    format: 'currency-compact',
  },
  {
    line: 'Callback cost',
    actual: 8400,
    cap: 9000,
    ranges: [6000, 10000, 15000],
    format: 'currency',
  },
]

export const Costs: Story = {
  parameters: { theme: 'light' },
  render: () => (
    <article className="card card-wide" style={ARTBOARD}>
      <header className="card-header">
        <h2 className="card-title">Cost caps</h2>
        <span className="card-meta">September</span>
      </header>
      <BulletChart
        data={costs}
        label="line"
        value="actual"
        target="cap"
        ranges="ranges"
        rowFormat="format"
        good="down"
        title="Costs against their caps, September"
        description="Overtime ran 16 hours over its cap; labor, materials and callbacks stayed under theirs."
      />
    </article>
  ),
}

// Three rows with forecasts. Signed contracts and revenue are forecast above their value (a
// hatched extension); repeat customers are forecast to slip below the value, so that row draws
// no hatch and its forecast is in the texts only.
const outlook: {
  name: string
  value: number
  target: number
  ranges: number[]
  forecast: number
  format: FormatSpec
}[] = [
  {
    name: 'Signed contracts',
    value: 42,
    target: 55,
    ranges: [30, 50, 70],
    forecast: 58,
    format: 'number',
  },
  {
    name: 'Repeat customers',
    value: 31,
    target: 35,
    ranges: [20, 30, 45],
    forecast: 28,
    format: PERCENT,
  },
  {
    name: 'Revenue, full year',
    value: 1520000,
    target: 2000000,
    ranges: [1200000, 1800000, 2400000],
    forecast: 1840000,
    format: 'currency-compact',
  },
]

export const Forecast: Story = {
  parameters: { theme: 'light' },
  render: () => (
    <article className="card card-wide" style={ARTBOARD}>
      <header className="card-header">
        <h2 className="card-title">Year-end outlook</h2>
        <span className="card-meta">Forecast as of Sep 30</span>
      </header>
      <BulletChart
        data={outlook}
        label="name"
        value="value"
        target="target"
        ranges="ranges"
        forecast="forecast"
        rowFormat="format"
        title="Year-end outlook"
        description="Signed contracts are forecast to beat their target; repeat customers and revenue are forecast to miss."
      />
    </article>
  ),
}
