import { CandlestickChart } from 'tally-charts'
import type { ExampleMeta } from '../types'

export const meta = {
  id: 'candlestick-chart/lumber-daily',
  title: 'Lumber price per thousand board feet, daily',
  rscSafe: true,
} satisfies ExampleMeta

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

// One row per trading day. The dates are ISO strings read through `dateFormat`, and weekends
// leave no gap, because candles sit at even steps in data order.
export default function LumberDaily() {
  return (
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
      height={260}
      title={meta.title}
      description="The price rises from $512 to $576 over 24 trading days; 15 days close up and 9 down."
    />
  )
}
