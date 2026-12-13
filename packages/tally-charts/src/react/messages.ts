/**
 * The text the charts speak and show on their own. Strings may hold `{placeholders}`; a key left
 * out of `ChartsProvider messages` keeps its English default.
 */
export interface ChartMessages {
  /** An empty chart, bar or meter. Also the cell text for a missing heatmap value. */
  noData: string
  /** A table cell with nothing in it, read by screen readers next to the dash. */
  noValue: string
  /** Read when a chart takes keyboard focus. An empty string removes the hint. */
  keyboardHint: string
  /** Appended to `keyboardHint`, after one space, when the point can be selected. */
  keyboardHintSelect: string
  /** The live-region position of a point. Placeholders: `{index}`, `{total}`. */
  position: string
  /** A target in a spoken value, such as "40, target 50". Placeholder: `{value}`. */
  target: string
  /** The default text under a Meter's target tick. Placeholder: `{value}`. */
  targetLabel: string
  /** The Now line of a RunwayChart. */
  now: string
  /** The total column and row of a Heatmap, and the end row of a WaterfallChart. */
  total: string
  /** A column header of a chart's hidden data table. A header taken from a string accessor keeps the field name. */
  headerItem: string
  /** A data-table column header. */
  headerValue: string
  /** A data-table column header. */
  headerCategory: string
  /** A data-table column header. */
  headerDate: string
  /** A data-table column header. */
  headerPeriod: string
  /** A data-table column header. */
  headerGroup: string
  /** The data-table column of a RankedBars `meta`. */
  headerRankedDetails: string
  /** A data-table column header. */
  headerColumn: string
  /** A data-table column header. */
  headerChange: string
  /** A data-table column header. */
  headerTotal: string
  /** A data-table column header. */
  headerPlan: string
  /** A data-table column header. */
  headerActual: string
  /** The ComparisonBars data-table column of plan minus actual. */
  headerDifference: string
  /** The data-table column of a LineChart band. */
  headerRange: string
  /** The row name of a Heatmap that has no label. */
  headerRow: string
  /** A RunwayChart or ScatterChart data-table column header. */
  headerName: string
  /** The name of a ScatterChart's x measure when it has no `xLabel` and no field name. */
  headerX: string
  /** As `headerX`, for y. */
  headerY: string
  /** As `headerX`, for `size`. */
  headerSize: string
  /** The step column of a FunnelChart data table. A header taken from a string accessor keeps the field name. */
  headerStep: string
  /** The continue-rate column of a FunnelChart data table. */
  headerContinued: string
  /** After a FunnelChart step's continue rate in the tooltip and announcements, as in "65% of previous step". */
  ofPreviousStep: string
  /** After a FunnelChart step's share of the first step in the tooltip, as in "24% of first step". */
  ofFirstStep: string
  /** The DonutChart slice that sums the smallest parts. */
  other: string
  /** After a DonutChart slice's share in the tooltip and announcements, as in "42% of total". */
  ofTotal: string
  /** The part column of a DonutChart data table. A header taken from a string accessor keeps the field name. */
  headerPart: string
  /** The share column of a DonutChart data table. */
  headerShare: string
  /** The data-table column of a RunwayChart row's `sublabel`. */
  headerRunwayDetail: string
  /** A RunwayChart data-table column header. */
  headerRunsOut: string
  /** A RunwayChart data-table column header. */
  headerResets: string
  /** A RunwayChart data-table column header. */
  headerProjectedAtReset: string
  /** A RunwayChart or GanttChart data-table column header. */
  headerStatus: string
  /** Default status of a RunwayChart row whose source is disconnected. */
  statusDisconnected: string
  /** Default status of a RunwayChart row without a forecast. */
  statusNoForecast: string
  /** Default status line of a RunwayChart row. Placeholder: `{date}`. */
  statusRunsOut: string
  /** Default status line when a RunwayChart row does not run out. Placeholder: `{percent}`. */
  statusAtReset: string
  /** Default status line of a RunwayChart row's reset. Placeholder: `{date}`. */
  statusResets: string
  /** RunwayChart legend. */
  legendProjectedUse: string
  /** RunwayChart legend, after the shades. Placeholder: `{shares}`, the level edges as percentages, such as "25, 50, 75, 100". */
  legendUnderShare: string
  /** RunwayChart legend. */
  legendRunsOut: string
  /** RunwayChart legend. */
  legendLocked: string
  /** RunwayChart legend. */
  legendReset: string
  /** RunwayChart legend. */
  legendNoForecast: string
  /** The change a ComparisonBars row shows when actual is within the tolerance. */
  onPlan: string
  /** A ComparisonBars row read aloud. Placeholders: `{label}`, `{plan}`, `{actual}`, `{delta}`. */
  planActual: string
  /** A WaterfallChart step read aloud. Placeholders: `{label}`, `{text}`, `{total}`. */
  waterfallStep: string
  /** What a screen reader calls an interactive chart (`aria-roledescription`). */
  chartRole: string
  /** The label of the running total in a WaterfallChart tooltip. */
  runningTotalLabel: string
  /** The first line of a WaffleColumns callout. */
  peak: string
  /** The default Heatmap legend label when there are no breaks. */
  binAll: string
  /** The lowest Heatmap legend bin. Placeholder: `{value}`. */
  binUnder: string
  /** A middle Heatmap legend bin. Placeholders: `{from}`, `{to}`. */
  binRange: string
  /** The highest Heatmap legend bin. Placeholder: `{value}`. */
  binOver: string
  /** A RangeMeter's value against its reference, read aloud. Placeholders: `{value}`, `{reference}`. */
  valueAgainst: string
  /** A ZoneMeter value above its maximum. Placeholder: `{max}`. */
  valueAbove: string
  /** A ZoneMeter value below its minimum. Placeholder: `{min}`. */
  valueBelow: string
  /** The label next to the reset tick of a RunwayChart row. */
  resetMark: string
  /** The accessible name of a scrolling Heatmap that has no title. */
  heatmapName: string
  /** Read before a Delta's value when it went up. */
  deltaUp: string
  /** Read before a Delta's value when it went down. */
  deltaDown: string
  /** Read before a Delta's value when it did not change. */
  deltaFlat: string
  /** The label of a GanttChart's now line, as in "Today · Mar 27". Placeholder: `{date}`. */
  today: string
  /** GanttChart legend: the solid, done part of a bar. */
  legendDone: string
  /** GanttChart legend: the hatched, planned part of a bar. */
  legendPlanned: string
  /** GanttChart legend: the part of a bar past its baseline's length. */
  legendOverrun: string
  /** GanttChart legend: the line under a bar. */
  legendBaseline: string
  /** GanttChart legend: the diamond. */
  legendMilestone: string
  /** A finished GanttChart task, read aloud and in the data table. */
  statusDone: string
  /** A running GanttChart task, read aloud before its percent and in the data table. */
  statusInProgress: string
  /** A GanttChart task not started yet, read aloud and in the data table. */
  statusPlanned: string
  /** What a GanttChart milestone is called when read aloud and in the data table. */
  milestone: string
  /** A GanttChart milestone that is reached. */
  statusReached: string
  /** A GanttChart milestone that is not reached yet. */
  statusUpcoming: string
  /** A running GanttChart task's share in the tooltip, as in "50% done". Placeholder: `{value}`. */
  percentDone: string
  /** A GanttChart task's overrun, as in "2 days over baseline". Placeholder: `{duration}`. */
  overBaseline: string
  /** A GanttChart milestone after its baseline, as in "3 days late". Placeholder: `{duration}`. */
  late: string
  /** A GanttChart milestone before its baseline, as in "2 days early". Placeholder: `{duration}`. */
  early: string
  /** A GanttChart task's baseline dates in the tooltip. Placeholder: `{range}`, as in "Mar 13 – Mar 18". */
  baselineRange: string
  /** A GanttChart data-table column header. */
  headerStart: string
  /** A GanttChart data-table column header. */
  headerEnd: string
  /** A GanttChart data-table column header. */
  headerBaselineStart: string
  /** A GanttChart data-table column header. */
  headerBaselineEnd: string
  /** The done-share column of a GanttChart data table. */
  headerProgress: string
  /** The accessible name of a Treemap that has no title. */
  treemapName: string
  /** The name of a Treemap's shade measure when `shade` is a function. */
  headerShade: string
  /** A BulletChart row's forecast, read aloud, as in "forecast $1.84M". Placeholder: `{value}`. */
  forecast: string
  /** A BulletChart row's difference measured from its forecast, as in "−$160K forecast". Placeholder: `{delta}`. */
  deltaForecast: string
  /** The worst band of a BulletChart row. */
  rangePoor: string
  /** The middle band of a BulletChart row with three bands. */
  rangeFair: string
  /** The best band of a BulletChart row. */
  rangeGood: string
  /** BulletChart legend: the target tick. */
  legendTarget: string
  /** BulletChart legend: the hatched forecast. */
  legendForecast: string
  /** The target column of a BulletChart data table. A header taken from a string accessor keeps the field name. */
  headerTarget: string
  /** The forecast column of a BulletChart data table. A header taken from a string accessor keeps the field name. */
  headerForecast: string
  /** A CandlestickChart price in the tooltip, and its data-table column when the accessor is a function. */
  open: string
  /** As `open`, for the highest price. */
  high: string
  /** As `open`, for the lowest price. */
  low: string
  /** As `open`, for the closing price. */
  close: string
  /** As `open`, for the traded volume. */
  volume: string
  /** A CandlestickChart candle read aloud. Placeholders: `{label}`, `{open}`, `{high}`, `{low}`, `{close}`. */
  candle: string
  /** Added to `candle`, after a comma, when the chart has a volume. Placeholder: `{value}`. */
  candleVolume: string
  /** The label left of a CandlestickChart's volume strip. */
  volumeAxis: string
}

