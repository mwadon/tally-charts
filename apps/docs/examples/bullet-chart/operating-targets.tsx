import { BulletChart, type FormatSpec } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'bullet-chart/operating-targets',
  title: 'Operating targets, Q3',
  rscSafe: true,
} satisfies ExampleMeta

// Each row has its own scale, bands and format: three percentages and a currency amount share
// one chart. Formats are data, so the props stay serializable and the page is a server component.
const targets: {
  name: string
  value: number
  target: number
  ranges: number[]
  forecast?: number
  format: FormatSpec
}[] = [
  {
    name: 'Gross margin',
    value: 36,
    target: 32,
    ranges: [20, 32, 50],
    format: { preset: 'percent', digits: 0 },
  },
  {
    name: 'On-time completion',
    value: 84,
    target: 90,
    ranges: [70, 90, 100],
    format: { preset: 'percent', digits: 0 },
  },
  {
    name: 'Crew utilization',
    value: 78,
    target: 75,
    ranges: [60, 80, 100],
    format: { preset: 'percent', digits: 0 },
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

export default function OperatingTargets() {
  return (
    <BulletChart
      data={targets}
      label="name"
      value="value"
      target="target"
      ranges="ranges"
      forecast="forecast"
      rowFormat="format"
      title={meta.title}
      description="Gross margin and crew utilization meet their targets; on-time completion misses by 6 points and revenue is forecast $160K short."
    />
  )
}
