import { CandlestickChart, Legend } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'candlestick-chart/with-legend',
  title: 'Plywood sheet price, daily, with a legend',
  rscSafe: true,
} satisfies ExampleMeta

const days = [
  { date: '2026-09-01', open: 38.4, high: 39.1, low: 38.1, close: 38.9, sheets: 1240 },
  { date: '2026-09-02', open: 38.9, high: 39.6, low: 38.7, close: 39.4, sheets: 980 },
  { date: '2026-09-03', open: 39.4, high: 39.7, low: 38.6, close: 38.8, sheets: 1410 },
  { date: '2026-09-04', open: 38.8, high: 39.0, low: 37.9, close: 38.1, sheets: 1620 },
  { date: '2026-09-07', open: 38.1, high: 38.9, low: 37.8, close: 38.7, sheets: 870 },
  { date: '2026-09-08', open: 38.7, high: 39.8, low: 38.5, close: 39.6, sheets: 1150 },
  { date: '2026-09-09', open: 39.6, high: 40.4, low: 39.3, close: 40.1, sheets: 1380 },
  { date: '2026-09-10', open: 40.1, high: 40.3, low: 39.2, close: 39.5, sheets: 1090 },
  { date: '2026-09-11', open: 39.5, high: 40.2, low: 39.3, close: 40.0, sheets: 760 },
  { date: '2026-09-14', open: 40.0, high: 41.1, low: 39.8, close: 40.9, sheets: 1530 },
  { date: '2026-09-15', open: 40.9, high: 41.3, low: 40.2, close: 40.4, sheets: 1270 },
  { date: '2026-09-16', open: 40.4, high: 40.6, low: 39.4, close: 39.7, sheets: 1480 },
  { date: '2026-09-17', open: 39.7, high: 40.8, low: 39.5, close: 40.6, sheets: 1010 },
  { date: '2026-09-18', open: 40.6, high: 41.6, low: 40.4, close: 41.4, sheets: 1340 },
  { date: '2026-09-21', open: 41.4, high: 41.8, low: 40.7, close: 41.0, sheets: 920 },
  { date: '2026-09-22', open: 41.0, high: 42.2, low: 40.9, close: 42.0, sheets: 1710 },
]

// The chart has no legend of its own. `outline: true` draws a hollow swatch, like the up candles,
// so the legend tells up from down by shape as well as by tone.
export default function WithLegend() {
  return (
    <div>
      <Legend
        items={[
          { label: 'Closed up', tone: 'gain', outline: true, count: 10 },
          { label: 'Closed down', tone: 'loss', count: 6 },
        ]}
      />
      <CandlestickChart
        data={days}
        x="date"
        open="open"
        high="high"
        low="low"
        close="close"
        volume="sheets"
        dateFormat={{ month: 'short', day: 'numeric' }}
        format={{ preset: 'currency', digits: 2 }}
        valueAxisFormat="currency"
        height={260}
        title={meta.title}
        description="The price of a plywood sheet rises from $38.40 to $42.00 over 16 trading days; 10 days close up and 6 down."
      />
    </div>
  )
}