// One `const` per default, read at the call site as `messages.noData ?? NO_DATA`, so a bundle holds
// only the strings its own components can show.
export const NO_DATA = 'No data'
export const NO_VALUE = 'no value'
export const KEYBOARD_HINT =
  'Use arrow keys to move between points, Home and End for first and last, Escape to clear.'
export const KEYBOARD_HINT_SELECT = 'Press Enter to select.'
export const POSITION = '{index} of {total}'
export const TARGET = 'target {value}'
export const TARGET_LABEL = 'Target {value}'
export const NOW = 'Now'
export const TOTAL = 'Total'
export const HEADER_ITEM = 'Item'
export const HEADER_VALUE = 'Value'
export const HEADER_CATEGORY = 'Category'
export const HEADER_DATE = 'Date'
export const HEADER_PERIOD = 'Period'
export const HEADER_GROUP = 'Group'
export const HEADER_RANKED_DETAILS = 'Details'
export const HEADER_COLUMN = 'Column'
export const HEADER_CHANGE = 'Change'
export const HEADER_TOTAL = 'Total'
export const HEADER_PLAN = 'Plan'
export const HEADER_ACTUAL = 'Actual'
export const HEADER_DIFFERENCE = 'Difference'
export const HEADER_RANGE = 'Range'
export const HEADER_ROW = 'Row'
export const HEADER_NAME = 'Name'
export const HEADER_X = 'X'
export const HEADER_Y = 'Y'
export const HEADER_SIZE = 'Size'
export const HEADER_STEP = 'Step'
export const HEADER_CONTINUED = 'Continued'
export const OF_PREVIOUS_STEP = 'of previous step'
export const OF_FIRST_STEP = 'of first step'
export const OTHER = 'Other'
export const OF_TOTAL = 'of total'
export const HEADER_PART = 'Part'
export const HEADER_SHARE = 'Share'
export const HEADER_RUNWAY_DETAIL = 'Detail'
export const HEADER_RUNS_OUT = 'Runs out'
export const HEADER_RESETS = 'Resets'
export const HEADER_PROJECTED_AT_RESET = 'Projected at reset'
export const HEADER_STATUS = 'Status'
export const STATUS_DISCONNECTED = 'Disconnected'
export const STATUS_NO_FORECAST = 'No forecast'
export const STATUS_RUNS_OUT = 'Runs out {date}'
export const STATUS_AT_RESET = '~{percent}% at reset'
export const STATUS_RESETS = 'Resets {date}'
export const LEGEND_PROJECTED_USE = 'Projected use'
export const LEGEND_UNDER_SHARE = 'under {shares}%'
export const LEGEND_RUNS_OUT = 'Runs out'
export const LEGEND_LOCKED = 'Locked until reset'
export const LEGEND_RESET = 'Reset'
export const LEGEND_NO_FORECAST = 'New window, no forecast'
export const ON_PLAN = 'On plan'
export const PLAN_ACTUAL = '{label}, plan {plan}, actual {actual}, {delta}'
export const WATERFALL_STEP = '{label}, {text}, running total {total}'
export const CHART_ROLE = 'chart'
export const RUNNING_TOTAL_LABEL = 'total'
export const PEAK = 'Peak'
export const BIN_ALL = 'All values'
export const BIN_UNDER = 'Under {value}'
export const BIN_RANGE = '{from} to {to}'
export const BIN_OVER = '{value} and up'
export const VALUE_AGAINST = '{value} against {reference}'
export const VALUE_ABOVE = 'above {max}'
export const VALUE_BELOW = 'below {min}'
export const RESET_MARK = 'reset'
export const HEATMAP_NAME = 'Heatmap'
export const DELTA_UP = 'Up'
export const DELTA_DOWN = 'Down'
export const DELTA_FLAT = 'No change'
export const TODAY = 'Today · {date}'
export const LEGEND_DONE = 'Done'
export const LEGEND_PLANNED = 'Planned'
export const LEGEND_OVERRUN = 'Overrun'
export const LEGEND_BASELINE = 'Baseline'
export const LEGEND_MILESTONE = 'Milestone'
export const STATUS_DONE = 'done'
export const STATUS_IN_PROGRESS = 'in progress'
export const STATUS_PLANNED = 'planned'
export const MILESTONE = 'milestone'
export const STATUS_REACHED = 'reached'
export const STATUS_UPCOMING = 'upcoming'
export const PERCENT_DONE = '{value} done'
export const OVER_BASELINE = '{duration} over baseline'
export const LATE = '{duration} late'
export const EARLY = '{duration} early'
export const BASELINE_RANGE = 'baseline {range}'
export const HEADER_START = 'Start'
export const HEADER_END = 'End'
export const HEADER_BASELINE_START = 'Baseline start'
export const HEADER_BASELINE_END = 'Baseline end'
export const HEADER_PROGRESS = 'Progress'
export const TREEMAP_NAME = 'Treemap'
export const HEADER_SHADE = 'Shade'
export const FORECAST = 'forecast {value}'
export const DELTA_FORECAST = '{delta} forecast'
export const RANGE_POOR = 'Poor'
export const RANGE_FAIR = 'Fair'
export const RANGE_GOOD = 'Good'
export const LEGEND_TARGET = 'Target'
export const LEGEND_FORECAST = 'Forecast'
export const HEADER_TARGET = 'Target'
export const HEADER_FORECAST = 'Forecast'
export const OPEN = 'Open'
export const HIGH = 'High'
export const LOW = 'Low'
export const CLOSE = 'Close'
export const VOLUME = 'Volume'
export const CANDLE = '{label}, open {open}, high {high}, low {low}, close {close}'
export const CANDLE_VOLUME = 'volume {value}'
export const VOLUME_AXIS = 'Vol'

