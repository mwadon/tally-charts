// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * The public CSS surface: what users may style and override. Adding a token or a part is an API
 * change: add it here, document it on the docs theming page (apps/docs/content/theming.json), and
 * in the changeset.
 */
const TOKENS = [
  // Roles
  '--ch-accent',
  '--ch-accent-soft',
  '--ch-loss',
  '--ch-warn',
  '--ch-gain',
  '--ch-neutral',
  // Text and surfaces
  '--ch-ink',
  '--ch-ink-muted',
  '--ch-grid',
  '--ch-surface',
  '--ch-tooltip-bg',
  '--ch-tooltip-ink',
  '--ch-tooltip-shadow',
  // Hatching
  '--ch-hatch-angle',
  '--ch-hatch-width',
  '--ch-hatch-gap',
  '--ch-hatch-tint',
  // Share bar and zone meter
  '--ch-share-gap',
  '--ch-zone-marker',
  // Sequential: steer the levels with the base and the mixes; the levels are computed outputs.
  '--ch-seq-base',
  '--ch-seq-mix-1',
  '--ch-seq-mix-2',
  '--ch-seq-mix-3',
  '--ch-seq-mix-4',
  '--ch-seq-mix-5',
  '--ch-seq-1',
  '--ch-seq-2',
  '--ch-seq-3',
  '--ch-seq-4',
  '--ch-seq-5',
  '--ch-heatmap-cell-height',
  '--ch-heatmap-min-cell',
  // Misc
  '--ch-font-numeric',
  '--ch-radius',
  '--ch-duration',
  '--ch-ease',
  '--ch-dim-opacity',
  '--ch-tone-text-mix',
]

const PARTS = [
  'area',
  'area-edge',
  'area-group',
  'area-layer',
  'area-layers',
  'area-separator',
  'axis',
  'axis-label',
  'axis-title',
  'band',
  'bar',
  'bar-hit',
  'bar-track',
  'bars',
  'bubble',
  'bubble-ring',
  'bubbles',
  'bullet',
  'bullet-band',
  'bullet-bar',
  'bullet-forecast',
  'bullet-key',
  'bullet-key-item',
  'bullet-outline',
  'bullet-target',
  'callout',
  'candle',
  'candle-baseline',
  'candle-body',
  'candle-last',
  'candle-last-line',
  'candle-last-tag',
  'candle-volume',
  'candle-volumes',
  'candle-wick',
  'candles',
  'callout-stem',
  'column-highlight',
  'column-note',
  'column-total',
  'column-totals',
  'connector',
  'connectors',
  'cursor',
  'cursor-dot',
  'data-table',
  'delta',
  'delta-arrow',
  'delta-value',
  'donut',
  'donut-center-label',
  'donut-hit',
  'donut-list',
  'donut-name',
  'donut-percent',
  'donut-ring',
  'donut-row',
  'donut-rule',
  'donut-slice',
  'donut-swatch',
  'donut-total',
  'donut-value',
  'dot',
  'dot-count',
  'dot-count-dot',
  'dot-count-dots',
  'dot-count-label',
  'dot-ring',
  'dots',
  'empty',
  'end-label',
  'end-value',
  'forecast-label',
  'forecast-rule',
  'funnel',
  'funnel-area',
  'funnel-guide',
  'funnel-guide-inner',
  'funnel-guides',
  'funnel-hit',
  'funnel-name',
  'funnel-rate',
  'funnel-step',
  'funnel-value',
  'gantt',
  'gantt-axis',
  'gantt-bar',
  'gantt-baseline',
  'gantt-grid',
  'gantt-heading',
  'gantt-heading-rule',
  'gantt-hit',
  'gantt-key',
  'gantt-key-item',
  'gantt-milestone',
  'gantt-milestone-baseline',
  'gantt-name',
  'gantt-now',
  'gantt-now-label',
  'gantt-over',
  'gantt-row',
  'gantt-segment',
  'gantt-tick',
  'gantt-value',
  'grid',
  'grid-line',
  'group-label',
  'group-labels',
  'heatmap',
  'heatmap-cell',
  'heatmap-corner',
  'heatmap-grid',
  'heatmap-header',
  'heatmap-row',
  'heatmap-rowheader',
  'heatmap-scroll',
  'heatmap-total',
  'heatmap-total-header',
  'heatmap-total-row',
  'inline-bar',
  'inline-bar-fill',
  'inline-bar-target',
  'legend',
  'legend-count',
  'legend-item',
  'legend-label',
  'legend-swatch',
  'line',
  'line-dot',
  'line-group',
  'median',
  'median-label',
  'medians',
  'meter',
  'meter-fill',
  'meter-labels',
  'meter-min-label',
  'meter-target',
  'meter-target-label',
  'meter-track',
  'overlay',
  'pill-label',
  'pill-segment',
  'pill-value',
  'plot',
  'pointer-layer',
  'range-dot',
  'range-gap',
  'range-labels',
  'range-meter',
  'range-reference-label',
  'range-ring',
  'range-scale',
  'range-scale-max',
  'range-scale-min',
  'range-track',
  'range-value-label',
  'region',
  'row-divider',
  'row-dividers',
  'row-highlight',
  'row-label',
  'row-labels',
  'row-sublabel',
  'row-text',
  'runway',
  'runway-axis',
  'runway-cell',
  'runway-dot',
  'runway-head-row',
  'runway-icon',
  'runway-label',
  'runway-name',
  'runway-now',
  'runway-now-label',
  'runway-reset',
  'runway-reset-label',
  'runway-row',
  'runway-rows',
  'runway-status',
  'runway-status-line',
  'runway-strip',
  'share',
  'share-bar',
  'share-empty',
  'share-label',
  'share-list',
  'share-row',
  'share-segment',
  'share-swatch',
  'sparkline',
  'sparkline-area',
  'sparkline-endpoint',
  'sparkline-line',
  'sparkline-target',
  'share-value',
  'stat',
  'stat-caption',
  'stat-label',
  'stat-meta',
  'stat-value',
  'target',
  'target-group',
  'target-label',
  'tooltip',
  'tooltip-pill',
  'treemap',
  'treemap-group',
  'treemap-group-name',
  'treemap-group-total',
  'treemap-legend',
  'treemap-legend-title',
  'treemap-plot',
  'treemap-tile',
  'treemap-tile-name',
  'treemap-tile-value',
  'treemap-tooltip',
  'value-label',
  'value-label-pill',
  'value-labels',
  'zone-meter',
  'zone-meter-label',
  'zone-meter-labels',
  'zone-meter-marker',
  'zone-meter-track',
  'zone-meter-zone',
]

