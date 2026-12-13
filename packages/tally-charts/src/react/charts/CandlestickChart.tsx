import { type ReactNode, useMemo } from 'react'
import { resolveAccessor, resolveIds } from '../../core/accessor'
import { type DateFormatSpec, isDateFormat } from '../../core/date'
import type { FormatSpec } from '../../core/format'
import { linearScale } from '../../core/linear'
import type { BandScaleSpec, LinearScaleSpec } from '../../core/scale'
import { estimateWidth, type Tick, type TickSpec } from '../../core/ticks'
import { type TimeInput, toTime } from '../../core/time'
import type { Accessor, Id, Tone } from '../../core/types'
import { createWarner, DEV } from '../../core/warn'
import { Chart, type ChartName } from '../Chart'
import { useFormat, useMessages } from '../ChartsProvider'
import { ChartContext, type InternalChartContext, type Margin, useChartContext } from '../context'
import type { DataTableSpec } from '../DataTable'
import { Axis, type AxisFormat, type AxisFormatter } from '../marks/Axis'
import { Grid } from '../marks/Grid'
import {
  CANDLE,
  CANDLE_VOLUME,
  CLOSE,
  formatMessage,
  HEADER_DATE,
  HEADER_PERIOD,
  HIGH,
  LOW,
  OPEN,
  VOLUME,
  VOLUME_AXIS,
} from '../messages'
import { Tooltip } from '../overlays/Tooltip'
import type { ChartPoint } from '../types'
import { toneVar } from '../ui/util'
import { useRegisterPoints } from '../useRegisterPoints'
import { type Candle, candleShape, priceDomain, readCandle, splitPanes } from './candle-geometry'
import {
  type ChartPassThroughProps,
  type ChartTooltip,
  type DataTableOptions,
  headerOf,
  toNumber,
  tooltipContent,
  withTableOptions,
} from './shared'

