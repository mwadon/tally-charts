import { type CSSProperties, useMemo } from 'react'
import { resolveAccessor } from '../../core/accessor'
import type { FormatSpec } from '../../core/format'
import { CHAR_WIDTH } from '../../core/text'
import type { Accessor, Id, Tone } from '../../core/types'
import { createWarner, DEV } from '../../core/warn'
import { paintFor } from '../../theme/patterns'
import { type ChartFit, type ChartName, FittedChart } from '../Chart'
import { useFormat, useMessages } from '../ChartsProvider'
import { useChartContext } from '../context'
import type { DataTableSpec } from '../DataTable'
import { Bars } from '../marks/Bars'
import { RowLabels } from '../marks/RowLabels'
import {
  DELTA_FORECAST,
  FORECAST,
  formatMessage,
  HEADER_DIFFERENCE,
  HEADER_FORECAST,
  HEADER_ITEM,
  HEADER_RANGE,
  HEADER_TARGET,
  HEADER_VALUE,
  LEGEND_FORECAST,
  LEGEND_TARGET,
  RANGE_FAIR,
  RANGE_GOOD,
  RANGE_POOR,
  TARGET,
} from '../messages'
import { Tooltip } from '../overlays/Tooltip'
import type { TooltipSegment } from '../types'
import { type BulletGeometry, type BulletLevel, bulletGeometry } from './bullet-geometry'
import { labelRoom, rowFit, STACK_TEXT_SHIFT, stackedTextSpace, valueSpace } from './row-layout'
import {
  type ChartPassThroughProps,
  type ChartTooltip,
  type DataTableOptions,
  headerOf,
  toNumber,
  tooltipContent,
  userCallbacks,
  withTableOptions,
} from './shared'

export type BulletChartProps<D> = ChartName &
  Omit<ChartPassThroughProps<D>, 'aspectRatio' | 'dimInactive'> & {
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
    /**
     * End of the row's scale. Default: the last number of `ranges`, or else `min` plus 1.1 times
     * the distance from `min` to the largest of value, target and forecast (`min` + 1 when that is
     * not above `min`); it grows to any of them that lies beyond it.
     */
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
    /**
     * 'columns': label, bands and values side by side. 'stacked': the label and the values in a
     * block of two lines above bands that span the full width. 'auto' stacks when the bands would
     * get less than 120px between the columns. Default 'auto'.
     */
    layout?: 'auto' | 'columns' | 'stacked'
    /** Row height in the columns layout; stacked rows add room for the text lines. Default 60. */
    rowHeight?: number
    /** Width of the label column in px, in the columns layout. Default 160. */
    labelWidth?: number
    /**
     * Width of the value column in px, in the columns layout. Default: fits the widest figure, at
     * least 96.
     */
    valueWidth?: number
    /** Show the result and the difference at the right. Default true. */
    showValues?: boolean
    /** The key under the rows. Default true; drawn only when a row has bands or a forecast. */
    legend?: boolean
    /**
     * Hidden data table for screen readers: `true`, `false`, or `{ caption, columns }` to set its
     * caption and rename column headers. Default true.
     */
    dataTable?: boolean | DataTableOptions
    /**
     * Tooltip on hover and focus: `true` for the default pill, or a function that renders the
     * content for a point (`point.datum` is your row). Default true.
     */
    tooltip?: ChartTooltip<D>
  }

