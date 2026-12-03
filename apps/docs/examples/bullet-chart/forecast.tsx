import { BulletChart, type FormatSpec } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'bullet-chart/forecast',
  title: 'Year-end outlook',
  rscSafe: true,
} satisfies ExampleMeta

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

// A forecast above the value draws a hatched extension of the bar; repeat customers are forecast
// to slip below the value, so that row draws no hatch and its forecast is in the texts only.
export default function Forecast() {
  return (
    <BulletChart
      data={outlook}
      label="name"
      value="value"
      target="target"
      ranges="ranges"
      forecast="forecast"
      rowFormat="format"
      title={meta.title}
      description="Signed contracts are forecast to beat their target; repeat customers and revenue are forecast to miss."
    />
  )
}
