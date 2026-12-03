import { describe, expect, it } from 'vitest'
import { CHAR_WIDTH } from '../../core/text'
import {
  labelRoom,
  lineWidth,
  resolveLayout,
  rowFit,
  STACK_SUBTEXT,
  STACK_TEXT,
  STACK_TEXT_SHIFT,
  stackedTextSpace,
  subWidth,
  TEXT_GAP,
  valueSpace,
} from './row-layout'

const columns = { top: 0, bottom: 0, left: 160, right: 96 }

describe('resolveLayout', () => {
  it("stacks 'auto' when the plot between the columns is under 120 px", () => {
    expect(resolveLayout('auto', 160 + 96 + 120, columns)).toBe('columns')
    expect(resolveLayout('auto', 160 + 96 + 119, columns)).toBe('stacked')
  })
  it('keeps an explicit layout at any width', () => {
    expect(resolveLayout('columns', 10, columns)).toBe('columns')
    expect(resolveLayout('stacked', 2000, columns)).toBe('stacked')
  })
})

describe('text room', () => {
  it('estimates first lines a pixel per character wider than second lines', () => {
    expect(lineWidth('abcd')).toBe(4 * (CHAR_WIDTH + 1))
    expect(subWidth('abcd')).toBe(4 * CHAR_WIDTH)
  })
  it('gives the values their widest line plus the gap, or nothing when hidden', () => {
    expect(valueSpace(true, ['ab', 'abcdef'], ['abc'])).toBe(lineWidth('abcdef') + TEXT_GAP)
    expect(valueSpace(true, ['a'], ['abcdefghij'])).toBe(subWidth('abcdefghij') + TEXT_GAP)
    expect(valueSpace(false, ['abcdef'], ['abc'])).toBe(0)
  })
  it('gives the label the column less 16 px, or stacked, what the values leave', () => {
    expect(labelRoom(false, 640, 50, 160)).toBe(144)
    expect(labelRoom(true, 300, 50, 160)).toBe(250)
  })
  it('sizes the stacked text block with one or two lines', () => {
    expect(stackedTextSpace(false)).toBe(STACK_TEXT)
    expect(stackedTextSpace(true)).toBe(STACK_TEXT + STACK_SUBTEXT)
    expect(STACK_TEXT_SHIFT).toBe(STACK_TEXT / 2 - 4)
  })
})

describe('rowFit', () => {
  const base = {
    layout: 'auto' as const,
    labelWidth: 160,
    valueWidth: 96,
    margin: undefined,
    rowHeight: 60,
    textSpace: 44,
    rows: 4,
    height: undefined,
  }
  it('lays out columns from the label and value widths', () => {
    const { stacked, layoutFor } = rowFit(base)
    expect(stacked(640)).toBe(false)
    expect(layoutFor(640)).toEqual({ margin: columns, height: 240 })
  })
  it('stacks with zero margins and rows grown by the text block', () => {
    const { stacked, layoutFor } = rowFit(base)
    expect(stacked(300)).toBe(true)
    expect(layoutFor(300)).toEqual({
      margin: { top: 0, bottom: 0, left: 0, right: 0 },
      height: 4 * 104,
    })
  })
  it('lets the user margin and height win, and keeps one row of height for no rows', () => {
    const fit = rowFit({ ...base, margin: { top: 10, left: 100 }, height: 500 })
    expect(fit.layoutFor(640)).toEqual({
      margin: { top: 10, bottom: 0, left: 100, right: 96 },
      height: 500,
    })
    expect(rowFit({ ...base, rows: 0 }).layoutFor(640).height).toBe(60)
    expect(rowFit({ ...base, margin: { top: 10 } }).layoutFor(300).margin.top).toBe(10)
  })
})
