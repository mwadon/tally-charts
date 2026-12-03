import { type CSSProperties, useMemo } from 'react'
import { resolveAccessor } from '../../core/accessor'
import type { FormatSpec } from '../../core/format'
import { CHAR_WIDTH } from '../../core/text'
import type { Accessor, Id, Tone } from '../../core/types'
import { createWarner, DEV } from '../../core/warn'
import { paintFor } from '../../theme/patterns'
import { type ChartName, FittedChart } from '../Chart'
import { useFormat, useMessages } from '../ChartsProvider'
import { type Margin, useChartContext } from '../context'
import type { DataTableSpec } from '../DataTable'
import { Bars } from '../marks/Bars'
import { RowLabels } from '../marks/RowLabels'
import {
  DELTA_FORECAST,
  FORECAST,
  formatMessage,
  HEADER_ITEM,
  HEADER_VALUE,
  RANGE_FAIR,
  RANGE_GOOD,
  RANGE_POOR,
  TARGET,
} from '../messages'
import { Tooltip } from '../overlays/Tooltip'
import type { TooltipSegment } from '../types'
import { type BulletGeometry, type BulletLevel, bulletGeometry } from './bullet-geometry'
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
    /**
     * End of the row's scale. Default: the last number of `ranges`, or else 1.1 times the largest
     * of value, target and forecast; it grows to any of them that lies beyond it.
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
    /** Width of the value column in px, in the columns layout. Default 96. */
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
  /** The formatted forecast, '' without one. */
  forecastText: string
  /** The forecast text, else the value text. */
  headline: string
  /** "+4 pts" or "−$160K forecast"; '' without a status or a value. */
  deltaText: string
  /** The name of the band the compared figure is in; '' on a track or a single band. */
  rangeName: string
}

/** Narrowest plot, in px, before 'auto' stacks the rows. */
const MIN_PLOT = 120
/** Stacked rows: room above the bands for the first text line, and for the second, in px. */
const STACK_TEXT = 26
const STACK_SUBTEXT = 18
/** Stacked rows: space between text columns, in px. */
const TEXT_GAP = 12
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

function resolveLayout(
  layout: 'auto' | 'columns' | 'stacked',
  width: number,
  columns: Margin,
): 'columns' | 'stacked' {
  if (layout !== 'auto') return layout
  return width - columns.left - columns.right < MIN_PLOT ? 'stacked' : 'columns'
}

/** Rough widths of 15px label text and 13px second-line text, in px, on the safe side. */
const lineWidth = (text: string) => text.length * (CHAR_WIDTH + 1)
const subWidth = (text: string) => text.length * CHAR_WIDTH

const isPercent = (spec: FormatSpec | undefined) =>
  spec === 'percent' || (typeof spec === 'object' && spec.preset === 'percent')

/** The row's ranges as numbers: undefined when absent, [] (invalid) when not an array. */
function readRanges(raw: unknown): readonly number[] | undefined {
  if (raw === undefined || raw === null) return undefined
  return Array.isArray(raw) ? raw.map(toNumber) : []
}

/** The most bands any row grades a figure on: 0 when every row is a track or a single band. */
function gradedBands<D>(rows: readonly BulletRow<D>[]): number {
  return Math.max(
    0,
    ...rows.map((r) => (r.geometry.bands.length > 1 ? r.geometry.bands.length : 0)),
  )
}

