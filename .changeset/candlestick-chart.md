---
'tally-charts': minor
---

New `CandlestickChart`: one candle per row for a price that has an open, a high, a low and a close in each period. Give `x` (the period) and the four price accessors. The wick runs from the low to the high and the body from the open to the close; a close at or above the open is an up candle, hollow and in the gain tone, and a close below it a down candle, filled in the loss tone, so the direction never rests on colour alone. Candles sit at even steps in data order (a band per row), which leaves no gap for days without trading; `padding` (default 0.4) sets the space between them and a body is at most 24 px wide.

`volume` adds a strip of bars under the prices, one per candle in its tone, scaled to the largest volume; the strip takes a fifth of the plot (24 to 56 px) and the price axis, the grid and any children you add keep the pane above it. `lastClose` (default true) rules a dotted line at the last close and writes its value on a tag in the right margin, in the price axis format. The price domain covers every low and high with nice ends and does not include zero; `domain` overrides it.

`x` values are written as they are, or, with `dateFormat`, read as dates (`Date`, epoch ms or ISO strings) and written in that format, in UTC, on the axis, in the tooltip, in announcements and in the data table: `'day'`, `'month'`, `'auto'` or any `Intl.DateTimeFormatOptions`. `label` names the periods yourself. `format` (default `'number'`) writes prices, `volumeFormat` volumes and `valueAxisFormat` the price axis.

A row whose open, high, low or close is missing or not a number keeps its place on the axis, draws no candle, is not a point and warns in development; a high below the body or a low above it is moved to the body's edge, with a warning. Each drawn candle is a `ChartPoint` whose id is the `id` accessor or the data index; the tooltip shows the period, the four prices (the close in the candle's tone) and the volume, the arrow keys move along the candles, and the hidden data table has a column per price.

Eight new `ChartMessages` keys set the texts: `open`, `high`, `low`, `close`, `volume`, `candle` ("{label}, open {open}, high {high}, low {low}, close {close}"), `candleVolume` ("volume {value}") and `volumeAxis` ("Vol").

`Legend` items take `outline: true`: a swatch that is the surface inside a line in its tone, which matches the hollow up candles.

```tsx
<CandlestickChart
  title="Lumber price, daily"
  data={days}
  x="date"
  open="open"
  high="high"
  low="low"
  close="close"
  volume="volume"
  dateFormat={{ month: 'short', day: 'numeric' }}
  format="currency"
/>

<Legend
  items={[
    { label: 'Closed up', tone: 'gain', outline: true },
    { label: 'Closed down', tone: 'loss' },
  ]}
/>
```
