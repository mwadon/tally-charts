# tally-charts 1.9 — BulletChart

Date: 2026-12-03. Status: approved by the owner on 2026-12-03. What the owner decided is
listed in §10; everything marked "author's call" is a default the owner has not seen in detail.

Design: the artboard "BulletChart" of the canvas "tally-charts: nowe typy wykresów"
(https://claude.ai/artifact/NrNdV95DyRP9m1NbgMdsVK; file `project/Bullet.dc.html`). The card
around the chart on the artboard (eyebrow, heading, "2 of 4 targets met") is page content, not
part of the component.

Parent specs: `2026-10-14-tally-charts-design.md`, the 0.6–1.0 specs and the 1.1–1.8 chart specs.
Everything they require of a high-level chart (themes, a11y, reflow, forced colors, dev warnings,
size budgets, API report, i18n through `ChartMessages`) applies here unless this document says
otherwise.

## 1. Purpose

Show a handful of measures, each against its own target and its own scale, in one compact block:
gross margin 36% against 32%, on-time completion 84% against 90%, revenue $1.84M forecast against
$2.0M. The reader should see at a glance which measures meet their target, by how much they miss,
and whether a result is poor, fair or good, without comparing bar lengths across rows.

`ComparisonBars` already compares plan with actual, but on one shared scale and unit, and it does
not say whether a result is good. `BulletChart` has a scale per row, so percentages and dollars
sit side by side, and grey bands that grade the result.

`BulletChart` is a high-level chart in `src/react/charts/`. Release: **1.9.0** (minor; additive
only).

Anti-goals: rows whose bar lengths invite comparison across different units (no shared axis, no
tick labels along the bands); a status carried by colour alone; a hue per row.

## 2. Approaches

1. **New SVG component built like `ComparisonBars` (chosen).** Rows inside `FittedChart` with a
   band scale on y; the label column on the left, the result and the difference on the right, and
   a stacked layout on a narrow chart. Each row maps its own range onto the plot width. Tooltip,
   hidden data table, keyboard and themes come from `<Chart>` as in the other row charts. Cost:
   text widths are estimated, as in `ComparisonBars`.
2. **HTML rows, as `RunwayChart` and `Treemap`.** CSS does widths and ellipsis, but the shared
   tooltip and data table of `<Chart>` are not available and the hatched forecast needs its own
   style outside the SVG patterns.
3. **Extend `ComparisonBars` with bands and a scale per row.** Least new code, but there the plan
   is a hatched bar, not a target tick, so one component would have two looks under one name.

The owner approved approach 1 (§10).

## 3. API

```tsx
<BulletChart
  title="Operating targets, Q3"
  data={measures}          // one row per measure
  label="name"
  value="value"
  target="target"
  ranges="ranges"          // e.g. [20, 32, 50]: poor to 20, fair to 32, good to 50
  forecast="forecast"
  rowFormat="format"       // e.g. 'percent' or 'currency-compact' per row
/>
```

```ts
type BulletChartProps<D> = ChartName &
  Omit<ChartPassThroughProps<D>, 'aspectRatio'> & {
    /** One row per measure. */
    data: readonly D[]
    /** Row name. */
    label: Accessor<D, string>
    /** The result: the solid bar. */
    value: Accessor<D, number>
    /** The target: the vertical tick. A row without one draws no tick and no difference. */
    target?: Accessor<D, number | undefined>
    /**
     * Ascending ends of the grey bands, 1 to 3 numbers per row, on the row's own scale. The last
     * one is also the end of the row's scale unless `max` says otherwise.
     */
    ranges?: Accessor<D, readonly number[] | undefined>
    /** Expected final result: a hatched extension of the bar. */
    forecast?: Accessor<D, number | undefined>
    /** Start of the row's scale. Default 0. */
    min?: Accessor<D, number | undefined>
    /** End of the row's scale. Default: see §4. */
    max?: Accessor<D, number | undefined>
    /** Row id passed to onSelect and onActiveChange. Default: the data index. */
    id?: Accessor<D, Id>
    /** Format of every row. Default 'number'. */
    format?: FormatSpec
    /** Format per row; a row without one uses `format`. */
    rowFormat?: Accessor<D, FormatSpec | undefined>
    /** Which side of the target is good news. Default 'up'. */
    good?: 'up' | 'down'
    /** `good` per row; a row without one uses `good`. */
    rowGood?: Accessor<D, 'up' | 'down' | undefined>
    /** Names of the bands, worst first. Default "Poor", "Fair", "Good". */
    rangeLabels?: readonly string[]
    /** 'columns', 'stacked' or 'auto', as in `ComparisonBars`. Default 'auto'. */
    layout?: 'auto' | 'columns' | 'stacked'
    /** Row height in the columns layout. Default 60. */
    rowHeight?: number
    /** Width of the label column in px, in the columns layout. Default 160. */
    labelWidth?: number
    /** Width of the value column in px, in the columns layout. Default: fits the widest figure, at least 96. */
    valueWidth?: number
    /** Show the result and the difference at the right. Default true. */
    showValues?: boolean
    /** The key under the rows. Default true; drawn only when a row has bands or a forecast. */
    legend?: boolean
    dataTable?: boolean | DataTableOptions
    tooltip?: ChartTooltip<D>
  }
```

Author's calls in the API:

- Flat rows with accessors, as every chart. `ranges` is an accessor that returns an array,
  because the bands differ per row.
- `format` and `good` are chart-wide defaults; `rowFormat` and `rowGood` are accessors, so a
  Server Component can pass field names (`FormatSpec` already allows a function of the value, so
  `format` itself cannot double as a per-row function).
- `layout`, `rowHeight`, `labelWidth`, `valueWidth`, `showValues`, `dataTable`, `tooltip`,
  `id` have the names and meaning they have in `ComparisonBars`; only the default sizes differ
  (taken from the artboard: 60 px rows, 160 px label column).
- No `tolerance`: a result equal to the target meets it.
- No `barSize`, band height or tick size props; the sizes are those of §4.

Not in the API: a vertical orientation, more than one result per row, more than three bands,
tick labels along the bands, a shared axis, per-row tones, a custom band colour.

## 4. Rendering

### Row scale

- A row's scale runs from `min` (default 0) to `max`. Default `max`: the last number of `ranges`
  when the row has ranges; otherwise the largest of value, target and forecast times 1.1 (so the
  tick and the end of the bar are not at the edge). When the value, the target or the forecast
  is beyond that end, the default `max` grows to the largest of them.
- Everything is positioned by its fraction of the row's scale, clamped to 0–1. A value outside an
  explicit `min`/`max` is drawn at the edge, with a development warning.
- The bar always starts at the left edge (the row's `min`). There is no zero line inside a row.
- `max` not greater than `min`: the row draws its texts and no marks, with a development warning.

### Marks (sizes from the artboard)

- **Bands**: 20 px high, centred in the row, no gaps between them, square corners. Without
  `ranges` the row has one band over the whole scale in the lightest shade (a track), so every
  row has the same footprint.
- **Past the last band end**: when the scale ends beyond the last `ranges` number (an explicit
  `max`, or a default `max` that grew), the last band extends to the end of the scale.
- **Which band a figure is in**: the band whose extent contains it; a figure exactly on a band
  end belongs to the better of the two bands (the upper one with `good: 'up'`, the lower one
  with `good: 'down'`), so a result equal to a target that sits on a band end is in the better
  band, in line with "equal meets the target". A figure beyond either end of the scale is in
  the nearest band.
- **Band shades**: three greys mixed from `--ch-neutral` into `--ch-surface` (artboard, light:
  44%, 27%, 13%). The darkest is the worst band. With `good: 'up'` the worst band is the first
  (left); with `good: 'down'` the order of shades is reversed, so the worst is the last. Two
  bands use the darkest and the lightest; one band uses the lightest. The mixes are private
  custom properties in `theme.css` (`--_ch-…`), tuned per theme; no new public token.
- **Result bar**: 8 px high, radius 2, centred on the bands, from the left edge to the value.
- **Outline**: the result bar and the forecast bar have a 1 px outline in `--ch-surface` outside
  their 8 px (owner's decision, §10). It separates the bar from the band under it, so the band
  greys stay as on the artboard although the light `loss` bar is below 3:1 against the darker
  bands (about 2.2:1 on the darkest, by hand calculation). The target tick has the same outline
  where it crosses the bands.
- **Forecast**: a hatched bar of the same height from the value to the forecast, in the bar's
  tone, with the library's hatch pattern and outline (as the over-plan bar of `ComparisonBars`).
  Drawn only when the forecast is greater than the value; otherwise the forecast appears in the
  texts only.
- **Target tick**: 3 px wide, 28 px high (4 px beyond the bands on both sides), radius 1,
  `--ch-ink`, on top of the bar.
- Parts: root `bullet`; `bullet-band` (with `data-ch-level` 1–3, 1 = worst), `bullet-bar`,
  `bullet-forecast`, `bullet-target`.

### Status and tone

- A row with a target is **met** or **missed**. The figure compared with the target is the
  forecast when the row has one, else the value. `good: 'up'`: met when the figure ≥ target;
  `good: 'down'`: met when the figure ≤ target.
- Bar tone: `loss` when the row is missed and has no forecast; otherwise `accent`. (A row with
  a forecast is not finished, so its bar and hatch stay accent; the artboard's fourth row.)
- Text tone of the result and the difference: the `loss` text tone when missed, ink otherwise.
  There is no `gain` tone: meeting a target is the normal state.
- The status is never colour alone: the result and the target are both shown as text, and the
  difference carries a sign (read with `good`). The band name carries the grade, not the
  status: a met row and a missed row can both be "Fair". (Corrected during implementation.)
- A row without a target has an accent bar, ink texts, no tick and no difference.

### Texts

- Left column: the label (15 px, as other row charts) and under it, muted, "target 32%" (the
  existing `target` message) when the row has a target.
- Right column, when `showValues`: the headline figure, strong, right-aligned, and under it,
  muted or in the status tone, the signed difference from the target. The headline is the
  forecast when the row has one, else the value. With a forecast the second line reads
  "−$160k forecast" (new message with a `{delta}` placeholder).
- The difference is formatted with the row's format, signed. When the row's format is the
  `percent` preset, the difference uses the `pts` preset unchanged, with the same digits
  ("+4 pts"; the artboard's "+4 pt" is not copied). All figures are printed as the library's
  presets print them ("$2M", "-$160K"), not as the artboard's hand-written strings; examples
  set `digits` where they want "36%" rather than "36.0%".
- Labels longer than the label column are cut with an ellipsis and carry the full text in a
  `<title>`, as `RowLabels` does.

### Layout

- Columns: label column `labelWidth`, the bands in the plot, value column `valueWidth`. Row
  pitch `rowHeight`.
- Stacked ('auto' when the plot would be narrower than 120 px, as `ComparisonBars`): the label
  and the headline figure on one line above the bands, the target text and the difference on a
  second line, the bands across the full width. The row is as much taller as the two text lines
  need; the tick's 4 px overhang must not touch the text.
- Height: rows × row pitch, plus the key. `height` overrides, as in `ComparisonBars`.
- Thin dividers between rows are not drawn (the artboard has none).

### Key

Under the rows, wrapping on a narrow chart: one swatch per band shade in use with its name
("Poor", "Fair", "Good"; with two bands the first and the last name), then "Target" with a small
ink tick, then "Forecast" with a hatched accent swatch. Only the items the data uses are listed;
with neither bands nor a forecast there is no key. Whether it is the library's `Legend` under
the SVG or drawn inside it (as `GanttChart`'s key) is the builder's choice; a tick marker for
`Legend` may be added as an additive `LegendShape` if that is the simpler route.

### Empty state

No rows: the empty state of `<Chart>`, as `ComparisonBars`.

## 5. Interaction and accessibility

- `<Chart>` semantics as `ComparisonBars`: `role="application"`, one point per row (the result
  bar; a row whose value is missing is not a point), Up/Down between rows, Enter/Space call
  `onSelect`, Escape dismisses.
- Accessible text of a row, built from the parts the row has, comma-separated: label, value,
  "target 32%", "forecast $1.84M", the signed difference, the name of the band the compared
  figure falls in. Example: "Gross margin, 36%, target 32%, +4 pt, Good".
- Tooltip: the library's pill with segments: label, value, target, forecast (when present), the
  difference in the status tone.
- Hidden data table: Item, Value, Target (when any row has one), Forecast (when any row has
  one), Difference, Range (the band name; when any row has bands).
- Hover and focus: the active row is highlighted as in `ComparisonBars`; other rows are not
  dimmed.
- Forced colors: bands keep their extent through a border; the bar, the hatch and the tick use
  system colours so the tick stays visible across the bar.
- Contrast: the bar meets 3:1 against its surface-coloured outline (its adjacent colour) in
  both themes, in both tones; the tick is measured the same way, against its own outline (ink
  on the accent bar is about 1.6:1 in the light theme, so it cannot meet 3:1 against the bar). The bar is not
  required to meet 3:1 against the band fill itself; if the e2e contrast gate samples the band
  instead of the outline, the gate's bullet check is written to compare the bar with the
  outline. The band shades in the dark theme are tuned so the three grades stay distinct. The lightest band must stay visible against the surface (a 1 px grid-coloured border
  if the fill alone is not enough, as the artboard's legend swatch).
- Reflow: at 320 CSS px the chart is stacked and nothing scrolls sideways.
- Motion: the bars use the library's standard entry animation, as in `ComparisonBars`; it is
  off under reduced motion. (Corrected during implementation: the draft said "no animation".)

`ChartMessages` gains what the texts above need and nothing else. Expected: `forecast`
("forecast {value}"), `deltaForecast` ("{delta} forecast"), `rangePoor`, `rangeFair`,
`rangeGood`, `legendTarget` ("Target"), `legendForecast` ("Forecast"), `headerTarget`,
`headerForecast`. `target`, `headerItem`, `headerValue`, `headerDifference`, `headerRange`
exist. The builder may adjust names to the file's conventions and reuse existing keys with the
same text.

## 6. Dev warnings

- A missing or non-numeric value (`bullet-value`): the row keeps its label and bands, draws no
  bar and no difference.
- `ranges` that are not ascending, not finite, or more than three (`bullet-ranges`): the row is
  drawn with one track band.
- A value, target or forecast outside an explicit `min`/`max` (`bullet-domain`).
- `max` not greater than `min` (`bullet-domain`).
- `rangeLabels` shorter than the largest number of bands (`bullet-range-labels`): the defaults
  fill in.
- Repeated ids, as every chart with `id`.

## 7. Tests and gates

- Unit, geometry (a pure helper, internal): fractions for value, target, forecast and band
  ends; default `max` with and without ranges; clamping; `min` other than 0; degenerate scale.
- Unit, component: rows from flat data; per-row formats and the `pts` difference; met and
  missed for both `good` directions, chart-wide and per row; bar and text tones; forecast row
  (headline, hatch, accent bar, "forecast" suffix); forecast not above the value (no hatch);
  no target; no ranges (track); one, two and three bands and their shade order for both
  directions; `rangeLabels`; key content for each combination and `legend={false}`;
  `showValues={false}`; columns and stacked layout and the 'auto' threshold; accessible text;
  tooltip segments, `tooltip={false}` and a function; data table columns; keyboard; controlled
  `activeId`; every warning of §6; empty state; SSR and hydration.
- Storybook stories (`light` and `dark`: the artboard; `plain`: values and targets only;
  `costs`: `good: 'down'`; `forecast`; `narrow`: stacked) with e2e gates: screenshots darwin +
  linux, axe, contrast, reflow at 320 CSS px, forced colors, keyboard.
- New size-limit entry `BulletChart` ≤ 15 KB gzip; `check:treeshake` fixture; other entries stay
  within their limits.
- `api:update`: the report gains `BulletChart`, `BulletChartProps` and the new `ChartMessages`
  keys (and a `LegendShape` member if the key needs one), nothing else.
- `react/messages-literals.test.ts` stays green.
- Changeset: `minor`.

## 8. Docs

- Page `bullet-chart` (fixture, `navigation.json` after ComparisonBars, `PropsTable`), examples
  under `examples/bullet-chart/`: the artboard (`operating-targets`, first, eager), costs with
  `good: 'down'`, a forecast row, values and targets without bands. Examples are rscSafe (field
  names, format presets per row as data).
- A `chart-index` tile with a new thumb `bullet` (two or three rows of bands, a bar and a tick)
  after ComparisonBars, and an entry in `home.json`; the heading becomes "Twenty charts, one
  grammar". With 21 tiles the last row of the 4-column grid has one tile; this is accepted
  (author's call, §10). The home baselines are refreshed on both platforms.
- Card heights by the rules in `CLAUDE.md`: measure each example at 375 and 1280 px and set the
  block `height` and `NARROW_CHART_HEIGHTS` where the chart is higher than the default panel.
- Example titles must not contain the first example's title (`themeSuite` matches without
  `exact`). Sample data is fictional and in English (the artboard's data qualifies).
- `CLAUDE.md` and `PROGRESS.md` updated as for the previous charts (page count, API coverage,
  the `tabTo` limit if the longer sidebar needs it).

## 9. Out of scope

A vertical bullet, several results or several targets per row, a comparison marker for the
previous period, more than three bands, tick labels or an axis per row, bars anchored at zero
inside a scale with a negative `min`, animated transitions, a `gain` tone for met rows.

## 10. Decisions

Owner (2026-12-03, in conversation):

1. **Next chart:** BulletChart instead of CandlestickChart, as the artboard shows it.
2. **Rendering:** a new SVG component built like `ComparisonBars` (approach 1).
3. **Scope:** a row is a name, a result, a target as a vertical tick and up to three grey bands;
   a result below target gets the `loss` tone; "good" direction and format are set per row; an
   optional forecast as a hatched extension of the bar; a key under the chart (bands, Target,
   Forecast).
4. **Out of scope:** a vertical layout and more than one result per row.
5. **Contrast of the bar on the bands** (after the builder check): a surface-coloured outline
   around the bar; the band greys stay as on the artboard.

Author's calls (for the owner to check on approval):

- The prop names and defaults of §3; chart-wide `format`/`good` with `rowFormat`/`rowGood`
  accessors; no `tolerance`.
- `ranges` as band ends with the last one closing the scale; the default `max` rule; clamping
  with a warning.
- A track band for rows without `ranges`.
- With `good: 'down'` the shades are reversed (dark is always the worst band).
- A forecast row keeps an accent bar; its headline figure is the forecast and the difference
  reads "… forecast"; the hatch is drawn only when the forecast is above the value.
- No `gain` tone for met rows; the difference in `pts` for percent rows, printed by the
  existing preset ("+4 pts"), and all figures as the presets print them.
- The last band extends to the end of the scale; a figure on a band end is in the better band.
- No dividers; the key lists only what the data uses.
- Band shades as private properties tuned per theme, no new public token.
- The message keys; version 1.9.0 with this chart alone.
- 21 tiles in the chart index leave one tile in the last row at four columns.

Decided during implementation (2026-12-03, by the author; reported to the owner):

- A row with a single band is not graded: no band name, no key swatch, as a row without
  `ranges`. Grading needs two or three bands.
- The key lists "Forecast" only when some row draws a hatch (a forecast above its value); the
  data table, the tooltip and the accessible text show every forecast.
- The key is drawn inside the chart's SVG, as `GanttChart`'s, so its wrapped height is part of
  the width-based layout and the server render matches the first client render.
- `valueWidth` without a value fits the widest right-hand text (at least 96 px), because
  "−$160K forecast" is wider than 96 px and overlapped the bands; an explicit value is used as
  given.
- Dark-theme band mixes are 60%, 38%, 20% (the light numbers read as one grey on the dark
  surface).
- The tick's contrast is measured against its surface outline, like the bar's.
- The bars keep the library's entry animation (off under reduced motion).
- `ComparisonBars` and `BulletChart` share their column and stacked layout in the internal
  `row-layout.ts`.
- From the final review: figures are formatted only when finite (a function `format` no longer
  prints "NaN"); the data table's Difference column appears only when some row has a target;
  the default `max` without ranges is `min + (largest − min) × 1.1` (10% headroom measured
  from `min`, the same as "× 1.1" when `min` is 0); a hatch of zero width is not drawn and not
  listed in the key; the outline and the hatch animate in with the bar.