/** Internal: one measure, with its geometry and texts. */
export interface BulletRow<D> {
  key: string
  rowId: Id
  datum: D
  index: number
  label: string
  geometry: BulletGeometry
  /** The value as a number; NaN when missing or not numeric. */
  value: number
  /** The value's fraction of the row's scale, the field `<Bars>` draws; NaN without a bar. */
  bar: number
  /** 'loss' only when the row missed its target and has no forecast. */
  barTone: 'accent' | 'loss'
  /** 'loss' when the row missed its target. */
  textTone: Tone | undefined
  /** The formatted value, '' when missing. */
  valueText: string
  /** "target 32%", '' without a target. */
  targetText: string
  /** The formatted target, '' without one. */
  targetValue: string
  /** The formatted forecast, '' without one. */
  forecastText: string
  /** The forecast text, else the value text. */
  headline: string
  /** The target is a finite number. */
  hasTarget: boolean
  /** The forecast is a finite number. */
  hasForecast: boolean
  /** The signed difference, "+4 pts" or "−$160K"; '' without a status or a value. */
  delta: string
  /** The difference as the chart shows it: "+4 pts" or "−$160K forecast". */
  deltaText: string
  /** The name of the band the compared figure is in; '' on a track or a single band. */
  rangeName: string
}

/** The narrowest default value column, in px. */
const MIN_VALUE_WIDTH = 96
/** Stacked rows: extra drop of the marks, so the tick's overhang clears the text. */
const STACK_CLEAR = 4
const BAND = 20
const BAR = 8
const BAR_RADIUS = 2
const TICK_WIDTH = 3
const TICK_HEIGHT = 28
const TICK_RADIUS = 1
/** The surface outline around the bar and the forecast, in px. */
const OUTLINE = 1
/**
 * Key: 8 px under the rows, 24 px lines, an 18 × 10 swatch (the target a 3 × 14 tick), its text
 * 6 px after it, 20 px between items.
 */
const KEY_GAP = 8
const KEY_LINE = 24
const KEY_TEXT_LINE = 16
const KEY_SWATCH = 18
const KEY_SWATCH_Y = 7
const KEY_SWATCH_HEIGHT = 10
const KEY_TICK_HEIGHT = 14
const KEY_TEXT_GAP = 6
const KEY_ITEM_GAP = 20

/** One entry of the key: a band shade, the target tick or the hatched forecast. */
interface BulletKeyItem {
  kind: 'band' | 'target' | 'forecast'
  level?: BulletLevel
  text: string
}

/**
 * The key under the rows, laid out at a chart width: the items flow left to right from the
 * chart's left edge and wrap. Its height (0 without items) adds to the chart's.
 */
function placeKey(
  items: readonly BulletKeyItem[],
  width: number,
): { placed: { item: BulletKeyItem; x: number; line: number }[]; height: number } {
  const placed: { item: BulletKeyItem; x: number; line: number }[] = []
  let x = 0
  let line = 0
  for (const item of items) {
    const itemWidth = KEY_SWATCH + KEY_TEXT_GAP + item.text.length * CHAR_WIDTH
    if (x > 0 && x + itemWidth > width) {
      line++
      x = 0
    }
    placed.push({ item, x, line })
    x += itemWidth + KEY_ITEM_GAP
  }
  return { placed, height: placed.length > 0 ? KEY_GAP + (line + 1) * KEY_LINE : 0 }
}

const isPercent = (spec: FormatSpec | undefined) =>
  spec === 'percent' || (typeof spec === 'object' && spec.preset === 'percent')

/** The row's ranges as numbers: undefined when absent, [] (invalid) when not an array. */
function readRanges(raw: unknown): readonly number[] | undefined {
  if (raw === undefined || raw === null) return undefined
  return Array.isArray(raw) ? raw.map(toNumber) : []
}

/**
 * The name of a band level: the `rangeLabels` entry, else the default (`words`, worst first). The
 * best band takes the last name once `rangeLabels` names every band any row grades (`most`), so
 * two-band rows say the second of two names; a shorter list leaves the defaults to fill in.
 */
function bandNamer(
  rangeLabels: readonly string[] | undefined,
  most: number,
  words: readonly [string, string, string],
): (level: BulletLevel | undefined) => string {
  return (level) => {
    if (level === 1) return rangeLabels?.[0] ?? words[0]
    if (level === 2) return rangeLabels?.[1] ?? words[1]
    if (level === 3) {
      const last =
        rangeLabels && rangeLabels.length >= Math.max(2, most)
          ? rangeLabels[rangeLabels.length - 1]
          : rangeLabels?.[2]
      return last ?? words[2]
    }
    return ''
  }
}

