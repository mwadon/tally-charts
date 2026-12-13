import { CandlestickChart } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'candlestick-chart/fixed-domain',
  title: 'Concrete price per cubic yard, monthly, fixed scale',
  rscSafe: true,
} satisfies ExampleMeta

const months = [
  { month: '2026-01-01', open: 141.5, high: 144.2, low: 140.8, close: 143.6 },
  { month: '2026-02-01', open: 143.6, high: 146.0, low: 142.9, close: 145.2 },
  { month: '2026-03-01', open: 145.2, high: 147.8, low: 144.1, close: 144.6 },
  { month: '2026-04-01', open: 144.6, high: 149.5, low: 144.0, close: 148.9 },
  { month: '2026-05-01', open: 148.9, high: 152.4, low: 147.7, close: 151.8 },
  { month: '2026-06-01', open: 151.8, high: 153.0, low: 149.2, close: 150.1 },
  { month: '2026-07-01', open: 150.1, high: 151.4, low: 147.3, close: 148.2 },
  { month: '2026-08-01', open: 148.2, high: 152.9, low: 147.9, close: 152.3 },
  { month: '2026-09-01', open: 152.3, high: 156.8, low: 151.6, close: 156.1 },
  { month: '2026-10-01', open: 156.1, high: 158.4, low: 154.0, close: 154.9 },
  { month: '2026-11-01', open: 154.9, high: 159.7, low: 154.2, close: 158.8 },
  { month: '2026-12-01', open: 158.8, high: 161.5, low: 157.4, close: 160.4 },
]

// `domain` fixes the price scale, so two charts side by side compare. The axis writes whole
// dollars and the tooltip cents; `lastClose={false}` drops the line and the tag in the margin.
export default function FixedDomain() {
  return (
    <CandlestickChart
      data={months}
      x="month"
      open="open"
      high="high"
      low="low"
      close="close"
      dateFormat={{ month: 'short' }}
      domain={[130, 170]}
      lastClose={false}
      format={{ preset: 'currency', digits: 2 }}
      valueAxisFormat="currency"
      padding={0.5}
      height={260}
      title={meta.title}
      description="The monthly price rises from $141.50 in January to $160.40 in December, on a scale fixed at $130 to $170."
    />
  )
}
