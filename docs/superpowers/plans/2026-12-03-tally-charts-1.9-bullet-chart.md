# BulletChart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `BulletChart` (rows of a result against a target, each on its own scale, over up to three grey bands, with an optional hatched forecast) to `tally-charts` as an additive 1.9.0 change, with stories, e2e gates and a docs page.

**Architecture:** A pure module `src/react/charts/bullet-geometry.ts` turns one row's numbers into fractions of the row's scale, bands, status and difference; it knows nothing of React. `src/react/charts/BulletChart.tsx` is a high-level chart on the internal `FittedChart` / `layoutFor`, built like `ComparisonBars.tsx`: a band scale on y, an x scale with the fixed domain `[0, 1]` (every row is drawn by its fraction), `RowLabels` for the text columns, one internal mark for bands, bar, forecast and tick, one point per row.

**Tech Stack:** React 18/19, TypeScript, vitest + Testing Library, Storybook + Playwright, Next.js docs app, changesets, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-03-tally-charts-1.9-bullet-chart-design.md` (read it first; §3 is the exact props type, copy it verbatim; where a prop exists on `ComparisonBars` with the same meaning, copy that prop's TSDoc). The artboard is `project/Bullet.dc.html` of the canvas named in the spec; where it differs from the spec, the spec wins. `ComparisonBars.tsx` is the model for the component; `GanttChart` (commit `ea81528`, `git show --stat ea81528`) is the model for which files a new chart touches.

## Global Constraints

- Read `CLAUDE.md` before starting; its commands and conventions apply.
- Implementers do not commit, branch, stash or push: the orchestrator commits after each task. The untracked `cha.png` in the repo root is not yours: leave it. Do not leave timers, monitors, servers or background processes running after you reply.
- Additive only: `api:update` may add `BulletChart`, `BulletChartProps`, the new `ChartMessages` keys and, only if the key needs it, one `LegendShape` member; nothing else. Existing charts and marks keep their public behaviour (their tests pass unedited).
- No new user-visible English strings in `src/react/` outside `react/messages.ts`. New keys and fallbacks (constant names follow the file's style), read as `messages.forecast ?? FORECAST` etc.:
  - `forecast` "forecast {value}"; `deltaForecast` "{delta} forecast"
  - `rangePoor` "Poor", `rangeFair` "Fair", `rangeGood` "Good"
  - `legendTarget` "Target", `legendForecast` "Forecast"; `headerTarget` "Target", `headerForecast` "Forecast"
  - Existing and reused: `target` ("target {value}"), `headerItem`, `headerValue`, `headerDifference`, `headerRange`, `noData`. If a key with the same English text already exists, reuse it instead of adding one.
- New top-level `createWarner()` / `createContext()` / `memo()` in src are marked `/* @__PURE__ */`; constants are literals. Dev warnings must strip in production (`check:dev-strip`): no destructuring inside `if (DEV && …)`.
- Defaults: `format` 'number', `good` 'up', `layout` 'auto', `rowHeight` 60, `labelWidth` 160, `valueWidth` 96, `showValues` true, `legend` true, `dataTable` true, `tooltip` true. Chart margins: left `labelWidth`, right `valueWidth` (0 without `showValues`), top and bottom 0, all 0 when stacked; a user `margin` overrides as in `ComparisonBars`.
- Sizes (px): band 20 high, centred in the row; bar and forecast 8 high, radius 2; tick 3 wide, 28 high, radius 1; a 1 px `--ch-surface` outline outside the bar, the forecast and the tick; stacked when the plot would be narrower than 120.
- Band shades: three private custom properties in `theme.css` (`--_ch-bullet-band-1` … `-3`, 1 = worst = darkest), `color-mix` of `--ch-neutral` into `--ch-surface`: light 44%, 27%, 13%; dark starts from the same numbers and is tuned until the three grades are distinct in the dark screenshot. No new public `--ch-*` token.
- Formats: a row's formatter is `create(rowFormat ?? format)`. The difference is that format signed; when the row's format is the preset `'percent'` or `{ preset: 'percent', digits }`, the difference is `{ preset: 'pts', digits }` signed. Tests take expected strings from the formatters (`createFormatter` / `useFormat().create`), not from hand-written literals.
- Point id: `id` accessor or the data index. React keys use the data index.
- Sample data in tests, stories and docs is fictional and in English. Always spell "glokki".
- After any change in `packages/tally-charts/src` run `pnpm build` before `api:check`, `check:dts`, `check:treeshake`, `size` and anything in `apps/docs`.
- Size: `BulletChart` entry ≤ 15 KB gzip; every other entry stays within its limit. If an entry goes over after honest work, do not contort the code: report the measured number and what drives it.
- Hydration tests render the server markup before installing the `console.error` spy.
- Builds and e2e runs share `dist` and ports 6007 / 3100: never run two at once.

Shared test data ("targets", 4 rows, in this order; `label="name" value="value" target="target" ranges="ranges" forecast="forecast" rowFormat="format"`):

| name | value | target | ranges | forecast | format |
| --- | --- | --- | --- | --- | --- |
| Gross margin | 36 | 32 | [20, 32, 50] | — | `{ preset: 'percent', digits: 0 }` |
| On-time completion | 84 | 90 | [70, 90, 100] | — | `{ preset: 'percent', digits: 0 }` |
| Crew utilization | 78 | 75 | [60, 80, 100] | — | `{ preset: 'percent', digits: 0 }` |
| Revenue, full year | 1520000 | 2000000 | [1200000, 1800000, 2400000] | 1840000 | `'currency-compact'` |

With `good: 'up'`: rows 1 and 3 are met, rows 2 and 4 missed. Bar tones: accent, loss, accent, accent (row 4 has a forecast). Differences: +4 pts, −6 pts, +3 pts, −160,000 "forecast". Bands of the compared figure: Good (36 in 32–50), Fair (84 in 70–90), Fair (78 in 60–80), Good (1.84M in 1.8–2.4M). Gross margin's target 32 sits on a band end. Fractions: Gross margin value 0.72, target 0.64, band ends 0.4 / 0.64 / 1; Revenue value 1.52/2.4, forecast 1.84/2.4, target 2/2.4. Component tests set `width={640}` unless they say otherwise and compute expected x positions from the fractions and the plot width.

## Review Focus

1. **Rows that cannot be drawn**: a null, `NaN` or string value. The row keeps its label, target text and bands, draws no bar, is not a point, warns `bullet-value` once, has a table row with empty cells, and no `NaN` reaches an attribute.
2. **Scale edges**: a value above the last range with no `max` (the scale grows, the last band extends to the end); a value above an explicit `max` (drawn at the edge, `bullet-domain`); a negative value with `min` 0 (zero-width bar, no negative width); `min` other than 0; `max` ≤ `min` (texts only, `bullet-domain`); a value of exactly 0.
3. **Ranges input**: `[50, 20]`, `[20, NaN]`, four numbers, an empty array, `undefined` on some rows and arrays on others, a single number. Invalid ones fall back to the track with `bullet-ranges` once; the key lists only shades some row uses.
4. **Boundaries and direction**: a figure exactly on a band end and exactly on the target, for `good` 'up' and 'down'; `rowGood` on one row overriding `good`; with 'down' the darkest band is the last.
5. **Forecast**: lower than or equal to the value (no hatch, still the headline and the compared figure); beyond the scale end; a forecast without a target (no difference, no status); `forecast` set on the chart but missing on every row (no key item, no table column).
6. **Layout**: server and first client render agree at `initialWidth`; a measured narrow width stacks without a hydration error; `layout="columns"` at 200 px draws no negative width; a 60 px wide chart draws no `NaN`; a 40-character label is cut and keeps a `<title>`; a single row; an empty `data`.
7. **Stable registration**: re-rendering with the same props registers the same points (no render loop), with inline accessor functions.
8. **Locale**: under `locale="pl-PL"` every figure and the difference follow the locale.

Each is pinned by a test in the task that owns the code (Tasks 1–3; the 320 px reflow part in Task 5).

---

### Task 1: Bullet geometry

**Files:**
- Create: `packages/tally-charts/src/react/charts/bullet-geometry.ts`, `bullet-geometry.test.ts`

**Interfaces — Produces:**

```ts
export type BulletLevel = 1 | 2 | 3 // 1 = worst = darkest
export interface BulletInput {
  value: number            // NaN when missing
  target: number           // NaN when missing
  forecast: number         // NaN when missing
  ranges: readonly number[] | undefined
  min: number | undefined
  max: number | undefined
  good: 'up' | 'down'
}
export interface BulletBand { from: number; to: number; level: BulletLevel } // fractions 0–1, left to right
export interface BulletGeometry {
  min: number
  max: number
  /** false when max <= min: draw texts only. */
  drawable: boolean
  /** Fractions 0–1, clamped; NaN when the number is missing. */
  value: number
  target: number
  /** End of the hatch; NaN unless the forecast is finite and greater than the value. */
  forecastEnd: number
  bands: BulletBand[]
  /** false when `ranges` was given and is invalid (the bands are then one track). */
  rangesValid: boolean
  /** true when a figure lies outside an explicit min or max. */
  outside: boolean
  /** The figure held against the target: the forecast when finite, else the value. */
  compared: number
  status: 'met' | 'missed' | 'none' // 'none' without a finite target or compared figure
  /** compared - target; NaN when status is 'none'. */
  delta: number
  /** Level of the band the compared figure is in; undefined on a track or when it is NaN. */
  level: BulletLevel | undefined
}
export function bulletGeometry(input: BulletInput): BulletGeometry
/** Shade of each band, left to right: [3], [1, 3], [1, 2, 3] for 'up'; reversed for 'down'. */
export function bandLevels(count: 1 | 2 | 3, good: 'up' | 'down'): BulletLevel[]
```

Rules the signature does not fix (spec §4): valid ranges are 1–3 finite, strictly ascending numbers, all greater than `min`. Default `max` = last range, else `1.1 ×` the largest finite figure (when that is ≤ `min`, `min + 1`); a default `max` grows to the largest finite figure. The last band's `to` is always 1. Track = one band `{0, 1, level 3}`. A figure on a band end is in the better band; beyond either end, the nearest band. `status`: 'up' met when compared ≥ target, 'down' when ≤.

- [ ] **Step 1: Write the failing tests** in `bullet-geometry.test.ts`, one `it` per line:
  - the four "targets" rows give the fractions, statuses, deltas and levels of the table above (`toBeCloseTo`)
  - `bandLevels` for counts 1, 2, 3 × both directions
  - no ranges, no max, value 40, target 50 → `max` 55, track, `level` undefined
  - value 60 with ranges `[20, 32, 50]` and no max → `max` 60, last band `to` 1, band ends 20/60 and 32/60, `level` 3
  - explicit `max: 50`, value 60 → `value` 1, `outside` true; explicit `min: 10`, value 5 → `value` 0, `outside` true
  - `min: 50, max: 50` → `drawable` false; all figures NaN → `drawable` true with `max` = `min + 1`, `value` NaN, status 'none'
  - value 32, target 32, ranges `[20, 32, 50]`: with 'up' → level 3 and 'met'; with 'down' (levels 3, 2, 1) → level 2, the better of the two bands that meet at 32, and 'met'
  - 'down' with ranges `[20, 32, 50]`, value 40, target 32 → 'missed', level 1
  - ranges `[50, 20]`, `[20, NaN]`, `[1, 2, 3, 4]`, `[]`, `[0]` with `min` 0 → `rangesValid` false, one track; `ranges: undefined` → `rangesValid` true
  - forecast ≤ value → `forecastEnd` NaN but `compared` is the forecast; forecast beyond explicit max → `forecastEnd` 1
  - negative value with `min` 0 → `value` 0, no negative fraction anywhere
- [ ] **Step 2:** `pnpm --filter tally-charts exec vitest run src/react/charts/bullet-geometry.test.ts` → FAILS (module missing).
- [ ] **Step 3:** Implement the module.
- [ ] **Step 4:** Same command → PASS; `pnpm lint && pnpm typecheck` → PASS.

### Task 2: BulletChart rows, marks, texts and layout

**Files:**
- Create: `packages/tally-charts/src/react/charts/BulletChart.tsx`, `BulletChart.test.tsx`
- Modify: `packages/tally-charts/src/theme/theme.css` (parts `bullet-band`, `bullet-bar`, `bullet-forecast`, `bullet-target`, the three private band properties per theme, forced colors) and the tests that enumerate parts or selectors (`theme/surface.test.ts`, `theme/theme.test.ts`)
- Modify: `packages/tally-charts/src/react/messages.ts` (+ `messages.test.tsx`): `forecast`, `deltaForecast`, `rangePoor`, `rangeFair`, `rangeGood`

**Interfaces:**
- Consumes: `bulletGeometry`, `bandLevels`, `BulletGeometry` (Task 1).
- Produces: `export function BulletChart<D>(props: BulletChartProps<D>)` and `export type BulletChartProps<D>` (spec §3 verbatim). Internal row type used by Task 3:

```ts
interface BulletRow<D> {
  key: string; rowId: Id; datum: D; index: number
  label: string
  geometry: BulletGeometry
  barTone: 'accent' | 'loss'       // loss only when missed and no finite forecast
  textTone: Tone | undefined       // 'loss' when missed
  valueText: string                // formatted value, '' when missing
  targetText: string               // "target 32%", '' without a target
  forecastText: string             // formatted forecast, '' without one
  headline: string                 // forecastText || valueText
  deltaText: string                // "+4 pts" or "-$160K forecast", '' when status is 'none'
  rangeName: string                // band name of the compared figure, '' on a track
}
```

Decisions: the root carries `data-ch-part="bullet"` (through the chart's `className`/part mechanism other charts use). Rows go through `FittedChart` with `x={{ domain: [0, 1] }}` and `y={{ type: 'band', field: 'key', padding: 0 }}`. Bands, forecast and tick are drawn by one internal component from `useChartContext`; the result bar goes through `<Bars>` (so it is the point) on a row field holding the fraction, with `tone` per row and `interactive` as `ComparisonBars` uses it; rows with a missing value are filtered out of that layer. The outline is a `--ch-surface` stroke with `paint-order: stroke` (or an underlying rect 1 px larger) so the bar keeps its 8 px. Left column: `RowLabels` with `text="label"`, `subtext="targetText"`. Right column: `RowLabels side="right"` with `text="headline"` (strong weight through a `data-ch-part` rule), `subtext="deltaText"`, `tone` from `textTone`. `rangeName` by level: 1 → `rangeLabels[0]`, 2 → `rangeLabels[1]`, 3 → the last of `rangeLabels`; missing entries fall back to the messages. Stacked layout: as `ComparisonBars` (`resolveLayout`, `STACK_TEXT` 26, `STACK_SUBTEXT` 18 when any row has a target or `showValues`), bands lowered by half the text space, plus 4 px so the tick clears the text. Height in `layoutFor`: rows × pitch + margins (the key is added in Task 3).

- [ ] **Step 1: Write the failing tests** (`BulletChart.test.tsx`, "targets" data, `width={640}`):
  - four rows; each has `bullet-band` rects with `data-ch-level` `1,2,3`, x and width equal to fraction × plot width (plot = 640 − 160 − 96), height 20
  - bars: widths from `geometry.value`, height 8, tones accent / loss / accent / accent
  - one `bullet-forecast` on row 4 from the value fraction to the forecast fraction with the hatch fill; none elsewhere
  - `bullet-target` on every row, 3 × 28, centred on the target fraction
  - texts: labels; "target 32%" etc. from the formatter; headlines (row 4 is the forecast); differences, row 4 ending " forecast"; rows 2 and 4 texts have `data-ch-tone="loss"`, rows 1 and 3 none
  - `good="down"` flips statuses and band levels (`3,2,1`); `rowGood` on one row overrides
  - a row without `target`: no tick, no target text, no difference, accent bar
  - no `ranges` prop: one band per row, `data-ch-level="3"`, full plot width
  - two ranges → levels `1,3`; one → `3`
  - `showValues={false}`: no right column, plot ends at the chart edge
  - `layout="stacked"` and 'auto' at `width={300}`: bands start at x 0 and span the width, label above; 'auto' at 640 is columns; `layout="columns"` at 200: no negative width
  - Review Focus 1, 2 and 3 (warnings by code, spied `console.warn`, once per chart), 4 and 5 as listed there; a 60 px chart has no `NaN` or negative attribute (scan every attribute of every element)
  - a 40-character label is cut and has a `<title>`; `locale="pl-PL"` through `ChartsProvider` changes the texts to the pl formatter's output
  - empty `data` → the chart's empty state
- [ ] **Step 2:** `pnpm --filter tally-charts exec vitest run src/react/charts/BulletChart.test.tsx` → FAILS.
- [ ] **Step 3:** Implement the component, the CSS and the messages.
- [ ] **Step 4:** `pnpm --filter tally-charts test` → PASS (all files, including the theme and messages tests); `pnpm lint && pnpm typecheck` → PASS.

### Task 3: Key, points, tooltip, accessible text, data table, SSR

**Files:**
- Modify: `BulletChart.tsx`, `BulletChart.test.tsx`, `theme.css` (+ theme tests) for the key and the active row
- Modify: `packages/tally-charts/src/react/messages.ts` (+ its tests): `legendTarget`, `legendForecast`, `headerTarget`, `headerForecast`
- Modify: `packages/tally-charts/test/fixtures.tsx` (fixture `OperatingTargets`: the "targets" data with all accessors; import the component from its source file until Task 4 exports it), `src/ssr.node.test.tsx` and the other files that list fixtures (find them with `grep -rn RemodelSchedule packages/tally-charts`)
- Modify, only if the key uses the library's `Legend` and needs a tick: `src/react/ui/Legend.tsx` (+ test, CSS)

**Interfaces — Consumes:** `BulletRow<D>` (Task 2).

Decisions: the key sits under the rows; choose `Legend` under the SVG or a drawn key inside it (as `GanttChart`'s `gantt-key`), whichever keeps the hydration and height rules simple, and keep the choice in one function. Items, in order: one per band level that any row uses (name by level, as `rangeName`), "Target" when any row has a target and the key is otherwise shown, "Forecast" when any row has a finite forecast. No bands (all tracks) and no forecast → no key. Accessible text of a row: the non-empty parts of `[label, valueText, targetText, "forecast " + forecastText, delta without the "forecast" suffix, rangeName]` joined with ", ". Tooltip segments: label, value, target text, forecast text (when present), the difference with `textTone`. Data table columns as spec §5, the optional ones only when some row has the figure; `withTableOptions` as `ComparisonBars`. Active row: whatever `<Bars>` gives `ComparisonBars`, no dimming.

- [ ] **Step 1: Write the failing tests:**
  - key content for: "targets" (Poor, Fair, Good, Target, Forecast), no forecast, two bands (Poor, Good), no ranges and no forecast (no key), `legend={false}`, custom `rangeLabels`, `rangeLabels` too short (`bullet-range-labels`, defaults fill in)
  - the chart's height grows by the key and the server render at `initialWidth` equals the first client render
  - accessible text: "Gross margin, 36%, target 32%, +4 pts, Good" (strings from the formatters) and the forecast row's; a row with a missing value is not a point
  - keyboard: Up/Down move between rows, Enter and Space call `onSelect(id, …)`, Escape clears; controlled `activeId`; `onActiveChange`
  - tooltip segments for a met row, a missed row (difference in loss tone) and the forecast row; `tooltip={false}`; a function
  - data table: headers and cells for "targets"; without any forecast there is no Forecast column; without ranges no Range column; `dataTable={false}`; a row with a missing value has empty cells
  - Review Focus 6 (hydration at a narrow measured width without a `console.error`) and 7 (a render counter or `onActiveChange` spy shows no loop with inline accessors)
- [ ] **Step 2:** `pnpm --filter tally-charts exec vitest run src/react/charts/BulletChart.test.tsx src/ssr.node.test.tsx` → FAILS.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `pnpm --filter tally-charts test` → PASS; `pnpm lint && pnpm typecheck` → PASS.

### Task 4: Public export and package gates

**Files:**
- Modify: `packages/tally-charts/src/index.ts` (export `BulletChart`, `BulletChartProps`), `src/index.test.ts`, `.size-limit.js` (entry `BulletChart`, limit `15 KB`, after `ComparisonBars`), `test/fixtures.tsx` (the fixture imports like the others), the `check:treeshake` fixture list if it is not derived from `.size-limit.js`
- Modify: `packages/tally-charts/api/*` via `api:update`
- Create: `.changeset/bullet-chart.md` (`'tally-charts': minor`; short paragraphs for library users: what the chart shows, a scale per row, target tick, bands and their names, `good` and `rowGood`, per-row formats, the forecast, the key, the stacked layout in a narrow chart, the new `ChartMessages` keys, how it differs from `ComparisonBars`; a short usage snippet. Every sentence must be true of the code.)
- `git show ea81528 --stat -- packages/tally-charts .changeset` shows how `GanttChart` did these steps.

- [ ] **Step 1:** Add the exports to `index.test.ts` → `pnpm --filter tally-charts exec vitest run src/index.test.ts` FAILS.
- [ ] **Step 2:** Export, add the size entry, write the changeset.
- [ ] **Step 3:** `pnpm build && pnpm --filter tally-charts api:update`, then inspect `git diff packages/tally-charts/api/tally-charts.api.md`: only the additions the Global Constraints allow.
- [ ] **Step 4:** All green: `pnpm --filter tally-charts test`, `api:check`, `pnpm size`, `check:dev-strip`, `check:dts`, `check:treeshake`, `pnpm lint`, `pnpm typecheck`, `pnpm test:scripts`. Report the measured size of `BulletChart` and of any entry within 200 B of its limit.

### Task 5: Storybook stories and e2e gates

**Files** (`git show --stat ea81528 -- apps/storybook` lists how `GanttChart` did it; mirror it, `touch.spec.ts` included):
- Create: `apps/storybook/stories/BulletChart.stories.tsx` (title `Charts/BulletChart`)
- Modify: `apps/storybook/e2e/stories.ts` (story list, and `THEMELESS` for every story without a `theme` parameter), `stories.spec.ts` (keyboard test asserting exact announcements with `toHaveText`), `contrast.spec.ts` (the bar is compared with its surface outline, not with the band under it; the tick with the bar and the bands; an explicit, non-vacuous check that counts what it measured), `forced-colors.spec.ts` (dedicated test: bands keep a visible border, the bar and the tick have system colours that differ from the canvas and from each other, the hatch keeps a pattern), `touch.spec.ts` (tap a row)
- Create: baselines under `apps/storybook/e2e/__screenshots__/{darwin,linux}`

Stories (ids `charts-bulletchart--<name>`): `light`, `dark` ("targets"), `plain` (themeless: label, value, target only, five rows on one format), `costs` (`good="down"`, hours and currency rows, one over target), `forecast` (three rows with forecasts, one of them below its value), `narrow` ("targets" in a 360 px wide container, stacked).

- [ ] **Step 1:** Write the stories; add them to the e2e lists and write the dedicated tests.
- [ ] **Step 2:** `lsof -i :6007` is empty, then `pnpm build && pnpm test:e2e` → the new stories fail only for missing baselines; axe, contrast, reflow at 320 px, forced colors and keyboard pass. If a gate fails and the cause is in `packages/tally-charts/src`, stop and report BLOCKED with the output and diagnosis; do not weaken a gate or change story data to dodge it.
- [ ] **Step 3:** Darwin baselines: `pnpm --filter storybook-app exec playwright test --update-snapshots=all`; `git status` shows only new `charts-bulletchart--*.png`. Open the light, dark, narrow and costs images and compare with the artboard and the spec: three grades of grey clearly distinct in both themes, darkest on the left (on the right in `costs`), the bar with a thin surface outline on every band, the loss bar on the missed row, the hatched forecast with its outline, the tick above the bar and 4 px beyond the bands, the two text lines on each side with nothing clipped or overlapping, the key under the rows, the stacked rows in `narrow`.
- [ ] **Step 4:** Linux baselines: the docker command from the comment above the `e2e` job in `.github/workflows/ci.yml`. If docker is not available, stop and report it.
- [ ] **Step 5:** `pnpm test:e2e` → PASS, and a compare-only docker run.

### Task 6: Docs page

**Files:** as the `GanttChart` page did it (`git show --stat ea81528 -- apps/docs docs/a11y.md CLAUDE.md PROGRESS.md` lists every file):
- Create: `apps/docs/examples/bullet-chart/{operating-targets,costs,forecast,plain}.tsx` (the "targets" data titled "Operating targets, Q3"; cost rows with `good="down"`; rows with forecasts; label, value and target only; all rscSafe: field names, formats as data, no functions; no title contains "Operating targets"), `apps/docs/content/bullet-chart.json` (model on `comparison-bars.json` and `gantt-chart.json`; every behavioural sentence checked against `BulletChart.tsx`: what a row is, the scale per row and how `max` is chosen, the target tick and "equal meets the target", bands, their names and which band a figure on a band end is in, `good` / `rowGood` and the reversed shades, per-row formats and the `pts` difference, the forecast and when the hatch is drawn, the key and when it appears, the stacked layout, skipped and clamped rows, keyboard and tooltip content, the `ChartMessages` fallbacks, when to use `ComparisonBars` instead, what is not built in), `apps/docs/e2e/bullet-chart.spec.ts`
- Modify: `content/navigation.json` (after ComparisonBars), `blocks/chart-thumbs.tsx` (thumb `bullet`: three rows, each a band in two greys, a bar and a tick; classes `ct-*` from `globals.css`), `content/home.json` (tile after ComparisonBars; heading "Twenty charts, one grammar"), tests that count pages, slugs, tiles or symbols, block `height` and `NARROW_CHART_HEIGHTS` measured at 375 and 1280 px as `e2e/lazy-mount.spec.ts` requires, the messages docs page if it lists `ChartMessages` keys, `tabTo`'s Tab limit in `e2e/support.ts` if the sidebar outgrows it
- Modify: `docs/a11y.md` (announcement rows quoting the Storybook keyboard test's exact strings; a note that the signed difference and the band name, not colour alone, carry met / missed), `CLAUDE.md` (counts that changed: 34 pages, coverage, tile count and the one-tile last row; a short `bullet-chart` page note like the other chart pages), `PROGRESS.md` (section "BulletChart 1.9 (2026-12-03)": what shipped, measured sizes, test counts from your own final runs, open items; do not touch ⛔ maintainer gates)
- Modify: home baselines under `apps/docs/e2e/__screenshots__/{darwin,linux}`

- [ ] **Step 1:** Write the examples, fixture, navigation entry, thumb and e2e spec.
- [ ] **Step 2:** `pnpm build && pnpm --filter docs test && pnpm --filter docs typecheck && pnpm --filter docs check:content` → PASS, coverage full.
- [ ] **Step 3:** `pnpm --filter docs build`, port 3100 free, `pnpm --filter docs test:e2e` → only the home visual baselines differ; fix anything else in `apps/docs`.
- [ ] **Step 4:** Refresh home baselines on darwin (command in CLAUDE.md) and on linux with the docker command above the `docs` job in `ci.yml`. That docker run also rewrites the linux `/docs/line-chart` baselines: if the sidebar's new link changed them, keep them and refresh the darwin ones too; if only the home page changed, restore them with `git checkout -- <those files>`. Then run the docker command in compare mode to confirm all pass. Re-run `pnpm --filter docs test:e2e` → PASS.
- [ ] **Step 5:** Update `docs/a11y.md`, `CLAUDE.md`, `PROGRESS.md`.
