# tally-charts

## 1.10.0

### Minor Changes

- c1da527: New `CandlestickChart`: one candle per row for a price that has an open, a high, a low and a close in each period. Give `x` (the period) and the four price accessors. The wick runs from the low to the high and the body from the open to the close; a close at or above the open is an up candle, hollow and in the gain tone, and a close below it a down candle, filled in the loss tone, so the direction never rests on colour alone. Candles sit at even steps in data order (a band per row), which leaves no gap for days without trading; `padding` (default 0.4) sets the space between them and a body is at most 24 px wide.
  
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

## 1.9.0

### Minor Changes

- 4e17b38: New `BulletChart`: one row per measure, each with its own scale, drawn as a thin bar (the result) over grey bands, with a vertical tick for the target. Give `label`, `value` and, usually, `target` and `ranges`. `ranges` is one to three ascending numbers per row: the ends of the bands, worst first (the last one is also the end of the row's scale). Without `ranges` the row has a plain track; without `target` it has no tick and no difference. The scale starts at `min` (default 0) and ends at `max`, or else at the last range, or else at `min` plus 1.1 times the distance from `min` to the largest of value, target and forecast (a scale with none of them, or with none above `min`, is one unit wide); it grows to any of them that lies beyond it, and a value above an explicit `max` is drawn at the edge. Because every row has its own scale, rows of different units (a percent, a currency amount) can share one chart; `rowFormat` sets a format per row and `format` the default.
  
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

## 1.8.1

### Patch Changes

- 0182368: `Treemap` fixes:
  
  - Tiles too small for text no longer render larger than their share: they used to keep a 16 × 12 px minimum from their padding (more in forced colors), so tiles of a long-tailed data set overlapped and stuck out of the chart.
  - The tooltip can be reached with the pointer when it is drawn above or below its tile (it used to jump to a neighbouring tile on the way). Drawn inside a tile as tall as the chart, it lets clicks through to the tile, so `onSelect` fires there too.
  - A server-rendered `Treemap` no longer makes a narrow page scroll sideways before it has measured its container.
  - A tile focused by a mouse click no longer keeps its tooltip open after the pointer leaves the chart, and a tooltip dismissed with Escape is not reopened by the pointer leaving.
  - Reordering `data` keeps keyboard focus on the same tile.
  - The development warnings about `breaks` of `Treemap` and `Heatmap` are stripped from production bundles.

## 1.8.0

### Minor Changes

- 9be2a1d: New `Treemap`: the parts of a whole as tiles whose area is the value.
  
  Data: give flat rows with `name` and `value`. `group` draws the rows of one group together under a header with the group's name and total (a group box lower than 48 px has no header; without `group` the tiles fill the whole box). Groups are ordered by total and tiles within a group by value, largest first, with ties in data order; the DOM and reading order follow it. Rows with a value of 0 are not drawn; rows with a missing, non-numeric or negative value are skipped with a development warning. With nothing to draw the chart shows `empty` (default "No data").
  
  Shades: `shade` with `breaks` (as in `Heatmap`: 1 to 4 ascending edges, so 2 to 5 bins) shades each tile by a second measure on the sequential scale. A legend above the tiles names the bins (`legend`, default true). `binLabels` replaces the default bin labels only when it has exactly one label per bin; otherwise the default labels are used, with a development warning. `shadeFormat` formats the edges and `shadeLabel` names the measure. A row without a shade number is drawn at level 0, and without `shade` every tile has the middle level. `tone` sets the base tone, otherwise a `--ch-seq-base` on an ancestor, else the accent.
  
  Size and text: `height` is the height of the tile box (default 480) and `initialWidth` the width assumed before the chart is measured (default 640). A tile shows its name when it is at least 64 px wide and 28 px high, and a second line "value · share" when it is at least 96 by 48 px; smaller tiles are drawn without text.
  
  Interaction: on hover or focus a tile shows the library's tooltip pill with its name, value, share of the total ("22.4% of total") and shade (`tooltip`, default true; `false` turns it off, a function replaces its content). `activeId` and `onActiveChange` control the active tile, and `onSelect` is called on click, Enter and Space. Arrow keys move to the nearest tile in that direction, Home and End to the first and last, and Escape clears the active tile.
  
  Accessibility: the tiles are a `listbox` of `option`s with one roving tab stop, each named by its name, value, share, shade and bin. There is no hidden data table.
  
  Two new `ChartMessages` keys set the texts: `treemapName` ("Treemap", the name when there is no `title`) and `headerShade` ("Shade", the shade's name when `shade` is a function).
  
  ```tsx
  <Treemap
    title="Revenue by service line"
    data={serviceLines}
    name="line"
    value="revenue"
    group="group"
    shade="margin"
    breaks={[10, 20, 30, 40]}
    shadeFormat={{ preset: 'percent', digits: 0 }}
  />
  ```

## 1.7.0

### Minor Changes

- ea81528: New `GanttChart`: a schedule against its plan, one row per task or milestone in data order, drawn on a time axis. Give `x` (name), `start` and `end`; a row without an `end`, or with an `end` equal to its `start`, is a milestone, drawn as a diamond (filled when reached, empty when not). `end` is an exact instant, not a day: a bar runs from `start` to `end`, and a date-only string is UTC midnight, so a task that should cover the whole of March 6 needs an `end` of March 7. `group` draws the rows of one group together under a heading (groups in the order of their first row, rows without a group first and without a heading). `now` decides what is done, and draws a today line with its date when it is inside the time axis: a task that ends at or before `now` is solid, one that starts at or after it is hatched, and a running one is solid up to `now` and hatched after it; the chart never reads the clock. `progress` (0 to 1 per row) overrides `now` for that row. `baselineStart` and `baselineEnd` draw a thin baseline under the bar (a small hollow diamond under a milestone, which reads only `baselineStart`); the part of a task's bar that runs past the baseline's length is drawn in the loss tone, and a milestone later than its baseline shows "+3d" in the same tone. A task that only started late has no overrun. Each row gets a value label where it fits (`valueLabels`, default true): the duration in whole days ("5d", "<1d"), the done share of a running task ("50%"), "+2d" for an overrun, and a milestone's date with its slip of at least one day ("+3d" late, "−2d" early). The chart draws a key above the plot (`legend`, default true) with the kinds the data has (done, planned, overrun, baseline, milestone), shown when at least two kinds occur. Names sit left of the bars when the chart is at least 480 px wide and above them in a narrower one (`labelPosition`: `'auto'`, `'left'` or `'top'`); long names are cut with an ellipsis and keep the full text in a `<title>` on the row, shown on hover. `domain` sets the time axis (otherwise it covers all the dates, baselines included, rounded out to whole calendar steps of an interval for at least five ticks, the count the ticks are drawn with, so a schedule of a few weeks keeps several week ticks in a narrow chart); `zone` is `'utc'` or `'local'` (default `'utc'`); `tone` sets the bar tone (default `'accent'`). The height follows the content, so there is no `height` prop. Rows that cannot be drawn are skipped with a development warning: a missing or invalid `start`, an invalid `end`, or an `end` before the `start`; skipped rows are not points, but keep their name, with empty cells, in the data table. A task's baseline that is invalid, half missing or reversed, or a milestone's invalid `baselineStart`, is ignored for that row (a milestone reads only `baselineStart`, so a `baselineEnd` on it is ignored without a warning), a `progress` outside 0 to 1 is clamped (and one that is not a number is ignored), and an invalid `now` or `domain` is ignored, each with a development warning. Each drawn row is a `ChartPoint` whose id is the `id` accessor or the data index; there is a tooltip, keyboard navigation along the rows and a hidden data table. 22 new `ChartMessages` keys set the texts: `today` ("Today · {date}"), `legendDone`, `legendPlanned`, `legendOverrun`, `legendBaseline`, `legendMilestone`, `statusDone`, `statusInProgress`, `statusPlanned`, `milestone`, `statusReached`, `statusUpcoming`, `percentDone`, `overBaseline`, `late`, `early`, `baselineRange`, `headerStart`, `headerEnd`, `headerBaselineStart`, `headerBaselineEnd` and `headerProgress`. Day counts are written by the locale (`Intl` unit formatting), so they need no plural forms.
  
  ```tsx
  <GanttChart
    title="Kitchen remodel"
    data={tasks}
    x="name"
    start="start"
    end="end"
    group="phase"
    baselineStart="plannedStart"
    baselineEnd="plannedEnd"
    now="2026-03-27"
  />
  ```

## 1.6.0

### Minor Changes

- fe209dd: New `DonutChart`: one row per part, drawn as a ring whose slices are proportional to the part values, starting at 12 o'clock and running clockwise, with a 2 px gap between slices. Give `x` (part name) and `y` (part value). At most five slices are drawn (`maxSlices`, default 5, from 2 to 5; other values are clamped with a development warning): when there are more parts, the smallest are summed into one neutral "Other" slice, which cannot be selected. Parts are ordered largest first (`sort="value"`, the default; `sort="none"` keeps the data order). Slices are the steps of one tone (`tone`, default `'accent'`): the first is the strongest step and the following slices fade toward the surface colour; the fifth slice and "Other" are neutral. The total sits in the centre of the ring (`showTotal`, default true), with an optional `centerLabel` under it; the total shrinks to a smaller size when it does not fit the hole and is left out when it still does not fit. The list of parts shows the swatch, the name, the value and the share of each part (`legendValue`: `'both'`, `'value'` or `'percent'`); it is on the right of the ring when the chart is wide enough and under it otherwise (`legendPosition`: `'auto'`, `'right'` or `'bottom'`), and `legend={false}` hides it. `diameter` (default 232) sets the outer size of the ring, which shrinks in a narrower chart. Shares are whole percents that add up to 100, and a part under 1 % reads "<1%". A row is skipped, with a development warning, when its value is missing, not a number or negative; skipped rows are not slices or points, but they keep a row in the data table. A row with a value of 0 has no slice and shows "0%" in the table. Each slice is a `ChartPoint` whose id is the `id` accessor or the data index (the grouped "Other" slice has the id `'other'`); there is a tooltip, keyboard navigation along the ring and a hidden data table. Four new `ChartMessages` keys, `other`, `ofTotal`, `headerPart` and `headerShare`, set the "Other" name, the tooltip text and the default table headers. Stylable parts: `donut`, `donut-ring`, `donut-slice`, `donut-total`, `donut-center-label`, `donut-list`, `donut-row`, `donut-swatch`, `donut-name`, `donut-value`, `donut-percent`, `donut-rule`, `donut-hit`.
  
  ```tsx
  <DonutChart
    title="Revenue by service line"
    data={lines}
    x="line"
    y="revenue"
    format="currency-compact"
    centerLabel="total revenue"
  />
  ```

## 1.5.0

### Minor Changes

- 0eb1a54: New `FunnelChart`: one row per step, in funnel order, drawn as a single ribbon that narrows from
  step to step. The thickness of the ribbon at a step line is proportional to the step value (the
  largest step fills the available thickness, and a positive step is never thinner than 2 px). After
  each step line the ribbon stays flat for a fifth of its column and only then eases to the next
  thickness, so the flat run is where the measured value is and the curve is only a transition. Give
  `x` (step name) and `y` (step value) for one stream, or `series` (`{ id, label, value, tone? }`)
  to split each step into layers stacked across the ribbon; a step's value is then the sum of its
  series values. `tone` colours a single stream. Each step after the first shows its continue rate,
  the share of the previous step, and the lowest continue rate is shown in the loss colour and bold
  (`highlight="weakest"`, the default, with at least three steps; `highlight="none"` turns it off); the
  ribbon does not change colour.
  `orientation` is `'auto'` by default: steps run left to right, and the chart turns vertical (steps
  top to bottom, with a label column `labelWidth` px wide, default 128) when a step gets less than
  96 px of length or a header value or rate would not fit its column. Step names that do not fit are
  cut, with the full text kept in a `<title>`. `'horizontal'` and `'vertical'` never switch. The four
  new `ChartMessages` keys `headerStep`, `headerContinued`, `ofPreviousStep` and `ofFirstStep` set
  the default table headers and the tooltip texts. A row is skipped, with a development warning,
  when its value (or any series value) is missing, not a number or negative; skipped rows are not
  points, but they keep a row in the data table. Each drawn step is a `ChartPoint` whose id is the
  `id` accessor or the data index; there is a tooltip with the rate and the share of the first
  step, keyboard navigation along the funnel and a hidden data table. The active step is shown by
  its guide alone and nothing dims, so `FunnelChart` has no `dimInactive` prop. A vertical
  `margin.left` adds room left of the label column. Stylable parts: `funnel`, `funnel-area`,
  `area-edge`, `funnel-guides`, `funnel-guide`, `funnel-guide-inner`, `funnel-step`, `funnel-value`,
  `funnel-name`, `funnel-rate`.
  
  ```tsx
  <FunnelChart
    title="From lead to paid job"
    data={steps}
    x="step"
    y="count"
  />
  ```

## 1.4.0

### Minor Changes

- a58b936: New `ScatterChart`: one point per row on two value axes, `x` and `y`. With `size` each point is a
  bubble whose area follows the value: the row with the largest `size` in the data gets `maxRadius`
  (default 18 px), also when an explicit domain leaves it out, so sizes do not change when a domain
  narrows, and none is drawn smaller than 3 px; without `size` every point is a dot of `radius` (default 5). Larger
  bubbles are drawn first so small ones stay visible on top. `tone` is per item (a tone, or a
  function of the row; default `accent`). `target` draws a horizontal line on y (a number, or
  `{ value, label }`); its label sits outside the plot and the right margin grows to fit it. `xLabel`
  and `yLabel` name the measures in the tooltip, the announcement and the data table, and are also
  drawn under the x axis and above the y axis (the plot margin grows to make room); `sizeLabel` names
  the size and is never drawn. The three new `ChartMessages` keys `headerX`, `headerY` and
  `headerSize` set the default column headers when a measure has no label. A row is skipped, with a
  development warning, when x or y is not a number, or when `size` is set and is missing, not a
  number or negative. A row outside an explicit `xDomain` or `yDomain` is not drawn (no warning).
  Skipped rows are not points, but every row has a place in the data table, with the table's usual
  placeholder for a missing value. Each drawn point is a
  `ChartPoint` whose id is the `id` accessor or the data index; there is a tooltip, a keyboard order
  left to right on screen, then bottom to top, and a hidden data table. Stylable parts: `bubbles`, `bubble`, `bubble-ring`,
  `axis-title`, `target-label`.
  
  ```tsx
  <ScatterChart
    title="Margin by job size"
    data={jobs}
    x="estimate"
    y="margin"
    size="hours"
    label="name"
    xLabel="Estimate"
    yLabel="Margin"
    xFormat="currency-compact"
    yFormat={(v) => `${v}%`}
    tone={(j) => (j.margin < 32 ? 'loss' : 'accent')}
    target={{ value: 32, label: 'target 32%' }}
  />
  ```

## 1.3.0

### Minor Changes

- fcc1c8a: New `StackedAreaChart`: layers stacked over an ordered x, the first series on the baseline. Each
  layer is an `AreaSeries` (`id`, `label`, `value`, optional `tone`; default tones by position are
  accent, accent-soft, warn, neutral, gain, repeating). The x is a category (point scale) or a date
  on a time axis, as in `LineChart`. `forecastFrom` is a category or, on a time axis, any date: a
  dashed rule with `forecastLabel` above it is drawn at the x before it, and the layers are hatched
  from there to the end (with `forecastFrom="W10"` the rule is at W9); when no x comes before it,
  nothing is hatched. End labels (series name and last value) sit at the right edge and the right
  margin grows to fit them; none is drawn when the last row is incomplete, for a layer that is zero
  there, when no area reaches the last x (it is outside the x domain, or a lone x after an
  incomplete row), or at all when two neighbouring labels would be closer than 36 px, so compose a `Legend`
  instead (`endLabels={false}` turns them off). A negative value counts as zero in the geometry and
  the total (with a development warning), and a row with a missing value breaks every layer at that
  x. With `interactive` (the default), each x with at least one value is a `ChartPoint` whose id is
  the row key; the tooltip lists the series top layer first and adds the total for complete rows.
  There is also a data table. Stylable parts: `area-layers`, `area-layer`, `area-edge`,
  `area-separator`, `forecast-rule`, `forecast-label`, `end-label`, `end-value`, `cursor`,
  `cursor-dot`.
  
  ```tsx
  <StackedAreaChart
    title="Crew hours per week"
    data={weeks}
    x={(w) => w.week}
    series={[
      { id: 'install', label: 'Install', value: (w) => w.install },
      { id: 'service', label: 'Service', value: (w) => w.service },
    ]}
    forecastFrom="W10"
    forecastLabel="today"
  />
  ```

## 1.2.0

### Minor Changes

- e20ffae: New `StackedBarChart`: one stack of segments per category, vertical or horizontal. Each segment is a
  `BarSeries` (the same shape `GroupedBarChart` takes) stacked in series order, positive values up
  from zero and negative values down. Every segment is a `ChartPoint` with a `seriesId`, its id is
  `${rowId}:${series.id}`. Each stack has a total label, and the tooltip shows the stack total. The `target`
  prop accepts `{ value, label, over }`: `over` paints only the positive part of a stack beyond the
  target in that tone (the total label takes it too) and needs a target above zero. Unlike
  `GroupedBarChart`, the target label is drawn outside the plot: in the right margin when vertical,
  in the top margin when horizontal.
  
  ```tsx
  <StackedBarChart
    title="Monthly cost against budget"
    data={months}
    x={(m) => m.month}
    series={[
      { id: 'labor', label: 'Labor', value: (m) => m.labor },
      { id: 'materials', label: 'Materials', value: (m) => m.materials },
    ]}
    target={{ value: 60, over: 'loss' }}
  />
  ```

## 1.1.0

### Minor Changes

- 0f1460e: New `GroupedBarChart`: bars of several series side by side in one group per category, vertical or
  horizontal. Each series is a `BarSeries` with an `id`, a `label`, a `value` accessor and an optional
  `tone` and `fill`. Every bar is a `ChartPoint` with the new optional `seriesId`, so handlers and
  tooltips can tell which series a bar belongs to. A bar's id is `${rowId}:${series.id}`.
  
  ```tsx
  <GroupedBarChart
    title="Revenue by quarter"
    data={quarters}
    x={(q) => q.name}
    series={[
      { id: 'plan', label: 'Plan', value: (q) => q.plan },
      { id: 'actual', label: 'Actual', value: (q) => q.actual },
    ]}
  />
  ```

## 1.0.0

### Major Changes

- 4cfaddb: New default colors. Actual values are navy, loss is coral and gain is blue, in both themes. The
  roles of the tokens are the same; `--ch-warn`, `--ch-neutral`, the ink and the surfaces are
  unchanged. Loss and gain no longer depend on telling red from green.
  
  | Token | Light, was | Light, now | Dark, was | Dark, now |
  |---|---|---|---|---|
  | `--ch-accent` | `#2f6bf0` | `#24356b` | `#4d86ff` | `#7f9be6` |
  | `--ch-accent-soft` | `#9dbcf6` | `#a9b6de` | `#5a7cc4` | `#6f80b4` |
  | `--ch-loss` | `#e5368d` | `#e8505b` | `#ff4fa0` | `#ff6b74` |
  | `--ch-gain` | `#22a363` | `#3a93b8` | `#3ccf86` | `#5cc0e6` |
  
  The `vivid` palette's `--ch-gain` is `#4fa3c7` (was `#23a866`). The shares of the sequential
  levels are tuned to the new colors. No props change.
  
  Migration: nothing to do for the new look. To keep the old colors, set the tokens after the theme
  import.
  
  Before (0.9 colors, no CSS of your own):
  
  ```css
  @import 'tally-charts/theme.css';
  ```
  
  After (the same colors in 1.0):
  
  ```css
  @import 'tally-charts/theme.css';
  
  :root,
  [data-ch-theme="light"] {
    --ch-accent: #2f6bf0;
    --ch-accent-soft: #9dbcf6;
    --ch-loss: #e5368d;
    --ch-gain: #22a363;
  }
  
  @media (prefers-color-scheme: dark) {
    :root:not([data-ch-theme="light"]) {
      --ch-accent: #4d86ff;
      --ch-accent-soft: #5a7cc4;
      --ch-loss: #ff4fa0;
      --ch-gain: #3ccf86;
    }
  }
  
  [data-ch-theme="dark"] {
    --ch-accent: #4d86ff;
    --ch-accent-soft: #5a7cc4;
    --ch-loss: #ff4fa0;
    --ch-gain: #3ccf86;
  }
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0#default-colors
- 0110f67: `Area` and `LineChart` no longer join the line, band or area across a date that isn't a date or
  across a missing value. They break there, as `Line` and `Band` already did: a series with a bad
  date in the middle draws two segments instead of one. `Area` also breaks at a missing `y`, and
  `between` skips a pair that touches a gap. `Line`, `Band` and `Area` now warn once per series on a
  time axis, not once per chart. `LineChart` skips the row as before (it stays out of the tooltip,
  the keyboard and the data table) and breaks every line and the band after the row before it in
  data order. With unsorted data that is the row before it in the data, not in date order, so the
  break can fall between two other dates: sort the rows first, or drop the invalid ones.
  
  Also: the highlighted axis label (for example the last column of a `BridgeChart`) now stays when
  the axis thins its labels on a narrow chart.
  
  Migration: filter the rows before you pass them to keep the old joined line.
  
  Before (the line joined across the row with the invalid date):
  
  ```tsx
  <LineChart data={rows} x={{ type: 'time', field: 'date' }} series={series} />
  ```
  
  After (drop the rows with an invalid date first):
  
  ```tsx
  <LineChart
    data={rows.filter((r) => !Number.isNaN(new Date(r.date).getTime()))}
    x={{ type: 'time', field: 'date' }}
    series={series}
  />
  ```
  
  The same filter keeps an `Area` joined: `<Area data={rows.filter(isValid)} />`. For a missing
  value, filter out the rows whose value is `null` or `NaN`.
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 91cc9c0: RankedBars: the default `fill` changes from `'hatch'` to `'solid'`. In the library, solid is an
  actual value and hatch is a plan or reference, so a bare `<RankedBars>` now draws solid bars.
  
  Migration: RankedBars: pass `fill="hatch"` to keep the old look.
  
  Before (hatched bars):
  
  ```tsx
  <RankedBars data={causes} label="name" value="amount" />
  ```
  
  After (add `fill="hatch"` for the same look):
  
  ```tsx
  <RankedBars data={causes} label="name" value="amount" fill="hatch" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- a39520a: `Chart` and the 11 high-level charts (`BarChart`, `ComparisonBars`, `RankedBars`, `WaterfallChart`,
  `BridgeChart`, `DotHistogram`, `StripPlot`, `WaffleColumns`, `LineChart`, `Heatmap`,
  `RunwayChart`) now require an accessible name in their types: a `title`, or an `aria-labelledby`
  that points at an element naming the chart. A chart without either is a type error. The
  development warning stays for calls from JavaScript. With both props, `aria-labelledby` names the
  chart and `title` stays the default caption of the data table.
  
  New exported type `ChartName`: `{ title: string; 'aria-labelledby'?: string } | { title?:
  undefined; 'aria-labelledby': string }`. `ChartPassThroughProps` no longer has `title`; the name
  comes from `ChartName`. `ChartProps` and every `*Props` of the 11 charts are now type aliases
  (an intersection with `ChartName`), not interfaces, so `interface … extends BarChartProps<D>` no
  longer compiles. Use `&`. Do not wrap them in `Pick` or `Omit`: they collapse the union and lose
  the requirement; add the name back with `& ChartName`.
  
  Migration: give every chart a `title` or an `aria-labelledby`, and replace `interface … extends`
  of a props type with `type … = … & {…}`.
  
  Before (no name; the chart was announced as an unnamed figure):
  
  ```tsx
  <BarChart data={weeks} x="week" y="margin" />
  ```
  
  After (a `title`):
  
  ```tsx
  <BarChart data={weeks} x="week" y="margin" title="Margin by week" />
  ```
  
  After (a heading that already names the chart):
  
  ```tsx
  <h2 id="m">Margin by week</h2>
  <BarChart data={weeks} x="week" y="margin" aria-labelledby="m" />
  ```
  
  Before (extending a props type):
  
  ```tsx
  interface MyBarsProps<D> extends BarChartProps<D> {
    accent?: boolean
  }
  ```
  
  After:
  
  ```tsx
  type MyBarsProps<D> = BarChartProps<D> & {
    accent?: boolean
  }
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 88e4952: `RunwayChart`: the `timeZone` prop is now `zone`, the name `TimeScaleSpec` and `DateFormatOptions`
  already use. The values (`'utc'`, `'local'`) and the default (`'utc'`) are the same. There is no
  alias: `timeZone` is a type error, and a call from JavaScript that still passes it gets the
  default, UTC.
  
  Migration: rename the prop.
  
  Before:
  
  ```tsx
  <RunwayChart title="API quotas" rows={rows} timeZone="local" />
  ```
  
  After:
  
  ```tsx
  <RunwayChart title="API quotas" rows={rows} zone="local" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 1b37bcc: The small pieces are never pink or hatched by default. In the library, solid is an actual value
  and hatch is a plan or reference, and pink means loss and is only chosen explicitly. Four defaults
  change:
  
  - InlineBar: `tone` from `'loss'` to `'accent'`, `fill` from `'hatch'` to `'solid'`.
  - Meter: `fill` from `'hatch'` to `'solid'`.
  - RangeMeter: `tone` from `'loss'` to `'accent'`, `referenceTone` from `'accent'` to `'neutral'`.
    The hatched gap stays.
  - DotCount: `tone` from `'loss'` to `'accent'`.
  
  Migration: pass the old values to keep the old look.
  
  Before (pink or hatched):
  
  ```tsx
  <InlineBar value={12.3} max={40} label="Margin" />
  <Meter value={34} min={20} max={45} label="Gross margin" />
  <RangeMeter value={12.3} reference={36} max={40} label="Margin" />
  <DotCount count={29} />
  ```
  
  After (explicit props for the same look):
  
  ```tsx
  <InlineBar value={12.3} max={40} tone="loss" fill="hatch" label="Margin" />
  <Meter value={34} min={20} max={45} fill="hatch" label="Gross margin" />
  <RangeMeter value={12.3} reference={36} max={40} tone="loss" referenceTone="accent" label="Margin" />
  <DotCount count={29} tone="loss" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0

### Minor Changes

- 6560b53: `ticks` on `Axis` and `Grid`, and the axis props built on `TickSpec` such as `yAxis` on `LineChart`, accept a list of values on a linear scale: `<Axis side="left" ticks={[0, 25, 50, 100]} />`. The list is sorted and deduplicated, and values outside the domain or `extent` are dropped. On a band, point or time scale a list gives the default ticks and a development warning.
- d3b997b: `ChartsProvider` takes a `messages` prop that translates the built-in text: "No data", "no value", the keyboard hint, the "n of total" position, target text, "Now" and "Total", the column headers of the hidden data tables (a header taken from a string accessor still keeps the field name), the RunwayChart status and legend, the Heatmap bin labels, the Delta direction words and the spoken rows of ComparisonBars and WaterfallChart. Strings use `{placeholders}`, and any key left out, or set to `undefined`, keeps its English default. A nested provider without `messages` inherits its parent's; one with `messages` replaces them, and any key it leaves out goes back to English. The `ChartMessages` type and a read-only `DEFAULT_MESSAGES` are exported; the keys and placeholder names are public, and new keys can arrive in a minor, so type a translation as `Partial<ChartMessages>`. A bundle holds only the English strings its own components can show. A per-chart prop such as `empty`, `keyboardHint`, `targetLabel`, `totalLabel` or `dataTable.columns` still wins. A test now fails when a new user-visible English literal appears in the React sources outside the defaults.
- c421c4a: `color` paints a `ShareBar` segment, a `Legend` item or the solid bars of `Bars` with any CSS colour, including `var(--x)`. Tones stay semantic: `data-ch-tone` is unchanged, and forced-colors mode still uses system colours. Contrast in light and dark is up to you. On `Bars` it applies only to `fill="solid"`; a hatched bar keeps its tone and warns in development (`bars-color-fill`). `LegendItem.color` is ignored when `level` is set. The `Sparkline` `endpoint` docs now say the dot overhangs the box by about 6 px at the right edge.
- 4923fd5: `tally-charts/core` exports `createDateFormatter` and its types `DateFormatOptions`, `DateFormatSpec` and `DateFormatter`. It formats a single date (epoch ms) with a preset (`'day'`, `'month'`, `'quarter'`, `'year'`), `'auto'` or any `Intl.DateTimeFormatOptions`, and gives an empty string for an invalid date.
  
  ```ts
  import { createDateFormatter } from 'tally-charts/core'
  
  createDateFormatter('month', { locale: 'en-US' })(Date.UTC(2026, 0, 15)) // "Jan 2026"
  ```
- f8fa1e8: `InlineBar` `width` now takes a number (px) or any CSS length, so `width="100%"` fills a table cell. The default stays 64 px. Bar height stays plain CSS on the public parts `inline-bar` and `meter-track`; the small-pieces docs page shows how to override it.
- 9dc06c6: `LineChart` takes `interactive` (default `true`). With `interactive={false}` the chart is static, like `Bars interactive={false}`: no tab stop, no keyboard hint, no pointer response and no tooltip, even if `tooltip` is set, and `onSelect` and `onActiveChange` never fire. The title and the data table stay.
- bc35eae: `LineChart` has a new `underlay` prop: marks drawn under the series and above the grid, e.g. an `<Area>` on a time axis. `children` still draw above the series.
- 77f68a9: `BarChart` can label only its highest bar with `valueLabel="max"`, and draw value labels as a pill with `valueLabelVariant="pill"`. `ValueLabel` gets the same as `at="max"` and `variant="pill"`; the pill is the new part `value-label-pill`.
- c1f6357: A reversed value axis is documented and tested: `y={{ domain: [10, 1] }}` on `Chart`, or `domain={[10, 1]}` on `LineChart`, puts 1 at the top, for search positions and rankings. `Area`'s fade now runs toward its baseline when the line is below it, so on a reversed axis (or with negative values) the strong end stays at the line. `Bars` on a reversed scale hang from the top edge, the baseline.
- 2d9e95a: `Chart` takes a second linear value scale, `y2`, and `useChart()` reports it. `Line`, `Area`, `Band`, `Bars`, `ValueLabel`, `Target` and `Axis` draw on it with `scale="y2"`, and their field defaults come from it. `Axis` also gets `tone`, to tie a value axis to its series. The grid stays on `y`, and ticks of the two scales aren't aligned. Charts without `y2` do the same work as before.
- 2e21fa5: New `Sparkline`: a line of values for KPI rows and table cells. It fills its container's width at a fixed `height`, takes a `tone`, an `area` fill, a `target` rule and an `endpoint` dot on the last valid value, and a `null` breaks the line, leaving a value with no neighbour as a dot. An explicit `domain` is mapped as given, so `[10, 1]` puts 1 at the top, and a `target` outside it isn't drawn, with the dev warning `sparkline-target-domain`. It never measures anything and uses no effects, so the server and the client render the same markup. The endpoint is an HTML element placed in percent, so it stays round at any width.
- 25eecce: `Target` works on band and point scales. Pass the category as `x` (or `y`) and an optional `position`, a fraction of the category's step from 0 (start edge) to 1 (end edge), so a threshold of 73 can sit inside the bucket "70–79" at `position={0.3}`. `y` widens to `number | string`. New dev warnings: `target-category` for an unknown category and `target-position` for `position` outside 0 to 1 or on a linear or time scale. On any scale, the label of a vertical rule now moves to the left of the rule when it wouldn't fit before the chart's right edge and fits inside the plot on the left.

### Patch Changes

- 27f7f67: `createFormatter` has TSDoc: a summary, `@param spec`, `@param options` and `@returns`. The API Extractor doc model (`api/*.api.json`) is now generated and checked together with the API reports; it has no effect on the published package.
- 412e29f: No code changes. The first release built and published by CI with npm provenance; earlier versions were published by hand and carry no attestation.
- 6b7bc50: Documentation only, no code change. `homepage` in `package.json` and the links in the README now
  point to the docs site at `https://tally-charts-docs.vercel.app`. The previous address belonged to
  an unrelated project.
- 4923fd5: Built declaration files no longer start with a bare `import "d3-time"`, which made type checkers resolve `d3-time` for types that do not use it. `pnpm check:dts` guards this.
- 204b055: Pin `d3-array` to 3.2.4 and `d3-time` to 3.1.0 instead of the `^` ranges. Their next patch releases (3.2.5 and 3.1.1) ship one bundled file in place of separate modules, which bundlers cannot tree-shake as well: every chart grew by about 0.6 kB min+gzip (LineChart 13.82 → 14.43 kB). A fresh install resolved to those releases through the ranges; it now gets the smaller build. If your app uses a different `d3-array` or `d3-time` version itself, the package manager installs both copies.
- 88e4952: Fixes found in a review before the 1.0 freeze, with no API change:
  
  - Touch: a tap on a chart keeps the tapped point active. Before, the focus that follows a tap was
    taken for keyboard focus and activated the first point. The tapped point stays until the next
    tap or until focus leaves the chart; a touch that turns into a scroll (`pointercancel`) clears
    it. `NearestPointer` (and so `LineChart`, `DotHistogram`, `StripPlot` and `WaffleColumns`) now
    also activates the nearest point on `pointerdown`, since a tap sends no `pointermove`.
  - `Chart`: when the pointer leaves a chart that has keyboard focus, the active point falls back to
    the point the keyboard was on, with its tooltip and announcement, as in `Heatmap` and
    `RunwayChart`. Before, it was cleared and the next arrow key started from the first or last
    point.
  - `useRegisterPoints`: points that change only their `selectable` are registered again, so Enter
    and click agree on what can be selected.
  - `Meter`: a `target` that is not a finite number draws no tick and no "Target" label and is left
    out of `aria-valuetext`, as in `InlineBar`.
  - Formatters: a negative value that rounds to zero is written without a sign (`$0`, `0.0%`, not
    `−$0`, `−0.0%`), also with `signed`.
  - Time scales: without valid dates the fallback domain is a fixed day (1970-01-01 UTC), not the
    day before `Date.now()`, so a server render and its hydration match.
  - `Heatmap`: cells whose row and column names contain `:` no longer collide (row `a:b` with column
    `c`, and row `a` with column `b:c`). Both are drawn, focused and highlighted on their own. The
    public cell id is still `"<row>:<column>"`, so those two cells share it; a controlled `activeId`
    with such an id highlights the first of them.
  - `BridgeChart`: for totals below zero the bar runs from zero to the total nearer zero and the cap
    covers the rest. Before, the bar ran to the far total and the cap was drawn over it.
- 522951c: The package README is a short page: a one-line description, install, the `theme.css` import, a minimal example, the stability summary and links. The full documentation is on the docs site, and `homepage` in `package.json` now points there. No code changes.
- df4fec1: `RunwayChart` pointer and controlled-state fixes, with no API change. A cancelled touch
  (`pointercancel`) or a pointer leaving the list no longer leaves a pressed row behind, so the next
  focus starts on the selected row. On touch, hover clears on `pointerup` and `pointercancel`. A
  controlled `activeId` that changes from outside moves the keyboard cursor as well as the
  highlight. Duplicate row ids now warn once with every duplicate id, and only the first row with
  an id is shown as active or selected.
- 280d1a0: The default keyboard hint mentions Enter ("Press Enter to select.") only while the active point
  can be selected: the chart has `onSelect` and the point is not `selectable: false`. Before a point
  is active, the first one decides. A custom `keyboardHint` is still used as is.
- 0f6e307: `ZoneMeter` and `ShareBar` handle non-finite values and very small pieces better.
  
  - `ZoneMeter` warns in development about a `value` of `NaN` or `±Infinity` and shows "No data". A missing (`null`) value still shows "No data" without a warning.
  - `ShareBar` shows "No data" when no segment has a valid value (finite and not negative): no segments in the bar, a new `<p data-ch-part="share-empty">No data</p>` instead of the legend list (a new public part), and `label: No data` as the accessible name when the legend is hidden. Before, a bar whose segments were all negative showed a list of 0% rows. A `NaN` or `±Infinity` segment value warns once that it is not finite and counts as 0.
  - `ShareBar` segments with a share above 0 keep at least 2px (the CSS floor is 3px, as before), so a segment of 0.1% stays visible and the segments plus the gaps still fill the bar.
  - `ZoneMeter` zones keep at least 2px of fill, so a zone of 0.1% of the range stays visible. The other zones give up the space. The track is now a flex row, and a zone has only an inline `width`, no `left`.
  - `ZoneMeter` end labels stay inside the component: the first label starts at the left edge and the last ends at the right edge, as before, and a test now covers it.
- ca07dee: Documentation only, no code change. The README has a Stability section, and `docs/stability.md`
  says what semver covers from 1.0 (exports, `--ch-*` tokens, `data-ch-part`, `data-ch-*`
  attributes, `theme.css`) and what it doesn't (`ch-*` classes, `--_ch-*` variables, DOM outside the
  parts, the wording of the built-in English strings, size budgets). `docs/a11y.md` lists the hover
  tooltip and lower-inclusive `breaks` among the known limits.
  
  Not public API from 1.0: the wording of the built-in English strings (such as "No data" or the
  keyboard hint) may change in a minor release (`ChartsProvider messages` translates them by key), and the `--_ch-*`
  variables (for example `--_ch-swatch-color`) may change or disappear in any release. Do not read or
  set them; use the `--ch-*` tokens. Where you need the exact words, pass your own text, such as
  `keyboardHint`, and in tests find a chart by its `title` and role, not by built-in text.
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 4fd05d7: Importing one component pulls in less of the library with bundlers that don't read side-effect
  analysis across modules (esbuild, Rollup, webpack). The module-level `createWarner()` and
  `createContext()` calls are now marked `/* @__PURE__ */`, and the RunwayChart time constants are
  plain numbers. Before, a bundle with only `LineChart`, `Stat` or a bar chart still contained the
  RunwayChart, ZoneMeter and ShareBar setup code (and `Heatmap` and `Stat` a `ChartContext`). No API
  change.

## 1.0.0-rc.5

### Major Changes

- 4cfaddb: New default colors. Actual values are navy, loss is coral and gain is blue, in both themes. The
  roles of the tokens are the same; `--ch-warn`, `--ch-neutral`, the ink and the surfaces are
  unchanged. Loss and gain no longer depend on telling red from green.
  
  | Token | Light, was | Light, now | Dark, was | Dark, now |
  |---|---|---|---|---|
  | `--ch-accent` | `#2f6bf0` | `#24356b` | `#4d86ff` | `#7f9be6` |
  | `--ch-accent-soft` | `#9dbcf6` | `#a9b6de` | `#5a7cc4` | `#6f80b4` |
  | `--ch-loss` | `#e5368d` | `#e8505b` | `#ff4fa0` | `#ff6b74` |
  | `--ch-gain` | `#22a363` | `#3a93b8` | `#3ccf86` | `#5cc0e6` |
  
  The `vivid` palette's `--ch-gain` is `#4fa3c7` (was `#23a866`). The shares of the sequential
  levels are tuned to the new colors. No props change.
  
  Migration: nothing to do for the new look. To keep the old colors, set the tokens after the theme
  import.
  
  Before (0.9 colors, no CSS of your own):
  
  ```css
  @import 'tally-charts/theme.css';
  ```
  
  After (the same colors in 1.0):
  
  ```css
  @import 'tally-charts/theme.css';
  
  :root,
  [data-ch-theme="light"] {
    --ch-accent: #2f6bf0;
    --ch-accent-soft: #9dbcf6;
    --ch-loss: #e5368d;
    --ch-gain: #22a363;
  }
  
  @media (prefers-color-scheme: dark) {
    :root:not([data-ch-theme="light"]) {
      --ch-accent: #4d86ff;
      --ch-accent-soft: #5a7cc4;
      --ch-loss: #ff4fa0;
      --ch-gain: #3ccf86;
    }
  }
  
  [data-ch-theme="dark"] {
    --ch-accent: #4d86ff;
    --ch-accent-soft: #5a7cc4;
    --ch-loss: #ff4fa0;
    --ch-gain: #3ccf86;
  }
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0#default-colors

## 1.0.0-rc.4

### Patch Changes

- 204b055: Pin `d3-array` to 3.2.4 and `d3-time` to 3.1.0 instead of the `^` ranges. Their next patch releases (3.2.5 and 3.1.1) ship one bundled file in place of separate modules, which bundlers cannot tree-shake as well: every chart grew by about 0.6 kB min+gzip (LineChart 13.82 → 14.43 kB). A fresh install resolved to those releases through the ranges; it now gets the smaller build. If your app uses a different `d3-array` or `d3-time` version itself, the package manager installs both copies.

## 1.0.0-rc.3

### Major Changes

- 88e4952: `RunwayChart`: the `timeZone` prop is now `zone`, the name `TimeScaleSpec` and `DateFormatOptions`
  already use. The values (`'utc'`, `'local'`) and the default (`'utc'`) are the same. There is no
  alias: `timeZone` is a type error, and a call from JavaScript that still passes it gets the
  default, UTC.
  
  Migration: rename the prop.
  
  Before:
  
  ```tsx
  <RunwayChart title="API quotas" rows={rows} timeZone="local" />
  ```
  
  After:
  
  ```tsx
  <RunwayChart title="API quotas" rows={rows} zone="local" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0

### Patch Changes

- 88e4952: Fixes found in a review before the 1.0 freeze, with no API change:
  
  - Touch: a tap on a chart keeps the tapped point active. Before, the focus that follows a tap was
    taken for keyboard focus and activated the first point. The tapped point stays until the next
    tap or until focus leaves the chart; a touch that turns into a scroll (`pointercancel`) clears
    it. `NearestPointer` (and so `LineChart`, `DotHistogram`, `StripPlot` and `WaffleColumns`) now
    also activates the nearest point on `pointerdown`, since a tap sends no `pointermove`.
  - `Chart`: when the pointer leaves a chart that has keyboard focus, the active point falls back to
    the point the keyboard was on, with its tooltip and announcement, as in `Heatmap` and
    `RunwayChart`. Before, it was cleared and the next arrow key started from the first or last
    point.
  - `useRegisterPoints`: points that change only their `selectable` are registered again, so Enter
    and click agree on what can be selected.
  - `Meter`: a `target` that is not a finite number draws no tick and no "Target" label and is left
    out of `aria-valuetext`, as in `InlineBar`.
  - Formatters: a negative value that rounds to zero is written without a sign (`$0`, `0.0%`, not
    `−$0`, `−0.0%`), also with `signed`.
  - Time scales: without valid dates the fallback domain is a fixed day (1970-01-01 UTC), not the
    day before `Date.now()`, so a server render and its hydration match.
  - `Heatmap`: cells whose row and column names contain `:` no longer collide (row `a:b` with column
    `c`, and row `a` with column `b:c`). Both are drawn, focused and highlighted on their own. The
    public cell id is still `"<row>:<column>"`, so those two cells share it; a controlled `activeId`
    with such an id highlights the first of them.
  - `BridgeChart`: for totals below zero the bar runs from zero to the total nearer zero and the cap
    covers the rest. Before, the bar ran to the far total and the cap was drawn over it.

## 1.0.0-rc.2

### Patch Changes

- 412e29f: No code changes. The first release built and published by CI with npm provenance; earlier versions were published by hand and carry no attestation.

## 1.0.0-rc.1

### Minor Changes

- 6560b53: `ticks` on `Axis` and `Grid`, and the axis props built on `TickSpec` such as `yAxis` on `LineChart`, accept a list of values on a linear scale: `<Axis side="left" ticks={[0, 25, 50, 100]} />`. The list is sorted and deduplicated, and values outside the domain or `extent` are dropped. On a band, point or time scale a list gives the default ticks and a development warning.

## 1.0.0-rc.0

### Major Changes

- 0110f67: `Area` and `LineChart` no longer join the line, band or area across a date that isn't a date or
  across a missing value. They break there, as `Line` and `Band` already did: a series with a bad
  date in the middle draws two segments instead of one. `Area` also breaks at a missing `y`, and
  `between` skips a pair that touches a gap. `Line`, `Band` and `Area` now warn once per series on a
  time axis, not once per chart. `LineChart` skips the row as before (it stays out of the tooltip,
  the keyboard and the data table) and breaks every line and the band after the row before it in
  data order. With unsorted data that is the row before it in the data, not in date order, so the
  break can fall between two other dates: sort the rows first, or drop the invalid ones.
  
  Also: the highlighted axis label (for example the last column of a `BridgeChart`) now stays when
  the axis thins its labels on a narrow chart.
  
  Migration: filter the rows before you pass them to keep the old joined line.
  
  Before (the line joined across the row with the invalid date):
  
  ```tsx
  <LineChart data={rows} x={{ type: 'time', field: 'date' }} series={series} />
  ```
  
  After (drop the rows with an invalid date first):
  
  ```tsx
  <LineChart
    data={rows.filter((r) => !Number.isNaN(new Date(r.date).getTime()))}
    x={{ type: 'time', field: 'date' }}
    series={series}
  />
  ```
  
  The same filter keeps an `Area` joined: `<Area data={rows.filter(isValid)} />`. For a missing
  value, filter out the rows whose value is `null` or `NaN`.
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 91cc9c0: RankedBars: the default `fill` changes from `'hatch'` to `'solid'`. In the library, solid is an
  actual value and hatch is a plan or reference, so a bare `<RankedBars>` now draws solid bars.
  
  Migration: RankedBars: pass `fill="hatch"` to keep the old look.
  
  Before (hatched bars):
  
  ```tsx
  <RankedBars data={causes} label="name" value="amount" />
  ```
  
  After (add `fill="hatch"` for the same look):
  
  ```tsx
  <RankedBars data={causes} label="name" value="amount" fill="hatch" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- a39520a: `Chart` and the 11 high-level charts (`BarChart`, `ComparisonBars`, `RankedBars`, `WaterfallChart`,
  `BridgeChart`, `DotHistogram`, `StripPlot`, `WaffleColumns`, `LineChart`, `Heatmap`,
  `RunwayChart`) now require an accessible name in their types: a `title`, or an `aria-labelledby`
  that points at an element naming the chart. A chart without either is a type error. The
  development warning stays for calls from JavaScript. With both props, `aria-labelledby` names the
  chart and `title` stays the default caption of the data table.
  
  New exported type `ChartName`: `{ title: string; 'aria-labelledby'?: string } | { title?:
  undefined; 'aria-labelledby': string }`. `ChartPassThroughProps` no longer has `title`; the name
  comes from `ChartName`. `ChartProps` and every `*Props` of the 11 charts are now type aliases
  (an intersection with `ChartName`), not interfaces, so `interface … extends BarChartProps<D>` no
  longer compiles. Use `&`. Do not wrap them in `Pick` or `Omit`: they collapse the union and lose
  the requirement; add the name back with `& ChartName`.
  
  Migration: give every chart a `title` or an `aria-labelledby`, and replace `interface … extends`
  of a props type with `type … = … & {…}`.
  
  Before (no name; the chart was announced as an unnamed figure):
  
  ```tsx
  <BarChart data={weeks} x="week" y="margin" />
  ```
  
  After (a `title`):
  
  ```tsx
  <BarChart data={weeks} x="week" y="margin" title="Margin by week" />
  ```
  
  After (a heading that already names the chart):
  
  ```tsx
  <h2 id="m">Margin by week</h2>
  <BarChart data={weeks} x="week" y="margin" aria-labelledby="m" />
  ```
  
  Before (extending a props type):
  
  ```tsx
  interface MyBarsProps<D> extends BarChartProps<D> {
    accent?: boolean
  }
  ```
  
  After:
  
  ```tsx
  type MyBarsProps<D> = BarChartProps<D> & {
    accent?: boolean
  }
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 1b37bcc: The small pieces are never pink or hatched by default. In the library, solid is an actual value
  and hatch is a plan or reference, and pink means loss and is only chosen explicitly. Four defaults
  change:
  
  - InlineBar: `tone` from `'loss'` to `'accent'`, `fill` from `'hatch'` to `'solid'`.
  - Meter: `fill` from `'hatch'` to `'solid'`.
  - RangeMeter: `tone` from `'loss'` to `'accent'`, `referenceTone` from `'accent'` to `'neutral'`.
    The hatched gap stays.
  - DotCount: `tone` from `'loss'` to `'accent'`.
  
  Migration: pass the old values to keep the old look.
  
  Before (pink or hatched):
  
  ```tsx
  <InlineBar value={12.3} max={40} label="Margin" />
  <Meter value={34} min={20} max={45} label="Gross margin" />
  <RangeMeter value={12.3} reference={36} max={40} label="Margin" />
  <DotCount count={29} />
  ```
  
  After (explicit props for the same look):
  
  ```tsx
  <InlineBar value={12.3} max={40} tone="loss" fill="hatch" label="Margin" />
  <Meter value={34} min={20} max={45} fill="hatch" label="Gross margin" />
  <RangeMeter value={12.3} reference={36} max={40} tone="loss" referenceTone="accent" label="Margin" />
  <DotCount count={29} tone="loss" />
  ```
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0

### Minor Changes

- d3b997b: `ChartsProvider` takes a `messages` prop that translates the built-in text: "No data", "no value", the keyboard hint, the "n of total" position, target text, "Now" and "Total", the column headers of the hidden data tables (a header taken from a string accessor still keeps the field name), the RunwayChart status and legend, the Heatmap bin labels, the Delta direction words and the spoken rows of ComparisonBars and WaterfallChart. Strings use `{placeholders}`, and any key left out, or set to `undefined`, keeps its English default. A nested provider without `messages` inherits its parent's; one with `messages` replaces them, and any key it leaves out goes back to English. The `ChartMessages` type and a read-only `DEFAULT_MESSAGES` are exported; the keys and placeholder names are public, and new keys can arrive in a minor, so type a translation as `Partial<ChartMessages>`. A bundle holds only the English strings its own components can show. A per-chart prop such as `empty`, `keyboardHint`, `targetLabel`, `totalLabel` or `dataTable.columns` still wins. A test now fails when a new user-visible English literal appears in the React sources outside the defaults.
- c421c4a: `color` paints a `ShareBar` segment, a `Legend` item or the solid bars of `Bars` with any CSS colour, including `var(--x)`. Tones stay semantic: `data-ch-tone` is unchanged, and forced-colors mode still uses system colours. Contrast in light and dark is up to you. On `Bars` it applies only to `fill="solid"`; a hatched bar keeps its tone and warns in development (`bars-color-fill`). `LegendItem.color` is ignored when `level` is set. The `Sparkline` `endpoint` docs now say the dot overhangs the box by about 6 px at the right edge.
- 4923fd5: `tally-charts/core` exports `createDateFormatter` and its types `DateFormatOptions`, `DateFormatSpec` and `DateFormatter`. It formats a single date (epoch ms) with a preset (`'day'`, `'month'`, `'quarter'`, `'year'`), `'auto'` or any `Intl.DateTimeFormatOptions`, and gives an empty string for an invalid date.
  
  ```ts
  import { createDateFormatter } from 'tally-charts/core'
  
  createDateFormatter('month', { locale: 'en-US' })(Date.UTC(2026, 0, 15)) // "Jan 2026"
  ```
- f8fa1e8: `InlineBar` `width` now takes a number (px) or any CSS length, so `width="100%"` fills a table cell. The default stays 64 px. Bar height stays plain CSS on the public parts `inline-bar` and `meter-track`; the small-pieces docs page shows how to override it.
- 9dc06c6: `LineChart` takes `interactive` (default `true`). With `interactive={false}` the chart is static, like `Bars interactive={false}`: no tab stop, no keyboard hint, no pointer response and no tooltip, even if `tooltip` is set, and `onSelect` and `onActiveChange` never fire. The title and the data table stay.
- bc35eae: `LineChart` has a new `underlay` prop: marks drawn under the series and above the grid, e.g. an `<Area>` on a time axis. `children` still draw above the series.
- 77f68a9: `BarChart` can label only its highest bar with `valueLabel="max"`, and draw value labels as a pill with `valueLabelVariant="pill"`. `ValueLabel` gets the same as `at="max"` and `variant="pill"`; the pill is the new part `value-label-pill`.
- c1f6357: A reversed value axis is documented and tested: `y={{ domain: [10, 1] }}` on `Chart`, or `domain={[10, 1]}` on `LineChart`, puts 1 at the top, for search positions and rankings. `Area`'s fade now runs toward its baseline when the line is below it, so on a reversed axis (or with negative values) the strong end stays at the line. `Bars` on a reversed scale hang from the top edge, the baseline.
- 2d9e95a: `Chart` takes a second linear value scale, `y2`, and `useChart()` reports it. `Line`, `Area`, `Band`, `Bars`, `ValueLabel`, `Target` and `Axis` draw on it with `scale="y2"`, and their field defaults come from it. `Axis` also gets `tone`, to tie a value axis to its series. The grid stays on `y`, and ticks of the two scales aren't aligned. Charts without `y2` do the same work as before.
- 2e21fa5: New `Sparkline`: a line of values for KPI rows and table cells. It fills its container's width at a fixed `height`, takes a `tone`, an `area` fill, a `target` rule and an `endpoint` dot on the last valid value, and a `null` breaks the line, leaving a value with no neighbour as a dot. An explicit `domain` is mapped as given, so `[10, 1]` puts 1 at the top, and a `target` outside it isn't drawn, with the dev warning `sparkline-target-domain`. It never measures anything and uses no effects, so the server and the client render the same markup. The endpoint is an HTML element placed in percent, so it stays round at any width.
- 25eecce: `Target` works on band and point scales. Pass the category as `x` (or `y`) and an optional `position`, a fraction of the category's step from 0 (start edge) to 1 (end edge), so a threshold of 73 can sit inside the bucket "70–79" at `position={0.3}`. `y` widens to `number | string`. New dev warnings: `target-category` for an unknown category and `target-position` for `position` outside 0 to 1 or on a linear or time scale. On any scale, the label of a vertical rule now moves to the left of the rule when it wouldn't fit before the chart's right edge and fits inside the plot on the left.

### Patch Changes

- 27f7f67: `createFormatter` has TSDoc: a summary, `@param spec`, `@param options` and `@returns`. The API Extractor doc model (`api/*.api.json`) is now generated and checked together with the API reports; it has no effect on the published package.
- 6b7bc50: Documentation only, no code change. `homepage` in `package.json` and the links in the README now
  point to the docs site at `https://tally-charts-docs.vercel.app`. The previous address belonged to
  an unrelated project.
- 4923fd5: Built declaration files no longer start with a bare `import "d3-time"`, which made type checkers resolve `d3-time` for types that do not use it. `pnpm check:dts` guards this.
- 522951c: The package README is a short page: a one-line description, install, the `theme.css` import, a minimal example, the stability summary and links. The full documentation is on the docs site, and `homepage` in `package.json` now points there. No code changes.
- df4fec1: `RunwayChart` pointer and controlled-state fixes, with no API change. A cancelled touch
  (`pointercancel`) or a pointer leaving the list no longer leaves a pressed row behind, so the next
  focus starts on the selected row. On touch, hover clears on `pointerup` and `pointercancel`. A
  controlled `activeId` that changes from outside moves the keyboard cursor as well as the
  highlight. Duplicate row ids now warn once with every duplicate id, and only the first row with
  an id is shown as active or selected.
- 280d1a0: The default keyboard hint mentions Enter ("Press Enter to select.") only while the active point
  can be selected: the chart has `onSelect` and the point is not `selectable: false`. Before a point
  is active, the first one decides. A custom `keyboardHint` is still used as is.
- 0f6e307: `ZoneMeter` and `ShareBar` handle non-finite values and very small pieces better.
  
  - `ZoneMeter` warns in development about a `value` of `NaN` or `±Infinity` and shows "No data". A missing (`null`) value still shows "No data" without a warning.
  - `ShareBar` shows "No data" when no segment has a valid value (finite and not negative): no segments in the bar, a new `<p data-ch-part="share-empty">No data</p>` instead of the legend list (a new public part), and `label: No data` as the accessible name when the legend is hidden. Before, a bar whose segments were all negative showed a list of 0% rows. A `NaN` or `±Infinity` segment value warns once that it is not finite and counts as 0.
  - `ShareBar` segments with a share above 0 keep at least 2px (the CSS floor is 3px, as before), so a segment of 0.1% stays visible and the segments plus the gaps still fill the bar.
  - `ZoneMeter` zones keep at least 2px of fill, so a zone of 0.1% of the range stays visible. The other zones give up the space. The track is now a flex row, and a zone has only an inline `width`, no `left`.
  - `ZoneMeter` end labels stay inside the component: the first label starts at the left edge and the last ends at the right edge, as before, and a test now covers it.
- ca07dee: Documentation only, no code change. The README has a Stability section, and `docs/stability.md`
  says what semver covers from 1.0 (exports, `--ch-*` tokens, `data-ch-part`, `data-ch-*`
  attributes, `theme.css`) and what it doesn't (`ch-*` classes, `--_ch-*` variables, DOM outside the
  parts, the wording of the built-in English strings, size budgets). `docs/a11y.md` lists the hover
  tooltip and lower-inclusive `breaks` among the known limits.
  
  Not public API from 1.0: the wording of the built-in English strings (such as "No data" or the
  keyboard hint) may change in a minor release (`ChartsProvider messages` translates them by key), and the `--_ch-*`
  variables (for example `--_ch-swatch-color`) may change or disappear in any release. Do not read or
  set them; use the `--ch-*` tokens. Where you need the exact words, pass your own text, such as
  `keyboardHint`, and in tests find a chart by its `title` and role, not by built-in text.
  
  See the migration guide: https://tally-charts-docs.vercel.app/docs/migration-1-0
- 4fd05d7: Importing one component pulls in less of the library with bundlers that don't read side-effect
  analysis across modules (esbuild, Rollup, webpack). The module-level `createWarner()` and
  `createContext()` calls are now marked `/* @__PURE__ */`, and the RunwayChart time constants are
  plain numbers. Before, a bundle with only `LineChart`, `Stat` or a bar chart still contained the
  RunwayChart, ZoneMeter and ShareBar setup code (and `Heatmap` and `Stat` a `ChartContext`). No API
  change.

## 0.9.0

### Minor Changes

- 70b9381: Fixes from the first app integration. `thresholds()` takes `{ inclusive: 'upper' }` for tiers that
  include their upper edge (Core Web Vitals), and its result carries `inclusive`. `ZoneMeter` `zones`
  also takes the plain `{ bins, inclusive }`, which can cross the server/client boundary.
  `RankedBars` and `Bars` take `selectable` (per row), and `ChartPoint.selectable: false` makes
  `onSelect` skip a point on click, Enter and Space. The README has a recipe for class-based dark mode
  (next-themes). Additive; nothing changed or removed.

## 0.8.0

### Minor Changes

- fdb3875: Foundation release: theme tokens with light and dark themes, `tally-charts/core` utilities
  (formatters, scales, ticks, bar layout, tooltip placement), `<Chart>`, `Bars`, `Axis`, `Target`,
  `ValueLabel`, `Tooltip`, `TooltipPill`, `Legend`, `ChartsProvider`, `useFormat` and `fmt`.
- a0c09a4: Time scales, the API freeze and accessibility. `<Chart x={{ type: 'time' }}>` and `LineChart`
  take dates (`Date`, epoch ms or ISO strings) with calendar ticks from seconds to decades,
  multi-scale labels, date formats (`'auto'`, `'day'`, `'month'`, `'quarter'`, `'year'`, Intl
  options) and a `'utc'` (default) or `'local'` zone. `Line`, `Band`, `Area`, `Region`, `Target`,
  `Grid`, `Axis` and `NearestPointer` work on them. The public API is now recorded in
  `api/*.api.md` and checked in CI.
  
  Breaking:
  - LineChart `axis` / `axisFormat` → `yAxis` / `yAxisFormat`, plus `xAxisFormat`; `LineRange` →
    `LineBand`.
  - `Bars` `tooltip` → `segments`.
  - ComparisonBars `overIsBad` → `good: 'up' | 'down'` (default `'down'`), `onPlanText` →
    `onPlanLabel`.
  - `useChart()` takes no argument and returns only the public context fields;
    `useRegisterPoints(points)` reads the chart itself.
  - Resolved scales use the library's own `LinearScale`, `BandScale`, `PointScale` and `TimeScale`;
    no d3 types in the published `.d.ts`, and d3-scale is no longer a dependency.
  - Axis format functions take `AxisValue` (`string | number | Date`).
  - `ComparisonStatus`, `WaterfallKind` and `DeltaDirection` are no longer exported.
  - `tally-charts/core` exports only formatting, thresholds, `heatmapLevel`, `toNumber`, `toTime`
    and types; the layout helpers, `createWarner` and `isDev` are internal.
  - CSS: sub-parts are styled through `data-ch-part`, classes are private, private variables are
    `--_ch-*`, and `data-ch-dir` is `data-ch-direction`.
  - Whole percent and pts axis ticks read "0%", not "0.0%".
  
  Added: `ChartPoint<D>` in callbacks, a function `tooltip` on every high-level chart,
  `{ preset, digits, signed }` format objects, `axisFormat` on BarChart and DotHistogram, `chartId`
  on Heatmap, `heatmapLevel`, readonly array props, and a development warning for charts and
  heatmaps without a `title`.
  
  Accessibility (WCAG 2.2 AA): the plot inside each chart's figure is the keyboard widget
  (`role="application"`, role description "chart") with an instructions hint (`keyboardHint`);
  focus shows the first point; announcements read "{series}, {n} of {total}, {label}"; Escape
  closes hover tooltips, which the pointer can rest on. Toned text is mixed with ink (4.5:1),
  light warn, gain and neutral are darker (3:1 marks: `#be802f`, `#22a363`, `#8e8e95`), hatched
  and soft-accent marks get a 1px outline, and the sequential ramp is tuned per tone and theme
  (text 4.5:1, levels 1.3:1 apart, top level 3:1; hot pink at the top of the loss ramp, the pure
  base in dark themes). Forced-colors mode keeps marks, levels and focus rings visible. Heatmap
  column headers hold only the names, with the totals in their own row, and grid navigation
  reaches the totals (Ctrl+Home/End, PageUp/PageDown). At 320px nothing overlaps: Heatmap scrolls
  sideways (`--ch-heatmap-min-cell`), ComparisonBars stacks (`layout`), row labels are cut with an
  ellipsis, bridge totals thin out and pills wrap. Data tables have row headers, readable headers
  and "no value" cells.
  
  Changed in 0.6b: the chart's focus and keys moved from the figure to its plot
  (`[data-ch-part="plot"]`); announcements start with the position; data-table headers are field
  names in sentence case; the `ch-tone-text` class became the `data-ch-tone-text` attribute; the
  `heatmap-header-total` part became the `heatmap-total-row` row; WaffleColumns leaves 44px above
  the plot for its peak pill.
  
  Added in 0.6b: `keyboardHint`, Heatmap `rowLabel`, `dataTable={{ caption, columns }}`,
  ComparisonBars `layout`, Legend item `marker` and `shape: 'band'`, `series` on `ChartPoint` and
  `DotItem`, the `--ch-heatmap-min-cell` token, the parts `plot`, `heatmap-total-row`,
  `heatmap-scroll`, `meter-min-label`, `range-scale-min` and `range-scale-max`, and the attributes
  `data-ch-tone-text`, `data-ch-peak` and `data-ch-marker`.
- 235fc0d: Opt-in `data-ch-palette="vivid"`: on any ancestor of a chart (or on `<html>`, or next to
  `data-ch-theme`), it restores the brighter pre-0.6b light colors of `--ch-warn`, `--ch-gain` and
  `--ch-neutral`. Light theme only; the dark theme and your own token overrides are unchanged. The
  three colors are below 3:1 against the light surface (see `docs/a11y.md`).
- 7f4c06a: RunwayChart: one strip per account across a time axis, with projected use, the moment it runs out, the locked span and the reset. New `runwayForecast` helper in `tally-charts/core` computes those facts from usage, window and pace. `Region` gains `fill="hatch"`.
- ce9bc9e: `ShareBar`: one bar split into the parts of a whole, with a list of parts ("2,711 · 46%"); `total` leaves the rest as empty track. `ZoneMeter`: a value against zones from `thresholds()` (good / needs work / poor), with a marker and break labels.
- d5ea44a: Bar charts and small pieces: `BarChart`, `ComparisonBars`, `RankedBars`, `RowLabels`,
  `RowDividers`, a hidden data table on `<Chart>` (`dataTable`), and the HTML pieces `Stat`,
  `Delta`, `Meter`, `RangeMeter`, `InlineBar` and `DotCount`.
  
  Fixes: a click or tap now selects the bar under the pointer (it could select the previously
  hovered bar); keyboard navigation no longer repeats items shared by layered marks; `hatch-fade`
  fades toward the baseline for negative and horizontal bars; bars animate only along the value
  axis; `aspectRatio` charts no longer shift the page on load; band `ends` labels on a left or
  right `<Axis>` now sit level with their rows; development warnings are removed from production
  builds and now also show in browser development builds. Like React, the package reads
  `process.env.NODE_ENV`, so the bundler must define it (Vite, webpack, Next.js and esbuild with
  `define` do).
  
  New: `--ch-radius` (previously a 4px token with no effect) now drives the default bar corner
  radius, default `3px`; `<Chart chartId>` for charts in several React roots; `<Bars>` gains
  `from`, `size`, `align`, `offset`, `track`, `interactive` and `ariaLabel`; `<ValueLabel data>`.
- dde70a1: Waterfall and bridge: `WaterfallChart` (start → steps → calculated end, dotted connectors) and
  `BridgeChart` (remaining bars with leaked caps, gradient area, highlighted last column, pinned
  callout). New building blocks `Connector`, `ColumnHighlight`, `Area` and `Callout`;
  `<Axis highlight>` emphasizes one label. `tally-charts/core` gains `runningTotals`,
  `areaPath` and `toNumber`.
  
  New optional props on existing pieces: `<Axis extent>` labels a value range when the scale runs
  past it; `linearTicks` takes a matching `extent` argument; `<Area between>` fills only the gaps
  between bands; `<Callout clearance>` lifts the pill clear of what it would cover; and
  `<Callout placement>` (`'auto' | 'top'`) keeps a pinned pill above its point instead of flipping
  below it.
  
  Waterfall scales are padded a little beyond the domain end that touches the baseline, so the
  start and end bars stay visible when a total equals that end. An explicit `domain` still sets the
  axis labels (and is padded the same way).
- d8c9888: Dot charts: `DotHistogram` (binned, stacked, threshold tones, target, pinned callout),
  `StripPlot` (rows per series, overlap stacking, medians) and `WaffleColumns` (dot columns per
  period, group tints, peak callout). New building blocks `Dots` and `NearestPointer`;
  `thresholds()` for tones and legend counts; `tally-charts/core` gains `binDots`, `stackStrip`,
  `medianOf`, `packWaffle` and `thresholds`. Arrow keys move within and across stacks and rows
  (`ChartPoint.group`).
  
  **Breaking:** bars and scales now use the strict number rule: only numbers and non-blank numeric
  strings count. These are now missing instead of being coerced: blank strings, booleans, `Date`
  objects, `BigInt`, and objects whose `valueOf()` returns a number (e.g. Decimal.js or Big.js
  values). Convert them to numbers first.
  
  Changes: stacked `RankedBars` rows give each label more room from the bar above. Points may set
  `hitX`/`hitY` for `NearestPointer`.
- 5a0728f: Line charts and heatmaps: `LineChart` (actual, forecast and scenario series, likely-range band,
  shaded forecast region, target, one tooltip for every series at an x) and `Heatmap` (ARIA grid
  on CSS grid, totals, threshold bins onto the sequential scale, legend, roving keyboard focus).
  New building blocks `Line`, `Band`, `Grid` and `Region`; `type: 'point'` scales; `Legend` line
  and sequential-level swatches. `tally-charts/core` gains `linePath`, `bandPath`, `pointTicks`,
  `categoryCenter`, `categoryStep` and `clampToRange`.
  
  Changes: `--ch-seq-4` is now 65% of the base (was 75%) and `--ch-seq-5` is the base darkened
  with 25% black (was the base), so text on every level passes 4.5:1 in both themes for the
  default loss base and for accent. The levels read `--ch-seq-base` from any ancestor (default
  `--ch-loss`) and are defined on legends and heatmaps too. Each level's share of the base is a
  `--ch-seq-mix-1…5` token; Heatmap's `tone` picks per-tone shares for accent-soft, warn, gain
  and neutral, so every tone passes 4.5:1 on every level in both themes.
  
  Note: time scales are deferred to 1.0; use a point scale with formatted labels.
