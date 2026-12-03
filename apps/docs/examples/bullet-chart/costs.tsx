import { BulletChart, type FormatSpec } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'bullet-chart/costs',
  title: 'Costs against their caps, September',
  rscSafe: true,
} satisfies ExampleMeta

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

// Lower is better: with `good="down"` a result at or under its cap meets it, and the band
// shades reverse, so the darkest (worst) band is the last of each row.
export default function Costs() {
  return (
    <BulletChart
      data={costs}
      label="line"
      value="actual"
      target="cap"
      ranges="ranges"
      rowFormat="format"
      good="down"
      title={meta.title}
      description="Overtime ran 16 hours over its cap; labor, materials and callbacks stayed under theirs."
    />
  )
}
