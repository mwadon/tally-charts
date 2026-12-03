import { CHAR_WIDTH } from '../../core/text'
import type { ChartFit } from '../Chart'
import type { Margin } from '../context'

// Internal: the columns-or-stacked row layout ComparisonBars and BulletChart share.

export type RowLayout = 'auto' | 'columns' | 'stacked'

/** Narrowest plot, in px, before 'auto' stacks the rows. */
export const MIN_PLOT = 120
/** Stacked rows: room above the marks for the first text line, and for the second, in px. */
export const STACK_TEXT = 26
export const STACK_SUBTEXT = 18
/** Stacked rows: how far the text block moves down from the top of the row, in px. */
export const STACK_TEXT_SHIFT = 9
/** Stacked rows: space between text columns, in px. */
export const TEXT_GAP = 12
/** Columns: the label column keeps this much free at its right, in px. */
const LABEL_PADDING = 16

/** The layout for a chart width: 'auto' stacks when the plot between the columns is too narrow. */
export function resolveLayout(
  layout: RowLayout,
  width: number,
  columns: Margin,
): 'columns' | 'stacked' {
  if (layout !== 'auto') return layout
  return width - columns.left - columns.right < MIN_PLOT ? 'stacked' : 'columns'
}

/** Rough widths of 15px label text and 13px second-line text, in px, on the safe side. */
export const lineWidth = (text: string) => text.length * (CHAR_WIDTH + 1)
export const subWidth = (text: string) => text.length * CHAR_WIDTH

/**
 * Stacked rows: the room the values take at the right of the text block, from the widest first
 * line and second line, plus the gap to the label. 0 when the values are not shown.
 */
export function valueSpace(
  shown: boolean,
  lines: readonly string[],
  subs: readonly string[],
): number {
  if (!shown) return 0
  return Math.max(0, ...lines.map(lineWidth), ...subs.map(subWidth)) + TEXT_GAP
}

/** The longest label in px: the label column, or stacked, the chart width the values leave. */
export function labelRoom(
  stacked: boolean,
  width: number,
  values: number,
  labelWidth: number,
): number {
  return stacked ? width - values : labelWidth - LABEL_PADDING
}

/** Stacked rows: the height of the text block, with one line or two. */
export const stackedTextSpace = (twoLines: boolean) => STACK_TEXT + (twoLines ? STACK_SUBTEXT : 0)

export interface RowFitOptions {
  layout: RowLayout
  /** Width of the label column, in px. */
  labelWidth: number
  /** Width of the value column, in px; 0 without values. */
  valueWidth: number
  /** The user's margin, which wins over the computed one in both layouts. */
  margin: Partial<Margin> | undefined
  rowHeight: number
  /** Extra height of a stacked row, for its text block. */
  textSpace: number
  rows: number
  /** A fixed chart height that wins over the row count. */
  height: number | undefined
}

/**
 * Whether a width stacks, and the chart's margins and height at a width: the label and value
 * columns become margins; stacked, the margins are 0 and each row grows by its text block.
 */
export function rowFit(options: RowFitOptions): {
  stacked: (width: number) => boolean
  layoutFor: (width: number) => ChartFit
} {
  const { layout, margin, rowHeight, textSpace, rows, height } = options
  const columns: Margin = {
    top: 0,
    bottom: 0,
    left: options.labelWidth,
    right: options.valueWidth,
    ...margin,
  }
  const stackedMargin: Margin = { top: 0, bottom: 0, left: 0, right: 0, ...margin }
  const stacked = (width: number) => resolveLayout(layout, width, columns) === 'stacked'
  // The chart measures its width first; then the rows lay out as columns or stacked.
  const layoutFor = (width: number): ChartFit => {
    const isStacked = stacked(width)
    const m = isStacked ? stackedMargin : columns
    const rowH = isStacked ? rowHeight + textSpace : rowHeight
    return { margin: m, height: height ?? Math.max(1, rows) * rowH + m.top + m.bottom }
  }
  return { stacked, layoutFor }
}