/**
 * `data-ch-*` state and variant attributes (besides `data-ch-part`): public like the parts, so
 * renaming one is an API change.
 */
const STATES = [
  'active',
  'animate',
  'colored',
  'dashed',
  'dimmed',
  'direction',
  'fill',
  'focus',
  'hollow',
  'kind',
  'labels',
  'layout',
  'level',
  'marker',
  'muted',
  'orientation',
  'outline',
  'palette',
  'peak',
  'placement',
  'reached',
  'root',
  'selectable',
  'selected',
  'series',
  'seq-tone',
  'shape',
  'side',
  'size',
  'soft',
  'state',
  'theme',
  'tone',
  'tone-text',
  'totals',
  'unmeasured',
  'variant',
  'weakest',
]

/** Classes theme.css may still select: private plumbing, never documented. */
const PRIVATE_CLASSES = ['ch-fillable', 'ch-overlay', 'ch-sr-only', 'ch-svg', 'ch-tooltip']

const src = new URL('..', import.meta.url).pathname
const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8')

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sources(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}
const code = sources(src).map((file) => readFileSync(file, 'utf8'))

/** `--ch-…` names, skipping template literals such as `--ch-${tone}`. */
const TOKEN = /--ch-[a-z0-9]+(?:-[a-z0-9]+)*(?![a-z0-9-]|\$)/g
const unique = (values: Iterable<string>) => [...new Set(values)].sort()

describe('the public CSS surface', () => {
  it('uses exactly the listed --ch-* tokens, in theme.css and in components', () => {
    const used = unique([css, ...code].flatMap((text) => text.match(TOKEN) ?? []))
    expect(used).toEqual(unique(TOKENS))
  })

  it('uses exactly the listed data-ch-part values', () => {
    const parts = [css, ...code].flatMap((text) =>
      [...text.matchAll(/data-ch-part(?:="|': ')([a-z-]+)/g)].map((m) => m[1] ?? ''),
    )
    expect(unique(parts)).toEqual(unique(PARTS))
  })

  it('uses exactly the listed data-ch-* state attributes', () => {
    const states = [css, ...code].flatMap((text) =>
      [...text.matchAll(/data-ch-([a-z0-9]+(?:-[a-z0-9]+)*)/g)].map((m) => m[1] ?? ''),
    )
    expect(unique(states.filter((name) => name !== 'part'))).toEqual(unique(STATES))
  })

  it('styles sub-parts through data-ch-part, not classes', () => {
    const classes = unique([...css.matchAll(/\.(ch-[a-z-]+)(?![\w-])/g)].map((m) => m[1] ?? ''))
    expect(classes.filter((c) => !PRIVATE_CLASSES.includes(c))).toEqual([])
  })

  it('keeps private variables in the --_ch- namespace', () => {
    for (const name of ['--_ch-swatch-color', '--_ch-range-ref', '--_ch-heatmap-columns']) {
      expect(css).toContain(name)
    }
    expect(css).toContain('--_ch-seq-ink-strong')
    // Neither the stylesheet nor a component uses the pre-0.6 private names.
    for (const text of [css, ...code]) {
      expect(text).not.toMatch(/--ch-(?:swatch-color|range-ref|heatmap-columns|seq-ink)/)
      expect(text).not.toMatch(/data-ch-dir\b/)
    }
  })
})