/** The most bands any row grades a figure on: 0 when every row is a track or a single band. */
function gradedBands<D>(rows: readonly BulletRow<D>[]): number {
  return Math.max(
    0,
    ...rows.map((r) => (r.geometry.bands.length > 1 ? r.geometry.bands.length : 0)),
  )
}

/** Where a row's bar ends, as a fraction of its scale: 0 without a bar. */
const barEndOf = (g: BulletGeometry) => (Number.isFinite(g.value) ? g.value : 0)

/**
 * Whether a row draws its hatch: a drawable row whose forecast ends past its bar. A value and a
 * forecast that both clamp to the scale end leave no hatch to draw.
 */
const hatches = <D,>(r: BulletRow<D>) =>
  r.geometry.drawable &&
  Number.isFinite(r.geometry.forecastEnd) &&
  r.geometry.forecastEnd > barEndOf(r.geometry)

/** The bands, forecast, bar, ticks and texts of every row, in the layout the width calls for. */
function BulletRows<D>(props: {
  rows: readonly BulletRow<D>[]
  barRows: readonly BulletRow<D>[]
  stacked: (width: number) => boolean
  textSpace: number
  labelWidth: number
  showValues: boolean
  hasTargets: boolean
  keyItems: readonly BulletKeyItem[]
  ariaOf: (r: BulletRow<D>) => string
  segmentsOf: (r: BulletRow<D>) => TooltipSegment[]
}) {
  const ctx = useChartContext('BulletChart')
  const stacked = props.stacked(ctx.width)
  if (ctx.y.kind !== 'band') return null
  const band = ctx.y.scale
  const size = band.bandwidth()
  const plot = ctx.innerWidth
  // Stacked: the marks sit under the two text lines, a little lower so the tick clears them.
  const down = stacked ? props.textSpace / 2 + STACK_CLEAR : 0
  const values = valueSpace(
    props.showValues,
    props.rows.map((r) => r.headline),
    props.rows.map((r) => r.deltaText),
  )
  const labelMax = labelRoom(stacked, ctx.width, values, props.labelWidth)
  const position = stacked ? 'above' : 'middle'
  const at = (fraction: number) => fraction * plot
  const key = placeKey(props.keyItems, ctx.width)
  const mids = props.rows.map((r) => {
    const start = band(r.key)
    return start === undefined ? undefined : start + size / 2 + down
  })

  return (
    <g data-ch-part="bullet" data-ch-layout={stacked ? 'stacked' : 'columns'}>
      {props.rows.map((r, i) => {
        const mid = mids[i]
        const g = r.geometry
        if (mid === undefined || !g.drawable) return null
        const barEnd = barEndOf(g)
        const end = Math.max(barEnd, Number.isFinite(g.forecastEnd) ? g.forecastEnd : 0)
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: one group per data row, in order
          <g key={i}>
            {g.bands.map((b) => (
              <rect
                key={b.level}
                data-ch-part="bullet-band"
                data-ch-level={b.level}
                x={at(b.from)}
                y={mid - BAND / 2}
                width={at(b.to - b.from)}
                height={BAND}
              />
            ))}
            {end > 0 ? (
              // The surface outline of the bar and the forecast, under both: the bar keeps 8 px.
              <rect
                data-ch-part="bullet-outline"
                x={0}
                y={mid - BAR / 2 - OUTLINE}
                width={at(end) + OUTLINE}
                height={BAR + 2 * OUTLINE}
                rx={BAR_RADIUS + OUTLINE}
              />
            ) : null}
            {hatches(r) ? (
              <rect
                data-ch-part="bullet-forecast"
                data-ch-tone={r.barTone}
                data-ch-fill="hatch"
                x={at(barEnd)}
                y={mid - BAR / 2}
                width={at(g.forecastEnd - barEnd)}
                height={BAR}
                rx={BAR_RADIUS}
                fill={paintFor(ctx.chartId, r.barTone, 'hatch').fill}
                style={{ '--_ch-swatch-color': `var(--ch-${r.barTone})` } as CSSProperties}
              />
            ) : null}
          </g>
        )
      })}
      <g data-ch-part="bullet-bar">
        <Bars<BulletRow<D>>
          data={props.barRows}
          x="bar"
          id="rowId"
          label="label"
          tone={(r) => r.barTone}
          size={BAR}
          offset={down}
          radius={BAR_RADIUS}
          ariaLabel={props.ariaOf}
          segments={props.segmentsOf}
        />
      </g>
      {props.rows.map((r, i) => {
        const mid = mids[i]
        if (mid === undefined || !Number.isFinite(r.geometry.target)) return null
        // Centred on the target, kept inside the plot at its ends.
        const x = Math.max(0, Math.min(at(r.geometry.target) - TICK_WIDTH / 2, plot - TICK_WIDTH))
        return (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: one tick per data row, in order
            key={i}
            data-ch-part="bullet-target"
            x={x}
            y={mid - TICK_HEIGHT / 2}
            width={TICK_WIDTH}
            height={TICK_HEIGHT}
            rx={TICK_RADIUS}
          />
        )
      })}
      <g
        data-ch-part="row-text"
        transform={stacked ? `translate(0 ${STACK_TEXT_SHIFT})` : undefined}
      >
        <RowLabels<BulletRow<D>>
          text="label"
          subtext={props.hasTargets ? 'targetText' : undefined}
          position={position}
          maxWidth={labelMax}
        />
        {props.showValues ? (
          <RowLabels<BulletRow<D>>
            side="right"
            text="headline"
            subtext="deltaText"
            position={position}
            tone={(r) => r.textTone}
          />
        ) : null}
      </g>
      {key.placed.length > 0 ? (
        <g
          data-ch-part="bullet-key"
          transform={`translate(${-ctx.margin.left},${ctx.innerHeight + KEY_GAP})`}
        >
          {key.placed.map(({ item, x, line }) => (
            <g
              key={`${item.kind}${item.level ?? ''}`}
              data-ch-part="bullet-key-item"
              data-ch-kind={item.kind}
              data-ch-level={item.level}
              transform={`translate(${x},${line * KEY_LINE})`}
            >
              {item.kind === 'target' ? (
                <rect
                  x={(KEY_SWATCH - TICK_WIDTH) / 2}
                  y={(KEY_LINE - KEY_TICK_HEIGHT) / 2}
                  width={TICK_WIDTH}
                  height={KEY_TICK_HEIGHT}
                  rx={TICK_RADIUS}
                />
              ) : item.kind === 'forecast' ? (
                <rect
                  data-ch-fill="hatch"
                  y={KEY_SWATCH_Y}
                  width={KEY_SWATCH}
                  height={KEY_SWATCH_HEIGHT}
                  rx={BAR_RADIUS}
                  fill={paintFor(ctx.chartId, 'accent', 'hatch').fill}
                  style={{ '--_ch-swatch-color': 'var(--ch-accent)' } as CSSProperties}
                />
              ) : (
                <rect y={KEY_SWATCH_Y} width={KEY_SWATCH} height={KEY_SWATCH_HEIGHT} />
              )}
              <text x={KEY_SWATCH + KEY_TEXT_GAP} y={KEY_TEXT_LINE}>
                {item.text}
              </text>
            </g>
          ))}
        </g>
      ) : null}
    </g>
  )
}