/** The bands, forecast, bar, ticks and texts of every row, in the layout the width calls for. */
function BulletRows<D>(props: {
  rows: readonly BulletRow<D>[]
  barRows: readonly BulletRow<D>[]
  stacked: (width: number) => boolean
  textSpace: number
  labelWidth: number
  showValues: boolean
  hasTargets: boolean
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
  const widest = (measure: (text: string) => number, pick: (r: BulletRow<D>) => string) =>
    Math.max(0, ...props.rows.map((r) => measure(pick(r))))
  const valueSpace = props.showValues
    ? Math.max(
        widest(lineWidth, (r) => r.headline),
        widest(subWidth, (r) => r.deltaText),
      ) + TEXT_GAP
    : 0
  const labelMax = stacked ? ctx.width - valueSpace : props.labelWidth - 16
  const position = stacked ? 'above' : 'middle'
  const at = (fraction: number) => fraction * plot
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
        const barEnd = Number.isFinite(g.value) ? g.value : 0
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
                x={0}
                y={mid - BAR / 2 - OUTLINE}
                width={at(end) + OUTLINE}
                height={BAR + 2 * OUTLINE}
                rx={BAR_RADIUS + OUTLINE}
                style={{ fill: 'var(--ch-surface)' }}
              />
            ) : null}
            {Number.isFinite(g.forecastEnd) ? (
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
        transform={stacked ? `translate(0 ${STACK_TEXT / 2 - 4})` : undefined}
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
  valueWidth = 96,
  showValues = true,
  legend: _legend = true,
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

  const rows = useMemo(() => {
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
      const valueText = fmt(v)
      const forecastText = fmt(f)
      // A row without a value draws no difference, even when its forecast has a status.
      const delta = known && geometry.status !== 'none' ? signed(geometry.delta) : ''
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
          ? formatMessage(messages.target ?? TARGET, { value: fmt(t) })
          : '',
        forecastText,
        headline: known ? forecastText || valueText : '',
        deltaText:
          delta && hasForecast
            ? formatMessage(messages.deltaForecast ?? DELTA_FORECAST, { delta })
            : delta,
        rangeName: '',
      }
    })
    // The last name is the best band's once there are names for every band any row grades.
    const most = gradedBands(built)
    const nameOf = (level: BulletLevel | undefined): string => {
      if (level === 1) return rangeLabels?.[0] ?? messages.rangePoor ?? RANGE_POOR
      if (level === 2) return rangeLabels?.[1] ?? messages.rangeFair ?? RANGE_FAIR
      if (level === 3) {
        const last =
          rangeLabels && rangeLabels.length >= Math.max(2, most)
            ? rangeLabels[rangeLabels.length - 1]
            : rangeLabels?.[2]
        return last ?? messages.rangeGood ?? RANGE_GOOD
      }
      return ''
    }
    return built.map((r) =>
      Number.isFinite(r.value) ? { ...r, rangeName: nameOf(r.geometry.level) } : r,
    )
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
  const hasTargets = rows.some((r) => r.targetText !== '')
  const columns: Margin = {
    top: 0,
    bottom: 0,
    left: labelWidth,
    right: showValues ? valueWidth : 0,
    ...margin,
  }
  const stackedMargin: Margin = { top: 0, bottom: 0, left: 0, right: 0, ...margin }
  // Stacked text: the label and the headline on the first line, the target and the difference
  // under them.
  const textSpace = STACK_TEXT + (hasTargets || showValues ? STACK_SUBTEXT : 0)
  const layoutFor = (width: number) => {
    const stacked = resolveLayout(layout, width, columns) === 'stacked'
    const m = stacked ? stackedMargin : columns
    const rowH = stacked ? rowHeight + textSpace : rowHeight
    return { margin: m, height: height ?? Math.max(1, rows.length) * rowH + m.top + m.bottom }
  }

  // The spoken text: the row and its figures.
  const ariaOf = (r: BulletRow<D>) =>
    [
      r.label,
      r.valueText,
      r.targetText,
      r.forecastText ? formatMessage(messages.forecast ?? FORECAST, { value: r.forecastText }) : '',
    ]
      .filter(Boolean)
      .join(', ')
  const segmentsOf = (r: BulletRow<D>): TooltipSegment[] => [
    { value: r.label },
    { value: r.valueText },
  ]

  const table: DataTableSpec<BulletRow<D>> | undefined = dataTable
    ? {
        columns: [
          { header: headerOf(label, messages.headerItem ?? HEADER_ITEM), value: (r) => r.label },
          {
            header: headerOf(value, messages.headerValue ?? HEADER_VALUE),
            value: (r) => r.valueText,
          },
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
    >
      <BulletRows<D>
        rows={rows}
        barRows={barRows}
        stacked={(width) => resolveLayout(layout, width, columns) === 'stacked'}
        textSpace={textSpace}
        labelWidth={labelWidth}
        showValues={showValues}
        hasTargets={hasTargets}
        ariaOf={ariaOf}
        segmentsOf={segmentsOf}
      />
      {tooltip ? <Tooltip content={tooltipContent(tooltip)} /> : null}
      {children}
    </FittedChart>
  )
}
