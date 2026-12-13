import { CandlestickChart } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'candlestick-chart/weekly',
  title: 'Copper pipe price per foot, weekly',
  rscSafe: true,
} satisfies ExampleMeta

const weeks = [
  { week: 'W36', open: 41.2, high: 43.1, low: 40.6, close: 42.6 },
  { week: 'W37', open: 42.6, high: 44.0, low: 41.9, close: 43.4 },
  { week: 'W38', open: 43.4, high: 43.8, low: 40.9, close: 41.5 },
  { week: 'W39', open: 41.5, high: 42.2, low: 39.8, close: 40.3 },
  { week: 'W40', open: 40.3, high: 42.9, low: 40.1, close: 42.5 },
  { week: 'W41', open: 42.5, high: 45.2, low: 42.3, close: 44.8 },
  { week: 'W42', open: 44.8, high: 45.0, low: 43.2, close: 43.6 },
  { week: 'W43', open: 43.6, high: 46.4, low: 43.5, close: 46.1 },
  { week: 'W44', open: 46.1, high: 47.0, low: 45.2, close: 45.6 },
  { week: 'W45', open: 45.6, high: 46.3, low: 44.1, close: 44.5 },
  { week: 'W46', open: 44.5, high: 46.9, low: 44.3, close: 46.6 },
  { week: 'W47', open: 46.6, high: 48.2, low: 46.0, close: 47.8 },
]

// Without `dateFormat` the periods are categories, written as they are. No `volume`, so the
// prices take the whole plot.
export default function Weekly() {
  return (
    <CandlestickChart
      data={weeks}
      x="week"
      open="open"
      high="high"
      low="low"
      close="close"
      height={260}
      title={meta.title}
      description="The weekly price moves between 39.8 and 48.2 and ends week 47 at 47.8."
    />
  )
}