export type CandlestickChartProps<D> = ChartName &
  ChartPassThroughProps<D> & {
    data: readonly D[]
    /**
     * Period field: one row is one candle, drawn in data order at even steps, so days without
     * trading leave no gap. Values must be unique. With `dateFormat` they are read as dates.
     */
    x: Accessor<D, TimeInput>
    /** Price at the start of the period. */
    open: Accessor<D, number>
    /** Highest price of the period: the top of the wick. */
    high: Accessor<D, number>
    /** Lowest price of the period: the bottom of the wick. */
    low: Accessor<D, number>
    /** Price at the end of the period. A close at or above the open is an up candle. */
    close: Accessor<D, number>
    /** Traded volume: adds a strip of bars under the prices, each in its candle's tone. */
    volume?: Accessor<D, number>
    /** Row id. Default: the data index. */
    id?: Accessor<D, Id>
    /** Period label for tooltips, announcements and the data table. Defaults to `x`. */
    label?: Accessor<D, string>
    /**
     * Reads `x` as dates (`Date`, epoch ms or ISO strings) and writes them this way on the axis,
     * in tooltips, announcements and the data table, in UTC: `'day'`, `'month'`, `'auto'` or any
     * `Intl.DateTimeFormatOptions`, such as `{ month: 'short', day: 'numeric' }`.
     */
    dateFormat?: DateFormatSpec
    /** Price domain. Default: every low and high, nice ticks; zero is not included. */
    domain?: readonly [number, number]
    /**
     * A dashed line at the last close with its value in the right margin. Default true.
     */
    lastClose?: boolean
    /** Format for prices in tooltips, announcements and the data table. Default 'number'. */
    format?: FormatSpec
    /** Format for volumes. Default 'number'. */
    volumeFormat?: FormatSpec
    /** Period axis ticks, or 'none'. Default: every period, thinned to fit. */
    axis?: TickSpec | 'none'
    /**
     * Period axis labels: a function of the period. Number presets and date formats don't apply
     * to periods and are ignored with a development warning. Default: `dateFormat`, else the
     * period itself.
     */
    axisFormat?: AxisFormat
    /** Price axis ticks, or 'none'. Default: nice ticks. */
    valueAxis?: TickSpec | 'none'
    /** Price axis labels, and the last close in the margin. Default: `format`. */
    valueAxisFormat?: AxisFormat
    /** Grid lines at the price ticks. Default true. */
    grid?: boolean
    /** Padding between candles, 0–1 of the step. Default 0.4. */
    padding?: number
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

const DEFAULT_HEIGHT = 280
const UP: Tone = 'gain'
const DOWN: Tone = 'loss'
/** Height of the last close's tag and the padding left and right of its text. */
const TAG_HEIGHT = 20
const TAG_PADDING = 8
const TAG_GAP = 4

/** One row as the chart reads it. */
interface Row {
  /** The period as the band scale knows it. */
  category: string
  /** The period on the axis: the date in `dateFormat`, else the period itself. */
  written: string
  /** The period's name in tooltips, announcements and the table: `label`, else `written`. */
  name: string
  candle: Candle | undefined
  volume: number
  /** `dateFormat` is set and the period is not a date. */
  undated: boolean
}

export function CandlestickChart<D>({
  data,
  x,
  open,
  high,
  low,
  close,
  volume,
  id,
  label,
  dateFormat,
  domain,
  lastClose = true,
  format,
  volumeFormat,
  axis = 'all',
  axisFormat,
  valueAxis = 'all',
  valueAxisFormat,
  grid = true,
  padding = 0.4,
  margin,
  height,
  children,
  dataTable = true,
  tooltip = true,
  ...chart
}: CandlestickChartProps<D>) {
  const warn = useMemo(() => createWarner(), [])
  const { create, date } = useFormat()
  const messages = useMessages()

  const rows = useMemo((): Row[] => {
    const getX = resolveAccessor(x)
    const getLabel = label ? resolveAccessor(label) : undefined
    const getOpen = resolveAccessor(open)
    const getHigh = resolveAccessor(high)
    const getLow = resolveAccessor(low)
    const getClose = resolveAccessor(close)
    const getVolume = volume ? resolveAccessor(volume) : undefined
    const times = dateFormat === undefined ? undefined : data.map((d, i) => toTime(getX(d, i)))
    // 'auto' writes the fields that tell neighbouring periods apart.
    const [t0, t1] = times ?? []
    const step = t0 !== undefined && t1 !== undefined && t1 !== t0 ? Math.abs(t1 - t0) : undefined
    const dateOf = times ? date(dateFormat, step === undefined ? undefined : { step }) : undefined
    return data.map((d, i) => {
      const raw = getX(d, i)
      const category = String(raw ?? '')
      const time = times?.[i]
      const written = dateOf && time !== undefined ? dateOf(time) : category
      return {
        category,
        written,
        name: getLabel ? String(getLabel(d, i) ?? '') : written,
        candle: readCandle(
          toNumber(getOpen(d, i)),
          toNumber(getHigh(d, i)),
          toNumber(getLow(d, i)),
          toNumber(getClose(d, i)),
        ),
        volume: getVolume ? toNumber(getVolume(d, i)) : Number.NaN,
        undated: times !== undefined && time === undefined,
      }
    })
  }, [data, x, label, open, high, low, close, volume, dateFormat, date])

  if (DEV) {
    const missing = rows.findIndex((row) => !row.candle)
    if (missing >= 0) {
      warn(
        'candle-value',
        `CandlestickChart skipped the row at index ${missing}: open, high, low and close must be numbers.`,
      )
    }
    const widened = rows.findIndex((row) => row.candle?.widened)
    if (widened >= 0) {
      warn(
        'candle-range',
        `CandlestickChart moved the high or low at index ${widened} to the open or close: the high was below, or the low above, one of them.`,
      )
    }
    if (new Set(rows.map((row) => row.category)).size < rows.length) {
      warn(
        'candle-period',
        'CandlestickChart `x` has repeated values; rows that share a period are drawn on top of each other.',
      )
    }
    if (rows.some((row) => row.undated)) {
      warn(
        'candle-date',
        'CandlestickChart `dateFormat` needs dates in `x`; a value that is not a date is written as it is.',
      )
    }
  }

  const valueTicks = typeof valueAxis === 'number' ? valueAxis : undefined
  const valueDomain = useMemo(
    (): readonly [number, number] =>
      domain ??
      priceDomain(
        rows.map((row) => row.candle),
        valueTicks,
      ),
    [domain, rows, valueTicks],
  )

  // Stable scale specs, so the chart keeps its scales (and the marks their layout) across renders.
  const band = useMemo(
    (): BandScaleSpec<D> => ({
      type: 'band',
      domain: rows.map((row) => row.category),
      padding,
      paddingOuter: padding / 2,
    }),
    [rows, padding],
  )
  const linear = useMemo((): LinearScaleSpec<D> => ({ domain: valueDomain }), [valueDomain])

  const showValueAxis = valueAxis !== 'none'
  const valueFmt: AxisFormat | undefined = valueAxisFormat ?? format
  // The last close, written like the price axis.
  let last: { value: number; text: string } | undefined
  if (lastClose) {
    for (let i = rows.length - 1; i >= 0 && !last; i--) {
      const candle = rows[i]?.candle
      if (!candle) continue
      const write =
        typeof valueFmt === 'function'
          ? (valueFmt as AxisFormatter)
          : create(isDateFormat(valueFmt) ? undefined : valueFmt)
      last = { value: candle.close, text: write(candle.close) }
    }
  }
  const tagWidth = last
    ? Math.ceil(estimateWidth({ label: last.text } as Tick)) + 2 * TAG_PADDING
    : 0
  const m: Margin = {
    top: 16,
    right: last ? tagWidth + TAG_GAP : 0,
    bottom: axis === 'none' ? 8 : 28,
    left: showValueAxis ? 40 : 0,
    ...margin,
  }

  // The period axis writes dates, or the periods themselves.
  const names = useMemo(() => new Map(rows.map((row) => [row.category, row.written])), [rows])
  const periodFormat: AxisFormat | undefined =
    axisFormat ??
    (dateFormat !== undefined ? (value) => names.get(String(value)) ?? String(value) : undefined)

  let table: DataTableSpec<D> | undefined
  if (dataTable) {
    const price = create(format)
    const amount = create(volumeFormat)
    const cell =
      (pick: (candle: Candle) => number) =>
      (_: D, i: number): string => {
        const candle = rows[i]?.candle
        return candle ? price(pick(candle)) : ''
      }
    table = {
      columns: [
        {
          header: headerOf(
            x,
            dateFormat === undefined
              ? (messages.headerPeriod ?? HEADER_PERIOD)
              : (messages.headerDate ?? HEADER_DATE),
          ),
          value: (_, i) => rows[i]?.name ?? '',
        },
        { header: headerOf(open, messages.open ?? OPEN), value: cell((c) => c.open) },
        { header: headerOf(high, messages.high ?? HIGH), value: cell((c) => c.high) },
        { header: headerOf(low, messages.low ?? LOW), value: cell((c) => c.low) },
        { header: headerOf(close, messages.close ?? CLOSE), value: cell((c) => c.close) },
        ...(volume
          ? [
              {
                header: headerOf(volume, messages.volume ?? VOLUME),
                value: (_: D, i: number) => {
                  const value = rows[i]?.volume ?? Number.NaN
                  return Number.isFinite(value) ? amount(value) : ''
                },
              },
            ]
          : []),
      ],
    }
  }

  return (
    <Chart<D>
      {...chart}
      data={data}
      dataTable={withTableOptions(table, dataTable)}
      x={band}
      y={linear}
      margin={m}
      height={height ?? (chart.aspectRatio === undefined ? DEFAULT_HEIGHT : undefined)}
    >
      <CandleMarks<D>
        rows={rows}
        id={id}
        hasVolume={volume !== undefined}
        format={format}
        volumeFormat={volumeFormat}
        grid={grid}
        valueAxis={valueAxis}
        valueFormat={valueFmt}
        last={last}
        tagWidth={tagWidth}
      >
        {children}
      </CandleMarks>
      {axis === 'none' ? null : <Axis side="bottom" ticks={axis} format={periodFormat} />}
      {tooltip ? <Tooltip content={tooltipContent(tooltip, false)} /> : null}
    </Chart>
  )
}

interface CandleMarksProps<D> {
  rows: readonly Row[]
  id: Accessor<D, Id> | undefined
  hasVolume: boolean
  format: FormatSpec | undefined
  volumeFormat: FormatSpec | undefined
  grid: boolean
  valueAxis: TickSpec | 'none'
  valueFormat: AxisFormat | undefined
  last: { value: number; text: string } | undefined
  tagWidth: number
  children: ReactNode
}

/** A candle where it is drawn. */
interface Spot {
  index: number
  id: Id
  row: Row
  candle: Candle
  /** Start of the candle's column, which is one step wide and holds its hit area. */
  column: number
  shape: ReturnType<typeof candleShape>
  /** The volume bar's top and height in px; undefined without a volume. */
  bar: { y: number; height: number } | undefined
}

/**
 * Inside <Chart>, where the scales exist. The plot is split into a price pane and, with `volume`,
 * a strip under it. The grid, the price axis and the caller's children read a context whose `y`
 * and `innerHeight` are the price pane's, so they stay clear of the volume; the period axis and
 * the tooltip keep the whole plot. One point and one hit area per candle, a column from the top
 * margin to the bottom one.
 */
function CandleMarks<D>({
  rows,
  id,
  hasVolume,
  format,
  volumeFormat,
  grid,
  valueAxis,
  valueFormat,
  last,
  tagWidth,
  children,
}: CandleMarksProps<D>) {
  const ctx = useChartContext('CandlestickChart')
  const data = ctx.data as readonly D[]
  const messages = useMessages()
  const ids = useMemo(() => resolveIds(data, id, ctx.warn), [data, id, ctx.warn])
  const fmt = useMemo(() => ctx.format(format), [ctx.format, format])
  const volumeFmt = useMemo(() => ctx.format(volumeFormat), [ctx.format, volumeFormat])
  const panes = useMemo(() => splitPanes(ctx.innerHeight, hasVolume), [ctx.innerHeight, hasVolume])
  const bandScale = ctx.x
  const outer = ctx.y

  // The price scale: the chart's own domain over the price pane only.
  const priceScale = useMemo(
    () =>
      outer.kind === 'linear' ? linearScale(outer.scale.domain(), [panes.price, 0]) : undefined,
    [outer, panes.price],
  )
  const priceCtx = useMemo(
    (): InternalChartContext | undefined =>
      priceScale && outer.kind === 'linear'
        ? { ...ctx, innerHeight: panes.price, y: { ...outer, scale: priceScale } }
        : undefined,
    [ctx, outer, priceScale, panes.price],
  )

  const spots = useMemo((): Spot[] => {
    if (bandScale.kind !== 'band' || !priceScale) return []
    const bandwidth = bandScale.scale.bandwidth()
    const step = bandScale.scale.step()
    let most = 0
    for (const row of rows) if (row.candle && row.volume > most) most = row.volume
    const found: Spot[] = []
    rows.forEach((row, index) => {
      const start = bandScale.scale(row.category)
      if (!row.candle || start === undefined) return
      const center = start + bandwidth / 2
      const size =
        panes.volume > 0 && most > 0 && row.volume > 0
          ? Math.max(1, (row.volume / most) * panes.volume)
          : 0
      found.push({
        index,
        id: ids[index] as Id,
        row,
        candle: row.candle,
        column: center - step / 2,
        shape: candleShape(priceScale, row.candle, center, bandwidth),
        bar: size > 0 ? { y: panes.volumeTop + panes.volume - size, height: size } : undefined,
      })
    })
    return found
  }, [rows, bandScale, priceScale, panes, ids])

  const texts = {
    open: messages.open ?? OPEN,
    high: messages.high ?? HIGH,
    low: messages.low ?? LOW,
    close: messages.close ?? CLOSE,
    volume: messages.volume ?? VOLUME,
    candle: messages.candle ?? CANDLE,
    candleVolume: messages.candleVolume ?? CANDLE_VOLUME,
  }
  const { open, high, low, close, volume, candle: spoken, candleVolume } = texts
  const points: ChartPoint[] = useMemo(
    () =>
      spots.map(({ index, id: pointId, row, candle, shape }) => {
        const prices = {
          open: fmt(candle.open),
          high: fmt(candle.high),
          low: fmt(candle.low),
          close: fmt(candle.close),
        }
        const traded = hasVolume && Number.isFinite(row.volume) ? volumeFmt(row.volume) : undefined
        const said = formatMessage(spoken, { label: row.name, ...prices })
        return {
          id: pointId,
          index,
          datum: data[index] as D,
          x: shape.x,
          y: shape.wickTop,
          label:
            traded === undefined
              ? said
              : `${said}, ${formatMessage(candleVolume, { value: traded })}`,
          segments: [
            { value: row.name },
            { label: open, value: prices.open },
            { label: high, value: prices.high },
            { label: low, value: prices.low },
            { label: close, value: prices.close, tone: candle.up ? UP : DOWN },
            ...(traded === undefined ? [] : [{ label: volume, value: traded }]),
          ],
        }
      }),
    [spots, data, fmt, volumeFmt, hasVolume, open, high, low, close, volume, spoken, candleVolume],
  )
  useRegisterPoints(points)

  if (bandScale.kind !== 'band' || !priceScale || !priceCtx) return null
  const step = bandScale.scale.step()
  const dimming = ctx.dimInactive && ctx.activeId !== null
  const showValueAxis = valueAxis !== 'none'
  const [r0, r1] = priceScale.range()
  const lastY = last ? priceScale(last.value) : undefined
  // A last close outside an explicit domain has no line.
  const lastVisible = lastY !== undefined && lastY >= Math.min(r0, r1) && lastY <= Math.max(r0, r1)

  return (
    <>
      <ChartContext.Provider value={priceCtx}>
        {/* The grid does not follow the price axis: without one it rules the default ticks. */}
        {grid ? <Grid ticks={showValueAxis ? valueAxis : 'all'} /> : null}
        {showValueAxis ? <Axis side="left" ticks={valueAxis} format={valueFormat} /> : null}
      </ChartContext.Provider>
      {panes.volume > 0 ? (
        <g data-ch-part="candle-volumes">
          {showValueAxis ? (
            <text
              data-ch-part="axis-label"
              x={-8}
              y={panes.volumeTop + panes.volume / 2}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {messages.volumeAxis ?? VOLUME_AXIS}
            </text>
          ) : null}
          {spots.map((spot) => {
            if (!spot.bar) return null
            const active = spot.id === ctx.activeId
            const tone = spot.candle.up ? UP : DOWN
            return (
              <rect
                key={spot.index}
                data-ch-part="candle-volume"
                data-ch-tone={tone}
                data-ch-direction={spot.candle.up ? 'up' : 'down'}
                data-ch-active={active ? 'true' : undefined}
                data-ch-dimmed={dimming && !active ? 'true' : undefined}
                style={toneVar(tone)}
                x={spot.shape.body.x}
                y={spot.bar.y}
                width={spot.shape.body.width}
                height={spot.bar.height}
              />
            )
          })}
          <line
            data-ch-part="candle-baseline"
            x1={0}
            x2={ctx.innerWidth}
            y1={panes.volumeTop + panes.volume}
            y2={panes.volumeTop + panes.volume}
          />
        </g>
      ) : null}
      <g data-ch-part="candles">
        {spots.map((spot) => {
          const active = spot.id === ctx.activeId
          const tone = spot.candle.up ? UP : DOWN
          const { shape } = spot
          return (
            <g
              key={spot.index}
              data-ch-part="candle"
              data-ch-tone={tone}
              data-ch-direction={spot.candle.up ? 'up' : 'down'}
              data-ch-active={active ? 'true' : undefined}
              data-ch-dimmed={dimming && !active ? 'true' : undefined}
              style={toneVar(tone)}
            >
              <line
                data-ch-part="candle-wick"
                x1={shape.x}
                x2={shape.x}
                y1={shape.wickTop}
                y2={shape.wickBottom}
              />
              <rect
                data-ch-part="candle-body"
                {...shape.body}
                rx={Math.min(1, shape.body.height / 2)}
              />
            </g>
          )
        })}
      </g>
      {last && lastVisible ? (
        <g data-ch-part="candle-last">
          <line
            data-ch-part="candle-last-line"
            x1={0}
            x2={ctx.innerWidth + TAG_GAP}
            y1={lastY}
            y2={lastY}
          />
          <g data-ch-part="candle-last-tag">
            <rect
              x={ctx.innerWidth + TAG_GAP}
              y={(lastY as number) - TAG_HEIGHT / 2}
              width={tagWidth}
              height={TAG_HEIGHT}
              rx={4}
            />
            <text
              x={ctx.innerWidth + TAG_GAP + tagWidth / 2}
              y={lastY}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {last.text}
            </text>
          </g>
        </g>
      ) : null}
      <ChartContext.Provider value={priceCtx}>{children}</ChartContext.Provider>
      <g>
        {spots.map((spot, k) => {
          const point = points[k] as ChartPoint
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: pointer-only hit area; keyboard selection lives on the focusable figure
            <rect
              key={spot.index}
              data-ch-part="bar-hit"
              data-ch-selectable={ctx.selectable ? 'true' : undefined}
              fill="transparent"
              x={spot.column}
              y={-ctx.margin.top}
              width={step}
              height={ctx.height}
              onPointerEnter={() => ctx.setActive(spot.id, 'pointer')}
              onClick={() => ctx.select(point)}
            />
          )
        })}
      </g>
    </>
  )
}