/**
 * The English text of every key in `ChartMessages`. The wording isn't public and can change in any
 * release; override a key through `ChartsProvider messages`.
 */
export const DEFAULT_MESSAGES: Readonly<ChartMessages> = {
  noData: NO_DATA,
  noValue: NO_VALUE,
  keyboardHint: KEYBOARD_HINT,
  keyboardHintSelect: KEYBOARD_HINT_SELECT,
  position: POSITION,
  target: TARGET,
  targetLabel: TARGET_LABEL,
  now: NOW,
  total: TOTAL,
  headerItem: HEADER_ITEM,
  headerValue: HEADER_VALUE,
  headerCategory: HEADER_CATEGORY,
  headerDate: HEADER_DATE,
  headerPeriod: HEADER_PERIOD,
  headerGroup: HEADER_GROUP,
  headerRankedDetails: HEADER_RANKED_DETAILS,
  headerColumn: HEADER_COLUMN,
  headerChange: HEADER_CHANGE,
  headerTotal: HEADER_TOTAL,
  headerPlan: HEADER_PLAN,
  headerActual: HEADER_ACTUAL,
  headerDifference: HEADER_DIFFERENCE,
  headerRange: HEADER_RANGE,
  headerRow: HEADER_ROW,
  headerName: HEADER_NAME,
  headerX: HEADER_X,
  headerY: HEADER_Y,
  headerSize: HEADER_SIZE,
  headerStep: HEADER_STEP,
  headerContinued: HEADER_CONTINUED,
  ofPreviousStep: OF_PREVIOUS_STEP,
  ofFirstStep: OF_FIRST_STEP,
  other: OTHER,
  ofTotal: OF_TOTAL,
  headerPart: HEADER_PART,
  headerShare: HEADER_SHARE,
  headerRunwayDetail: HEADER_RUNWAY_DETAIL,
  headerRunsOut: HEADER_RUNS_OUT,
  headerResets: HEADER_RESETS,
  headerProjectedAtReset: HEADER_PROJECTED_AT_RESET,
  headerStatus: HEADER_STATUS,
  statusDisconnected: STATUS_DISCONNECTED,
  statusNoForecast: STATUS_NO_FORECAST,
  statusRunsOut: STATUS_RUNS_OUT,
  statusAtReset: STATUS_AT_RESET,
  statusResets: STATUS_RESETS,
  legendProjectedUse: LEGEND_PROJECTED_USE,
  legendUnderShare: LEGEND_UNDER_SHARE,
  legendRunsOut: LEGEND_RUNS_OUT,
  legendLocked: LEGEND_LOCKED,
  legendReset: LEGEND_RESET,
  legendNoForecast: LEGEND_NO_FORECAST,
  onPlan: ON_PLAN,
  planActual: PLAN_ACTUAL,
  waterfallStep: WATERFALL_STEP,
  chartRole: CHART_ROLE,
  runningTotalLabel: RUNNING_TOTAL_LABEL,
  peak: PEAK,
  binAll: BIN_ALL,
  binUnder: BIN_UNDER,
  binRange: BIN_RANGE,
  binOver: BIN_OVER,
  valueAgainst: VALUE_AGAINST,
  valueAbove: VALUE_ABOVE,
  valueBelow: VALUE_BELOW,
  resetMark: RESET_MARK,
  heatmapName: HEATMAP_NAME,
  deltaUp: DELTA_UP,
  deltaDown: DELTA_DOWN,
  deltaFlat: DELTA_FLAT,
  today: TODAY,
  legendDone: LEGEND_DONE,
  legendPlanned: LEGEND_PLANNED,
  legendOverrun: LEGEND_OVERRUN,
  legendBaseline: LEGEND_BASELINE,
  legendMilestone: LEGEND_MILESTONE,
  statusDone: STATUS_DONE,
  statusInProgress: STATUS_IN_PROGRESS,
  statusPlanned: STATUS_PLANNED,
  milestone: MILESTONE,
  statusReached: STATUS_REACHED,
  statusUpcoming: STATUS_UPCOMING,
  percentDone: PERCENT_DONE,
  overBaseline: OVER_BASELINE,
  late: LATE,
  early: EARLY,
  baselineRange: BASELINE_RANGE,
  headerStart: HEADER_START,
  headerEnd: HEADER_END,
  headerBaselineStart: HEADER_BASELINE_START,
  headerBaselineEnd: HEADER_BASELINE_END,
  headerProgress: HEADER_PROGRESS,
  treemapName: TREEMAP_NAME,
  headerShade: HEADER_SHADE,
  forecast: FORECAST,
  deltaForecast: DELTA_FORECAST,
  rangePoor: RANGE_POOR,
  rangeFair: RANGE_FAIR,
  rangeGood: RANGE_GOOD,
  legendTarget: LEGEND_TARGET,
  legendForecast: LEGEND_FORECAST,
  headerTarget: HEADER_TARGET,
  headerForecast: HEADER_FORECAST,
  open: OPEN,
  high: HIGH,
  low: LOW,
  close: CLOSE,
  volume: VOLUME,
  candle: CANDLE,
  candleVolume: CANDLE_VOLUME,
  volumeAxis: VOLUME_AXIS,
}

/** Fills `{name}` placeholders from `values`; an unknown placeholder stays as text. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  )
}
