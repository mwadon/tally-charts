---
'tally-charts': minor
---

New `BulletChart`: one row per measure, each with its own scale, drawn as a thin bar (the result) over grey bands, with a vertical tick for the target. Give `label`, `value` and, usually, `target` and `ranges`. `ranges` is one to three ascending numbers per row: the ends of the bands, worst first (the last one is also the end of the row's scale). Without `ranges` the row has a plain track; without `target` it has no tick and no difference. The scale starts at `min` (default 0) and ends at `max`, or else at the last range, or else at `min` plus 1.1 times the distance from `min` to the largest of value, target and forecast (a scale with none of them, or with none above `min`, is one unit wide); it grows to any of them that lies beyond it, and a value above an explicit `max` is drawn at the edge. Because every row has its own scale, rows of different units (a percent, a currency amount) can share one chart; `rowFormat` sets a format per row and `format` the default.

A row is graded only when it has two or three bands: the figure is named after the band it lies in ("Poor", "Fair", "Good", or your own `rangeLabels`, worst first), and a figure that sits on a band end is in the better band. A row with one band or none has no band name and no key swatch. `good` says which side of the target is good news (`'up'` by default; with `'down'` the band shades reverse, so the darkest one is the last), and `rowGood` overrides it per row. A result equal to its target meets it; a missed target draws the difference and the headline figure in the loss tone, and the bar too unless the row has a forecast (then the bar and its hatch stay in the accent tone). The difference is written signed in the row's format; for a `percent` row it is in points ("+4 pts").

`forecast` adds the expected final result: a hatched extension of the bar when it lies above the value. The forecast becomes the headline figure and the one compared with the target, and the difference reads "−$160K forecast" (for a `currency-compact` row). A forecast at or below the value draws no hatch (it is still the headline). The chart draws a key under the rows (`legend`, default true) with the band names for rows with two or three bands, "Target", and "Forecast" only when a hatch is actually drawn. In `layout="auto"` the label and the figures sit in columns on the sides of the bands (`labelWidth` 160, `rowHeight` 60; without `valueWidth` the value column fits the widest figure and is at least 96 px, and a given `valueWidth` is used as is), and the chart stacks them in two lines above full-width bands when the plot would be narrower than 120 px (`layout="stacked"` and `"columns"` force either). `showValues={false}` hides the figures. Rows that cannot be drawn (a missing or non-numeric value) keep their label, target and bands, draw no bar, are not points, and warn in development. Each drawn row is a `ChartPoint` whose id is the `id` accessor or the data index; there is a tooltip, keyboard navigation along the rows and a hidden data table.

Nine new `ChartMessages` keys set the texts: `forecast` ("forecast {value}"), `deltaForecast` ("{delta} forecast"), `rangePoor`, `rangeFair`, `rangeGood`, `legendTarget`, `legendForecast`, `headerTarget` and `headerForecast`.

Unlike `ComparisonBars`, which sets one value against another on a shared scale, `BulletChart` gives every row its own scale and bands and judges the result against a target.

```tsx
<BulletChart
  title="Operating targets"
  data={targets}
  label="name"
  value="value"
  target="target"
  ranges="ranges"
  forecast="forecast"
  rowFormat="format"
/>
```