export function BulletChart<D>({
  data,
  label,
  value,
  target,
  ranges,
  forecast,
  min,
  max,
  id,
  format,
  rowFormat,
  good = 'up',
  rowGood,
  rangeLabels,
  layout = 'auto',
  rowHeight = 60,
  labelWidth = 160,
  valueWidth,
  showValues = true,
  legend = true,
  dataTable = true,
  tooltip = true,
  margin,
  height,
  children,
  onSelect,
  onActiveChange,
  ...chart
}: BulletChartProps<D>) {
  const { create } = useFormat()
  const messages = useMessages()
  const warn = useMemo(() => createWarner(), [])

  const { rows, nameOf } = useMemo(() => {
    const getLabel = resolveAccessor(label)
    const getValue = resolveAccessor(value)
    const getTarget = target ? resolveAccessor(target) : undefined
    const getRanges = ranges ? resolveAccessor(ranges) : undefined
    const getForecast = forecast ? resolveAccessor(forecast) : undefined
    const getMin = min ? resolveAccessor(min) : undefined
    const getMax = max ? resolveAccessor(max) : undefined
    const getId = id ? resolveAccessor(id) : undefined
    const getFormat = rowFormat ? resolveAccessor(rowFormat) : undefined
    const getGood = rowGood ? resolveAccessor(rowGood) : undefined
    const built = data.map((d, i): BulletRow<D> => {
      const spec = getFormat?.(d, i) ?? format
      const fmt = create(spec)
      const signed = isPercent(spec)
        ? create(
            { preset: 'pts', digits: typeof spec === 'object' ? spec.digits : undefined },
            { signed: true },
          )
        : create(spec, { signed: true })
      // Only finite figures are formatted: a user format function would print NaN.
      const text = (n: number) => (Number.isFinite(n) ? fmt(n) : '')
      const rowSide = getGood?.(d, i)
      const v = toNumber(getValue(d, i))
      const t = getTarget ? toNumber(getTarget(d, i)) : Number.NaN
      const f = getForecast ? toNumber(getForecast(d, i)) : Number.NaN
      const lo = getMin ? toNumber(getMin(d, i)) : Number.NaN
      const hi = getMax ? toNumber(getMax(d, i)) : Number.NaN
      const geometry = bulletGeometry({
        value: v,
        target: t,
        forecast: f,
        ranges: readRanges(getRanges?.(d, i)),
        min: Number.isFinite(lo) ? lo : undefined,
        max: Number.isFinite(hi) ? hi : undefined,
        good: rowSide === 'up' || rowSide === 'down' ? rowSide : good,
      })
      const known = Number.isFinite(v)
      const hasForecast = Number.isFinite(f)
      const missed = known && geometry.status === 'missed'
      const valueText = text(v)
      const forecastText = text(f)
      // A row without a value draws no difference, even when its forecast has a status.
      const delta =
        known && geometry.status !== 'none' && Number.isFinite(geometry.delta)
          ? signed(geometry.delta)
          : ''
      return {
        key: String(i),
        rowId: getId ? getId(d, i) : i,
        datum: d,
        index: i,
        label: String(getLabel(d, i) ?? ''),
        geometry,
        value: v,
        bar: known ? geometry.value : Number.NaN,
        barTone: missed && !hasForecast ? 'loss' : 'accent',
        textTone: missed ? 'loss' : undefined,
        valueText,
        targetText: Number.isFinite(t)
          ? formatMessage(messages.target ?? TARGET, { value: text(t) })
          : '',
        targetValue: text(t),
        forecastText,
        headline: known ? forecastText || valueText : '',
        hasTarget: Number.isFinite(t),
        hasForecast,
        delta,
        deltaText:
          delta && hasForecast
            ? formatMessage(messages.deltaForecast ?? DELTA_FORECAST, { delta })
            : delta,
        rangeName: '',
      }
    })
    const nameOf = bandNamer(rangeLabels, gradedBands(built), [
      messages.rangePoor ?? RANGE_POOR,
      messages.rangeFair ?? RANGE_FAIR,
      messages.rangeGood ?? RANGE_GOOD,
    ])
    return {
      rows: built.map((r) =>
        Number.isFinite(r.value) ? { ...r, rangeName: nameOf(r.geometry.level) } : r,
      ),
      nameOf,
    }
  }, [
    data,
    label,
    value,
    target,
    ranges,
    forecast,
    min,
    max,
    id,
    format,
    rowFormat,
    good,
    rowGood,
    rangeLabels,
    create,
    messages.target,
    messages.deltaForecast,
    messages.rangePoor,
    messages.rangeFair,
    messages.rangeGood,
  ])

  if (DEV) {
    const missing = rows.find((r) => !Number.isFinite(r.value))
    if (missing) {
      warn(
        'bullet-value',
        `BulletChart skipped the bar of a row with a missing or non-numeric value at index ${missing.index}.`,
      )
    }
    const badRanges = rows.find((r) => !r.geometry.rangesValid)
    if (badRanges) {
      warn(
        'bullet-ranges',
        `BulletChart drew a plain track for ranges that are not 1 to 3 ascending finite numbers above the row's min, at index ${badRanges.index}.`,
      )
    }
    const flat = rows.find((r) => !r.geometry.drawable)
    const outside = rows.find((r) => r.geometry.outside)
    if (flat) {
      warn(
        'bullet-domain',
        `BulletChart drew only the texts of a row whose max is not greater than its min, at index ${flat.index}.`,
      )
    } else if (outside) {
      warn(
        'bullet-domain',
        `BulletChart drew a figure outside the row's explicit min and max at the edge, at index ${outside.index}.`,
      )
    }
    const graded = gradedBands(rows)
    if (rangeLabels && rangeLabels.length < graded) {
      warn(
        'bullet-range-labels',
        `BulletChart rangeLabels has ${rangeLabels.length} names for rows with ${graded} bands; the default names fill in.`,
      )
    }
  }

  // Only rows with a value draw a bar, so a missing value never reaches <Bars> as NaN and is not
  // a point.
  const barRows = useMemo(() => rows.filter((r) => Number.isFinite(r.bar)), [rows])
  const hasTargets = rows.some((r) => r.hasTarget)
  const hasForecasts = rows.some((r) => r.hasForecast)
  // The key lists the hatch only when some row draws one (the condition BulletRows draws it on).
  const drawsForecast = rows.some(hatches)
  const anyGraded = gradedBands(rows) > 0

  // The key: the band shades graded rows use, worst first; the target tick once the key is drawn
  // for a shade or the forecast; the hatched forecast.
  const targetWord = messages.legendTarget ?? LEGEND_TARGET
  const forecastWord = messages.legendForecast ?? LEGEND_FORECAST
  const keyItems = useMemo((): BulletKeyItem[] => {
    if (!legend) return []
    const used = new Set<BulletLevel>()
    for (const r of rows) {
      if (r.geometry.bands.length > 1) for (const b of r.geometry.bands) used.add(b.level)
    }
    const items: BulletKeyItem[] = ([1, 2, 3] as const)
      .filter((level) => used.has(level))
      .map((level) => ({ kind: 'band', level, text: nameOf(level) }))
    if (items.length === 0 && !drawsForecast) return []
    if (hasTargets) items.push({ kind: 'target', text: targetWord })
    if (drawsForecast) items.push({ kind: 'forecast', text: forecastWord })
    return items
  }, [legend, rows, nameOf, hasTargets, drawsForecast, targetWord, forecastWord])

  // Stacked text: the label and the headline on the first line, the target and the difference
  // under them.
  const textSpace = stackedTextSpace(hasTargets || showValues)
  // The value column: as given, else as wide as the widest headline or difference line plus the
  // gap the stacked layout keeps between text columns, never under 96, so the text never reaches
  // the bands.
  const valueColumn = showValues
    ? (valueWidth ??
      Math.max(
        MIN_VALUE_WIDTH,
        valueSpace(
          true,
          rows.map((r) => r.headline),
          rows.map((r) => r.deltaText),
        ),
      ))
    : 0
  const fit = rowFit({
    layout,
    labelWidth,
    valueWidth: valueColumn,
    margin,
    rowHeight,
    textSpace,
    rows: rows.length,
    height,
  })
  const { stacked } = fit
  // The key adds its lines under the rows; a fixed `height` keeps its value and the rows share
  // what the key leaves.
  const layoutFor = (width: number): ChartFit => {
    const rowsFit = fit.layoutFor(width)
    const keyHeight = placeKey(keyItems, width).height
    if (keyHeight === 0) return rowsFit
    const total = height === undefined ? rowsFit.height + keyHeight : rowsFit.height
    const { top, bottom } = rowsFit.margin
    // A fixed height lower than the key leaves the rows 0 px, never less.
    return {
      margin: { ...rowsFit.margin, bottom: Math.min(bottom + keyHeight, Math.max(0, total - top)) },
      height: total,
    }
  }

  const forecastOf = (r: BulletRow<D>) =>
    r.hasForecast ? formatMessage(messages.forecast ?? FORECAST, { value: r.forecastText }) : ''
  // The spoken text: the parts the row has. The difference drops the "forecast" suffix, as the
  // forecast is read just before it.
  const ariaOf = (r: BulletRow<D>) =>
    [r.label, r.valueText, r.targetText, forecastOf(r), r.delta, r.rangeName]
      .filter(Boolean)
      .join(', ')
  // The pill: the same figures, the difference as the chart shows it, in the status tone.
  const segmentsOf = (r: BulletRow<D>): TooltipSegment[] =>
    [
      { value: r.label },
      { value: r.valueText },
      { value: r.targetText },
      { value: forecastOf(r) },
      { value: r.deltaText, tone: r.textTone },
    ].filter((segment) => segment.value !== '')

  // Item, Value, Target, Forecast, Difference, Range; the optional ones when some row has them.
  const table: DataTableSpec<BulletRow<D>> | undefined = dataTable
    ? {
        columns: [
          { header: headerOf(label, messages.headerItem ?? HEADER_ITEM), value: (r) => r.label },
          {
            header: headerOf(value, messages.headerValue ?? HEADER_VALUE),
            value: (r) => r.valueText,
          },
          ...(hasTargets
            ? [
                {
                  header: headerOf(target, messages.headerTarget ?? HEADER_TARGET),
                  value: (r: BulletRow<D>) => r.targetValue,
                },
              ]
            : []),
          ...(hasForecasts
            ? [
                {
                  header: headerOf(forecast, messages.headerForecast ?? HEADER_FORECAST),
                  value: (r: BulletRow<D>) => r.forecastText,
                },
              ]
            : []),
          ...(hasTargets
            ? [
                {
                  header: messages.headerDifference ?? HEADER_DIFFERENCE,
                  value: (r: BulletRow<D>) => r.deltaText,
                },
              ]
            : []),
          ...(anyGraded
            ? [
                {
                  header: messages.headerRange ?? HEADER_RANGE,
                  value: (r: BulletRow<D>) => r.rangeName,
                },
              ]
            : []),
        ],
      }
    : undefined

  return (
    <FittedChart<BulletRow<D>>
      {...chart}
      {...userCallbacks(onSelect, onActiveChange)}
      data={rows}
      x={{ domain: [0, 1] }}
      y={{ type: 'band', field: 'key', padding: 0 }}
      layoutFor={layoutFor}
      dataTable={withTableOptions(table, dataTable)}
      // The active row is marked; the other rows stay as they are.
      dimInactive={false}
    >
      <BulletRows<D>
        rows={rows}
        barRows={barRows}
        stacked={stacked}
        textSpace={textSpace}
        labelWidth={labelWidth}
        showValues={showValues}
        hasTargets={hasTargets}
        keyItems={keyItems}
        ariaOf={ariaOf}
        segmentsOf={segmentsOf}
      />
      {tooltip ? <Tooltip content={tooltipContent(tooltip)} /> : null}
      {children}
    </FittedChart>
  )
}
