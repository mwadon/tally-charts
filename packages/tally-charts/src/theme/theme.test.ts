// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TONES } from '../core/types'

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8')

type Rgb = [number, number, number]

/** Custom properties declared in the first rule whose selector list matches `selector`. */
function declarations(selector: RegExp): Map<string, string> {
  const body = css.match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`))?.[1] ?? ''
  // Values on one line, as the formatter may wrap a long color-mix().
  const flat = (v: string) =>
    v.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim()
  return new Map(
    [...body.matchAll(/(--_?ch-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', flat(m[2] ?? '')]),
  )
}

function hex(value: string | undefined): Rgb {
  const h = value === '#fff' ? '#ffffff' : value === '#000' ? '#000000' : (value ?? '')
  expect(h).toMatch(/^#[0-9a-f]{6}$/i)
  return [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as Rgb
}

/** color-mix(in srgb, a p%, b) for opaque colors, rounded to 8 bits like the browser. */
const mix = (a: Rgb, p: number, b: Rgb): Rgb =>
  a.map((v, i) => Math.round(v * p + (b[i] as number) * (1 - p))) as Rgb

function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

const THEMES = {
  light: declarations(/:root,\s*\[data-ch-theme="light"\]/),
  dark: declarations(/\n\[data-ch-theme="dark"\]/),
}
const SEQ = declarations(
  /\[data-ch-root\],\s*\[data-ch-part="legend"\],\s*\[data-ch-part="heatmap"\],\s*\[data-ch-part="runway"\],\s*\[data-ch-part="donut"\]/,
)
const LEVELS = [1, 2, 3, 4, 5] as const

const toHex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`

/**
 * A custom property value as the browser computes it: every `var()` replaced from `env` (or its
 * fallback), then every `color-mix(in srgb, #a p%, #b)` evaluated to a hex color.
 */
function resolve(value: string, env: ReadonlyMap<string, string>): string {
  let out = value
  for (let guard = 0; guard < 100 && out.includes('var('); guard++) {
    // The last var( has no var( inside it.
    const start = out.lastIndexOf('var(')
    let depth = 0
    let end = start + 3
    for (; end < out.length; end++) {
      if (out[end] === '(') depth++
      if (out[end] === ')' && --depth === 0) break
    }
    const inner = out.slice(start + 4, end)
    const comma = inner.indexOf(',')
    const name = (comma < 0 ? inner : inner.slice(0, comma)).trim()
    const fallback = comma < 0 ? undefined : inner.slice(comma + 1).trim()
    const found = env.get(name) ?? fallback
    expect(found, `${name} in ${value}`).toBeDefined()
    out = out.slice(0, start) + found + out.slice(end + 1)
  }
  const MIX = /color-mix\(in srgb, (#[0-9a-f]{3,6}) ([\d.]+)%, (#[0-9a-f]{3,6})\)/i
  for (let guard = 0; guard < 20 && MIX.test(out); guard++) {
    out = out.replace(MIX, (_, a: string, p: string, b: string) =>
      toHex(mix(hex(a), Number.parseFloat(p) / 100, hex(b))),
    )
  }
  return out
}

/** The custom properties a heatmap or legend sees in a theme, under a `data-ch-seq-tone`. */
function seqEnv(theme: keyof typeof THEMES, tone?: string): Map<string, string> {
  const toneRule = tone ? declarations(new RegExp(`\\[data-ch-seq-tone="${tone}"\\]`)) : []
  return new Map([...THEMES[theme], ...toneRule])
}

/** The five level colors of a ramp. */
function ramp(theme: keyof typeof THEMES, tone?: string): Rgb[] {
  const env = seqEnv(theme, tone)
  return LEVELS.map((level) => hex(resolve(SEQ.get(`--ch-seq-${level}`) ?? '', env)))
}

const MATRIX = (Object.keys(THEMES) as (keyof typeof THEMES)[]).flatMap((theme) =>
  TONES.flatMap((tone) => LEVELS.map((level) => ({ theme, tone, level }))),
)

const STEP_MATRIX = MATRIX.filter(({ level }) => level < 5)

const TONE_MATRIX = (Object.keys(THEMES) as (keyof typeof THEMES)[]).flatMap((theme) =>
  TONES.map((tone) => ({ theme, tone })),
)
/** Share of the tone in toned text and outlines (`--ch-tone-text-mix`), 0–1. */
const TEXT_MIX =
  Number.parseFloat(declarations(/\n:root(?=\s*\{)/).get('--ch-tone-text-mix') ?? '') / 100
/** The color toned text and the outlines of soft and hatched marks are painted in. */
const inked = (theme: keyof typeof THEMES, tone: string) =>
  mix(hex(THEMES[theme].get(`--ch-${tone}`)), TEXT_MIX, hex(THEMES[theme].get('--ch-ink')))

/** The forced-colors block, and the stylesheet before it (the themes). */
const FORCED_AT = css.indexOf('@media (forced-colors: active)')
const themed = css.slice(0, FORCED_AT)
/** The three theme blocks, before the vivid palette that restyles three of their tokens. */
const PALETTE_AT = css.indexOf('/* ---------- Palette: vivid')
const themeBlocks = themed.slice(0, PALETTE_AT)
const forced = css.slice(FORCED_AT)

describe('theme.css', () => {
  it('keeps theme-dependent colours out of the theme-independent :root block', () => {
    // A var(--ch-ink) there resolves once on :root, so a nested data-ch-theme would inherit the wrong colour.
    const block = css.match(/Theme-independent tokens -+ \*\/\s*:root\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(block).toContain('--ch-share-gap')
    expect(block).not.toMatch(
      /var\(--ch-(ink|ink-muted|surface|grid|accent|accent-soft|warn|neutral|gain|loss)\b/,
    )
  })

  it('resolves the ZoneMeter marker colour on the marker, so it follows the nearest theme', () => {
    const rule = css.match(/\[data-ch-part="zone-meter-marker"\] \{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/background: var\(--ch-zone-marker, var\(--ch-ink\)\)/)
  })

  it.each(TONES)('defines --ch-%s for light, system dark and forced dark', (tone) => {
    expect(themeBlocks.match(new RegExp(`--ch-${tone}:`, 'g')) ?? []).toHaveLength(3)
  })

  it.each([
    '--ch-ink:',
    '--ch-ink-muted:',
    '--ch-grid:',
    '--ch-surface:',
    '--ch-tooltip-bg:',
    '--ch-tooltip-ink:',
  ])('defines %s in all three theme blocks', (token) => {
    expect(themeBlocks.split(token).length - 1).toBe(3)
  })

  it('maps the color tokens onto system colors in forced-colors mode', () => {
    expect(FORCED_AT).toBeGreaterThan(0)
    const tokens = new Map(
      [...forced.matchAll(/(--ch-[\w-]+):\s*([A-Za-z]+);/g)].map((m) => [m[1], m[2]]),
    )
    expect(Object.fromEntries(tokens)).toEqual({
      '--ch-accent': 'Highlight',
      '--ch-accent-soft': 'GrayText',
      '--ch-loss': 'CanvasText',
      '--ch-warn': 'CanvasText',
      '--ch-gain': 'CanvasText',
      '--ch-neutral': 'GrayText',
      '--ch-ink': 'CanvasText',
      '--ch-ink-muted': 'GrayText',
      '--ch-grid': 'GrayText',
      '--ch-surface': 'Canvas',
      '--ch-tooltip-bg': 'Canvas',
      '--ch-tooltip-ink': 'CanvasText',
    })
    // Later than, and at least as specific as, every theme block it overrides.
    expect(forced).toMatch(
      /:root,\s*:root:not\(\[data-ch-theme="light"\]\),\s*\[data-ch-theme\] \{/,
    )
  })

  it('keeps runway cells, marks and the focused row visible in forced-colors mode', () => {
    for (const selector of [
      '[data-ch-part="runway-cell"]',
      '[data-ch-part="runway-cell"][data-ch-state="empty"]',
      '[data-ch-part="runway-dot"]',
      '[data-ch-part="runway-reset"]',
      '[data-ch-part="runway-row"][data-ch-selected="true"]',
      '[data-ch-part="runway-rows"]:focus-visible [data-ch-part="runway-row"][data-ch-focus="true"] {\n    outline: 2px solid Highlight;',
    ]) {
      expect(forced).toContain(selector)
    }
  })

  it('puts the runway rules before the forced-colors block', () => {
    expect(css.indexOf('/* ---------- Runway ---------- */')).toBeLessThan(FORCED_AT)
    expect(css.lastIndexOf('/* ---------- Forced colors')).toBeGreaterThan(
      css.indexOf('/* ---------- Runway ---------- */'),
    )
  })

  it('keeps runway text at 4.5:1 and empty-cell outlines at 3:1 against the surface', () => {
    const runway = css.slice(css.indexOf('/* ---------- Runway ---------- */'), FORCED_AT)
    const rule = (selector: string) => {
      const at = runway.indexOf(`${selector} {`)
      expect(at).toBeGreaterThanOrEqual(0)
      return runway.slice(at, runway.indexOf('}', at))
    }
    // A muted row is muted ink, not muted ink faded further.
    const muted = runway.slice(runway.indexOf('[data-ch-part="runway-row"][data-ch-muted="true"]'))
    expect(muted.slice(0, muted.indexOf('}'))).not.toMatch(/^\s*opacity:/m)
    expect(rule('[data-ch-part="runway-cell"][data-ch-state="empty"]')).not.toContain(
      'stroke-opacity',
    )
    // Muted text on a selected or hovered row: 5% ink keeps it at 4.56:1 in the light theme.
    for (const state of ['[data-ch-active="true"]', '[data-ch-selected="true"]']) {
      const share = rule(`[data-ch-part="runway-row"]${state}`).match(/var\(--ch-ink\) (\d+)%/)
      expect(Number(share?.[1])).toBeLessThanOrEqual(5)
    }
  })

  it('gives the runway reset label a surface halo, Canvas in forced colors', () => {
    const runway = css.slice(css.indexOf('/* ---------- Runway ---------- */'), FORCED_AT)
    expect(runway).toMatch(
      /\[data-ch-part="runway-reset-label"\] \{\s*paint-order: stroke;\s*stroke: var\(--ch-surface\);\s*stroke-width: 3px;\s*stroke-linejoin: round;/,
    )
    expect(forced).toMatch(/\[data-ch-part="runway-reset-label"\] \{\s*stroke: Canvas;/)
  })

  it('keeps HTML marks visible and levels distinct in forced-colors mode', () => {
    for (const part of [
      'legend-swatch',
      'meter-fill',
      'inline-bar-fill',
      'range-dot',
      'range-gap',
      'dot-count-dot',
    ]) {
      expect(forced).toMatch(
        new RegExp(`\\[data-ch-part="${part}"\\][^{]*\\{[^}]*forced-color-adjust: none`),
      )
    }
    for (const level of [2, 3, 4, 5]) {
      expect(forced).toContain(`)[data-ch-level="${level}"] {\n    border-width: ${level}px;`)
    }
    expect(forced).toMatch(/\.ch-svg text \{\s*fill: CanvasText;/)
    expect(forced).toMatch(
      /\[data-ch-part="heatmap-cell"\]\[data-ch-peak="true"\] \{\s*box-shadow: none;/,
    )
  })

  it('gives a focused heatmap cell a transparent outline that forced colors can paint', () => {
    expect(themed).toMatch(
      /\[data-ch-part="heatmap-cell"\]:focus-visible \{\s*outline: 2px solid transparent;\s*outline-offset: 2px;/,
    )
    // Not at rest: forced colors would paint a resting outline around every cell.
    expect(themed).toMatch(/\[data-ch-part="heatmap-cell"\] \{[^}]*outline: none;/)
  })

  it('rings the active and the focused treemap tile in ink, Highlight in forced colors', () => {
    const ring =
      /\[data-ch-part="treemap-tile"\]\[data-ch-active="true"\],\s*\[data-ch-part="treemap-tile"\]:focus-visible \{\s*z-index: 1;\s*outline: 2px solid var\(--ch-ink\);\s*outline-offset: 2px;/
    expect(themed).toMatch(ring)
    expect(forced).toMatch(
      /\[data-ch-part="treemap-tile"\]\[data-ch-active="true"\],\s*\[data-ch-part="treemap-tile"\]:focus-visible \{\s*outline: 2px solid Highlight;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tile"\]\[data-ch-selectable="true"\] \{\s*cursor: pointer;/,
    )
    // The tooltip sits over the raised tile and keeps the pill's pointer behaviour.
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tooltip"\] \{\s*z-index: 2;\s*pointer-events: auto;/,
    )
  })

  it('never draws a treemap tile larger than its rect', () => {
    // A tile without text has no padding to floor its size at 16 × 12 px.
    expect(themed).toMatch(/\[data-ch-part="treemap-tile"\]:empty \{\s*padding: 0;\s*\}/)
    // In forced colors such a tile draws its level border on an overlay the tile clips, so a
    // 5 px border cannot widen a 2 px tile.
    expect(forced).toMatch(/\[data-ch-part="treemap-tile"\]:empty \{\s*border-style: none;\s*\}/)
    expect(forced).toMatch(
      /\[data-ch-part="treemap-tile"\]:empty::after \{\s*position: absolute;\s*inset: 0;\s*box-sizing: border-box;\s*border: 1px solid CanvasText;\s*border-radius: inherit;\s*content: "";\s*pointer-events: none;\s*\}/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="treemap-tile"\]\[data-ch-level="0"\]:empty::after \{\s*border-style: dashed;/,
    )
    for (const level of [2, 3, 4, 5]) {
      expect(forced).toContain(
        `[data-ch-part="treemap-tile"][data-ch-level="${level}"]:empty::after {\n    border-width: ${level}px;`,
      )
    }
  })

  it('keeps the treemap tooltip hoverable above or below its tile and click-through inside it', () => {
    // A transparent bridge over the 6 px gap on the side of the tile.
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tooltip"\]\[data-ch-placement="above"\]::before,\s*\[data-ch-part="treemap-tooltip"\]\[data-ch-placement="below"\]::before \{\s*position: absolute;\s*right: 0;\s*left: 0;\s*height: 6px;\s*content: "";/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tooltip"\]\[data-ch-placement="above"\]::before \{\s*top: 100%;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tooltip"\]\[data-ch-placement="below"\]::before \{\s*bottom: 100%;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="treemap-tooltip"\]\[data-ch-placement="inside"\] \{\s*pointer-events: none;/,
    )
  })

  it('clips an unmeasured treemap plot and isolates its stacking', () => {
    expect(themed).toMatch(
      /\[data-ch-part="treemap-plot"\] \{\s*position: relative;\s*isolation: isolate;\s*\}/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="treemap-plot"\]\[data-ch-unmeasured\] \{\s*overflow: hidden;\s*\}/,
    )
  })

  it.each([
    '--ch-hatch-angle:',
    '--ch-hatch-width:',
    '--ch-hatch-gap:',
    '--ch-seq-5:',
    '--ch-duration:',
    '--ch-ease:',
    '--ch-dim-opacity:',
    '--ch-radius:',
    '--ch-font-numeric:',
    '--ch-tone-text-mix:',
  ])('defines %s', (token) => {
    expect(css).toContain(token)
  })

  it('keeps connectors, column highlights and areas out of pointer events', () => {
    const rule = css.match(/\[data-ch-part="bar"\],[\s\S]*?\{([^}]*)\}/)
    expect(rule?.[0]).toContain('[data-ch-part="column-highlight"]')
    expect(rule?.[0]).toContain('[data-ch-part="connector"]')
    expect(rule?.[0]).toContain('[data-ch-part="area"]')
    expect(rule?.[0]).toContain('[data-ch-part="dot"]')
    expect(rule?.[0]).toContain('[data-ch-part="dot-ring"]')
    expect(rule?.[0]).toContain('[data-ch-part="median"]')
    for (const part of [
      'line',
      'line-dot',
      'band',
      'grid-line',
      'region',
      'area-layer',
      'area-edge',
      'area-separator',
      'forecast-rule',
    ]) {
      expect(rule?.[0]).toContain(`[data-ch-part="${part}"]`)
    }
    expect(rule?.[1]).toContain('pointer-events: none')
  })

  it('draws stacked area separators, hatched edges and the forecast rule and label', () => {
    expect(themed).toMatch(
      /\[data-ch-part="area-separator"\] \{\s*stroke: var\(--ch-surface\);\s*stroke-width: 2;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="area-edge"\] \{\s*stroke: color-mix\(in srgb, var\(--_ch-swatch-color\) var\(--ch-tone-text-mix\), var\(--ch-ink\)\);\s*stroke-width: 1\.5;/,
    )
    // The rule and the label share the target's and the axis labels' rules.
    expect(themed).toMatch(
      /\[data-ch-part="target"\],\s*\[data-ch-part="forecast-rule"\] \{\s*stroke: var\(--ch-ink\);[^}]*stroke-dasharray: 3 3;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="target-label"\],\s*\[data-ch-part="forecast-label"\],\s*\[data-ch-part="end-label"\],\s*\[data-ch-part="funnel-name"\],\s*\[data-ch-part="donut-center-label"\] \{\s*fill: var\(--ch-ink-muted\);/,
    )
    expect(forced).toMatch(/\[data-ch-part="forecast-label"\],[\s\S]*?\) \{\s*fill: GrayText;/)
  })

  it('styles the funnel ribbon, guides and headers from the shared rules and tokens', () => {
    const quietParts = css.match(/\[data-ch-part="bar"\],[\s\S]*?\{([^}]*)\}/)?.[0] ?? ''
    for (const part of ['funnel-area', 'funnel-guide', 'funnel-guide-inner']) {
      expect(quietParts).toContain(`[data-ch-part="${part}"]`)
    }
    expect(themed).toMatch(
      /\[data-ch-animate="true"\] \[data-ch-part="area"\],\s*\[data-ch-animate="true"\] \[data-ch-part="funnel-area"\],\s*\[data-ch-animate="true"\] \[data-ch-part="donut-slice"\],[^{]*\{\s*animation: ch-fade/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="funnel-area"\]\[data-ch-series\] \{\s*stroke: var\(--ch-surface\);\s*stroke-width: 1px;\s*stroke-linejoin: round;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="grid-line"\],\s*\[data-ch-part="funnel-guide"\],\s*\[data-ch-part="donut-rule"\],[^{]*\{\s*stroke: var\(--ch-grid\);\s*stroke-width: 1;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="funnel-guide-inner"\] \{\s*stroke: var\(--ch-surface\);\s*stroke-opacity: 0\.45;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="funnel-value"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 18px;\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-orientation="vertical"\] \[data-ch-part="funnel-name"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 13px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="funnel-rate"\]\[data-ch-weakest="true"\] \{\s*fill: color-mix\(in srgb, var\(--ch-loss\) var\(--ch-tone-text-mix\), var\(--ch-ink\)\);\s*font-weight: 600;/,
    )
    // A horizontal step name stays muted in forced colors, like the axis labels it joins.
    expect(forced).toMatch(
      /\[data-ch-orientation="horizontal"\] \[data-ch-part="funnel-name"\],[\s\S]*?\) \{\s*fill: GrayText;/,
    )
  })

  it('fills donut slices and swatches from the ramp of their tone, the neutral level from the neutral ramp', () => {
    // The donut group resolves the levels, so data-ch-seq-tone on it picks the tone's ramp.
    expect(css).toMatch(/\[data-ch-part="runway"\],\s*\[data-ch-part="donut"\] \{\s*--ch-seq-1:/)
    for (const level of [5, 4, 3, 2]) {
      expect(themed).toContain(
        `:is([data-ch-part="donut-slice"], [data-ch-part="donut-swatch"])[data-ch-level="${level}"] {\n  fill: var(--ch-seq-${level});`,
      )
    }
    expect(themed).toContain(
      ':is([data-ch-part="donut-slice"], [data-ch-part="donut-swatch"])[data-ch-level="neutral"] {\n  fill: color-mix(in srgb, var(--ch-neutral) var(--_ch-seq-neutral-3), var(--ch-surface));',
    )
    // Forced colors: one system colour, the tone's, as bars; as specific as the level rules.
    expect(forced).toMatch(
      /:is\(\[data-ch-part="donut-slice"\], \[data-ch-part="donut-swatch"\]\)\[data-ch-level\] \{\s*fill: var\(--_ch-tone-paint\);/,
    )
  })

  it('styles the donut centre and list text from the shared rules and tokens', () => {
    expect(themed).toMatch(
      /\[data-ch-part="donut-total"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 28px;\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="donut-total"\]\[data-ch-size="small"\] \{\s*font-size: 20px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="donut-name"\],\s*\[data-ch-part="donut-percent"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 13px;/,
    )
    expect(themed).toMatch(/\[data-ch-part="donut-percent"\] \{\s*font-weight: 600;/)
    expect(themed).toMatch(
      /\[data-ch-part="row-sublabel"\],\s*\[data-ch-part="donut-value"\] \{\s*fill: var\(--ch-ink-muted\);\s*font-size: 13px;/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="donut-center-label"\],\s*\[data-ch-part="donut-value"\]\s*\) \{\s*fill: GrayText;/,
    )
  })

  it('marks the active donut slice by dimming the others and the active row name at 600', () => {
    // Bold name of the active list row; text never dims.
    expect(themed).toMatch(
      /\[data-ch-part="donut-row"\]\[data-ch-active="true"\] \[data-ch-part="donut-name"\] \{\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="donut-slice"\]\[data-ch-selectable="true"\],\s*\[data-ch-part="donut-hit"\]\[data-ch-selectable="true"\] \{\s*cursor: pointer;/,
    )
    // Forced colors, as bars: every slice is the tone's system colour, and the dimmed opacity
    // (which forced colors keep) is what sets the active slice apart; nothing resets it.
    expect(forced).not.toMatch(/data-ch-dimmed/)
    expect(forced).not.toMatch(/donut-(slice|swatch)[^{]*\{[^}]*opacity/)
  })

  it('styles the gantt from the shared rules and tokens', () => {
    // Segments paint inline like bars; a hatched one gets the inked outline of hatched bars.
    const outline = css.match(/\[data-ch-part="bar"\]\[data-ch-fill="hatch"\],[^{]*\{/)?.[0]
    expect(outline).toContain('[data-ch-part="gantt-segment"][data-ch-fill="hatch"]')
    expect(themed).toMatch(
      /\[data-ch-part="gantt-grid"\],\s*\[data-ch-part="gantt-heading-rule"\],\s*\[data-ch-part="grid-line"\],[^{]*\{\s*stroke: var\(--ch-grid\);\s*stroke-width: 1;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-tick"\],\s*\[data-ch-part="axis-label"\],[^{]*\{\s*fill: var\(--ch-ink-muted\);\s*font-size: 12px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-name"\],\s*\[data-ch-part="gantt-heading"\] text,\s*\[data-ch-part="donut-name"\],[^{]*\{\s*fill: var\(--ch-ink\);\s*font-size: 13px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-heading"\] text,\s*\[data-ch-part="donut-percent"\] \{\s*font-weight: 600;/,
    )
    expect(themed).toMatch(/\[data-ch-part="gantt-baseline"\] \{\s*fill: var\(--ch-neutral\);/)
    expect(themed).toMatch(
      /\[data-ch-part="gantt-milestone-baseline"\] \{\s*fill: none;\s*stroke: var\(--ch-neutral\);\s*stroke-width: 1\.5;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-milestone"\] \{\s*fill: var\(--ch-surface\);\s*stroke: var\(--ch-ink\);\s*stroke-width: 2;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-milestone"\]\[data-ch-reached="true"\] \{\s*fill: var\(--ch-ink\);/,
    )
    // Forced colors: muted ticks as axis labels, diamonds in CanvasText.
    expect(forced).toMatch(/\[data-ch-part="gantt-tick"\],[\s\S]*?\) \{\s*fill: GrayText;/)
    expect(forced).toMatch(/\[data-ch-part="gantt-milestone"\] \{\s*stroke: CanvasText;/)
    expect(forced).toMatch(
      /\[data-ch-part="gantt-milestone"\]\[data-ch-reached="true"\] \{\s*fill: CanvasText;/,
    )
  })

  it('styles the gantt value labels, now line and key from tokens, with forced-colors twins', () => {
    // Value labels are muted 12 px text with the ticks; "+Nd" is loss text at 600.
    expect(themed).toMatch(
      /\[data-ch-part="gantt-value"\],\s*\[data-ch-part="gantt-tick"\],[^{]*\{\s*fill: var\(--ch-ink-muted\);\s*font-size: 12px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-over"\] \{\s*fill: color-mix\(in srgb, var\(--ch-loss\) var\(--ch-tone-text-mix\), var\(--ch-ink\)\);\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-now"\] \{\s*stroke: var\(--ch-ink\);\s*stroke-width: 1;/,
    )
    // The grid and the now line snap to whole pixels: one crisp column each.
    expect(themed).toMatch(
      /\[data-ch-part="gantt-grid"\],\s*\[data-ch-part="gantt-now"\] \{\s*shape-rendering: crispEdges;\s*\}/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-now-label"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 12px;\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-key-item"\] text \{\s*fill: var\(--ch-ink-muted\);\s*font-size: 13px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-key-item"\]\[data-ch-kind="baseline"\] rect \{\s*fill: var\(--ch-neutral\);/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-key-item"\]\[data-ch-kind="milestone"\] rect \{\s*fill: var\(--ch-ink\);/,
    )
    // The hatched key swatch gets the outline of hatched marks.
    const outline = css.match(/\[data-ch-part="bar"\]\[data-ch-fill="hatch"\],[^{]*\{/)?.[0]
    expect(outline).toContain('[data-ch-part="gantt-key-item"] [data-ch-fill="hatch"]')
    // Forced colors: muted texts in GrayText, the line and the key diamond in CanvasText.
    const muted = forced.match(
      /:is\(([^)]*\[data-ch-part="gantt-tick"\][^)]*)\) \{\s*fill: GrayText;/,
    )
    expect(muted?.[1]).toContain('[data-ch-part="gantt-value"]')
    expect(muted?.[1]).toContain('[data-ch-part="gantt-key-item"] text')
    expect(forced).toMatch(/\[data-ch-part="gantt-now"\] \{\s*stroke: CanvasText;/)
    expect(forced).toMatch(
      /\[data-ch-part="gantt-key-item"\]\[data-ch-kind="milestone"\] rect \{\s*fill: CanvasText;/,
    )
  })

  it('gives gantt value labels, and names and headings on top, the surface halo, Canvas in forced colors', () => {
    // The now line and the grid run behind these texts; the runway reset label's halo keeps them
    // out of the glyphs.
    const halo = [
      '[data-ch-part="gantt-value"]',
      '[data-ch-labels="top"] [data-ch-part="gantt-name"]',
      '[data-ch-labels="top"] [data-ch-part="gantt-heading"] text',
      '[data-ch-part="runway-reset-label"]',
    ]
    // The selector list of the rule with these declarations that holds the runway reset label.
    const selectors = (block: string, declarations: string) =>
      [...block.matchAll(new RegExp(`([^{};/]+)\\{\\s*${declarations}`, 'g'))]
        .map((m) => (m[1] ?? '').split(',').map((s) => s.trim()))
        .find((list) => list.includes('[data-ch-part="runway-reset-label"]'))
    expect(
      selectors(
        themed,
        'paint-order: stroke;\\s*stroke: var\\(--ch-surface\\);\\s*stroke-width: 3px;\\s*stroke-linejoin: round;',
      ),
    ).toEqual(halo)
    expect(selectors(forced, 'stroke: Canvas;')).toEqual(halo)
  })

  it('marks the active gantt row: the name at 600, Highlight in forced colors', () => {
    expect(themed).toMatch(
      /\[data-ch-part="gantt-row"\]\[data-ch-active="true"\] \[data-ch-part="gantt-name"\] \{\s*font-weight: 600;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="gantt-hit"\]\[data-ch-selectable="true"\] \{\s*cursor: pointer;/,
    )
    // Forced colors: the active row's bar parts (which paint inline) and its diamond in
    // Highlight; a hatched part keeps its pattern and takes a Highlight outline.
    expect(forced).toMatch(
      /\[data-ch-part="gantt-row"\]\[data-ch-active="true"\] \[data-ch-part="gantt-segment"\] \{\s*--_ch-swatch-color: Highlight !important;/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="gantt-row"\]\[data-ch-active="true"\]\s+\[data-ch-part="gantt-segment"\]\[data-ch-fill="solid"\] \{\s*fill: Highlight !important;/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="gantt-row"\]\[data-ch-active="true"\] \[data-ch-part="gantt-milestone"\] \{\s*stroke: Highlight;/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="gantt-row"\]\[data-ch-active="true"\]\s+\[data-ch-part="gantt-milestone"\]\[data-ch-reached="true"\] \{\s*fill: Highlight;/,
    )
  })

  it('inks the active funnel guide, Highlight in forced colors, and points at selectable steps', () => {
    expect(themed).toMatch(
      /\[data-ch-part="funnel-guide"\]\[data-ch-active="true"\] \{\s*stroke: var\(--ch-ink\);\s*stroke-width: 1\.5;/,
    )
    expect(forced).toMatch(
      /\[data-ch-part="funnel-guide"\]\[data-ch-active="true"\] \{\s*stroke: Highlight;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="bar-hit"\]\[data-ch-selectable="true"\],\s*\[data-ch-part="funnel-hit"\]\[data-ch-selectable="true"\] \{\s*cursor: pointer;/,
    )
    // The other steps dim through the shared rule.
    expect(themed).toMatch(/\[data-ch-dimmed="true"\] \{\s*opacity: var\(--ch-dim-opacity\);/)
  })

  it('styles stacked area end labels and the cursor like the labels and dots they join', () => {
    // The series name reads as an axis label, the value as a value label.
    expect(forced).toMatch(/\[data-ch-part="end-label"\],[\s\S]*?\) \{\s*fill: GrayText;/)
    expect(themed).toMatch(
      /\[data-ch-part="value-label"\],\s*\[data-ch-part="end-value"\] \{\s*fill: var\(--ch-ink\);\s*font-size: 13px;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="cursor"\] \{\s*stroke: var\(--ch-ink\);\s*stroke-width: 1;/,
    )
    expect(themed).toMatch(
      /\[data-ch-part="cursor-dot"\] \{\s*stroke: var\(--ch-surface\);\s*stroke-width: 2;/,
    )
    // A soft accent dot keeps its inked outline, as the dot part does.
    expect(themed).toMatch(
      /\[data-ch-part="cursor-dot"\]\[data-ch-tone="accent-soft"\] \{\s*stroke: color-mix/,
    )
    expect(forced).toMatch(/\[data-ch-part="cursor"\] \{\s*stroke: CanvasText;/)
    expect(forced).toMatch(/\[data-ch-part="cursor-dot"\] \{\s*stroke: Canvas;/)
    expect(css).toMatch(
      /\[data-ch-part="cursor"\],\s*\[data-ch-part="cursor-dot"\],[^{]*\{\s*pointer-events: none;/,
    )
  })

  it('lets the pointer rest on a hover tooltip but not on a pinned callout', () => {
    expect(css).toMatch(/\[data-ch-part="tooltip"\] \{\s*pointer-events: auto;/)
    expect(css).not.toMatch(/\[data-ch-part="callout"\][^{]*\{[^}]*pointer-events: auto/)
  })

  it('lets a chart shrink inside a grid or flex track', () => {
    expect(css).toMatch(/\.ch-svg \{[^}]*max-width: 100%;/)
  })

  it('sizes tooltips to their content and lets a capped pill wrap', () => {
    expect(css).toMatch(/\.ch-tooltip \{[^}]*width: max-content;/)
    const pill = css.match(/\[data-ch-part="tooltip-pill"\] \{([^}]*)\}/)?.[1] ?? ''
    expect(pill).toContain('flex-wrap: wrap')
    expect(pill).toContain('max-width: 100%')
    expect(pill).not.toContain('white-space: nowrap')
  })

  it('disables motion for reduced-motion users', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
  })

  it('paints medians and their labels in the inked tone mix, like tinted text', () => {
    const mix = 'color-mix(in srgb, var(--_ch-swatch-color) var(--ch-tone-text-mix), var(--ch-ink))'
    expect(css).toMatch(
      /\[data-ch-part="median"\] \{[^}]*stroke: color-mix\(in srgb, var\(--_ch-swatch-color\) var\(--ch-tone-text-mix\), var\(--ch-ink\)\)/,
    )
    expect(css).toMatch(/\[data-ch-part="median-label"\] \{[^}]*fill: color-mix/)
    expect(css).toContain(mix)
  })

  it('builds the sequential levels from an inherited base on charts, legends, heatmaps and runways', () => {
    const base = 'var(--ch-seq-base, var(--ch-loss))'
    expect(SEQ.get('--ch-seq-1')).toBe(
      `color-mix(in srgb, ${base} var(--ch-seq-mix-1, 12%), var(--ch-surface))`,
    )
    expect(SEQ.get('--ch-seq-4')).toBe(
      `color-mix(in srgb, ${base} var(--ch-seq-mix-4, var(--_ch-seq-loss-4)), var(--ch-surface))`,
    )
    expect(SEQ.get('--ch-seq-5')).toBe(
      `color-mix(in srgb, ${base} var(--ch-seq-mix-5, var(--_ch-seq-loss-5)), #000)`,
    )
    // A default base or default shares would stop an ancestor's values from reaching the levels:
    // only the data-ch-seq-tone rules set them.
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    for (const [, selector, body] of rules) {
      if (/--ch-seq-base:|--ch-seq-mix-\d:/.test(body ?? '')) {
        const bare = (selector ?? '').replace(/\/\*[\s\S]*?\*\//g, '').trim()
        expect(bare).toMatch(/^\[data-ch-seq-tone="[a-z-]+"\]$/)
      }
    }
  })

  it('keys a base and the level shares for every tone on data-ch-seq-tone', () => {
    for (const tone of TONES) {
      const rule = declarations(new RegExp(`\\[data-ch-seq-tone="${tone}"\\]`))
      expect(rule.get('--ch-seq-base')).toContain(`var(--ch-${tone})`)
      for (const level of [2, 3, 4, 5]) {
        expect(rule.get(`--ch-seq-mix-${level}`)).toBe(`var(--_ch-seq-${tone}-${level})`)
      }
    }
    // Without a tone the ramp is loss's.
    for (const theme of ['light', 'dark'] as const) {
      expect(ramp(theme)).toEqual(ramp(theme, 'loss'))
    }
  })

  it('defaults a treemap and its legend to the accent ramp; a tone or an ancestor base still wins', () => {
    const tree = declarations(
      /\[data-ch-part="treemap"\],\s*\[data-ch-part="treemap"\] \[data-ch-part="legend"\]/,
    )
    const treeRamp = (theme: keyof typeof THEMES, tone?: string) => {
      const env = seqEnv(theme, tone)
      return LEVELS.map((level) => hex(resolve(tree.get(`--ch-seq-${level}`) ?? '', env)))
    }
    for (const theme of ['light', 'dark'] as const) {
      expect(treeRamp(theme)).toEqual(ramp(theme, 'accent'))
      for (const tone of TONES) expect(treeRamp(theme, tone)).toEqual(ramp(theme, tone))
    }
    // The outline of the two lightest levels follows the same default base.
    expect(tree.get('--_ch-seq-default-base')).toBe('var(--ch-accent)')
  })

  it('makes the dark top level the pure base, with dark text, and the light one darker, with white', () => {
    for (const tone of TONES) {
      expect(ramp('dark', tone)[4]).toEqual(hex(THEMES.dark.get(`--ch-${tone}`)))
    }
    expect(THEMES.light.get('--_ch-seq-ink-strong')).toBe('#fff')
    expect(THEMES.dark.get('--_ch-seq-ink-strong')).toBe('var(--ch-surface)')
    // The loss ramp tops out at the coral loss tone, darkened only for white text.
    expect(toHex(ramp('light', 'loss')[4] as Rgb)).toBe('#ce4751')
  })

  it('outlines the two lightest levels in the light theme only', () => {
    expect(css).toMatch(
      /:is\(\s*\[data-ch-part="heatmap-cell"\],\s*\[data-ch-part="treemap-tile"\],\s*\[data-ch-part="legend-swatch"\]\s*\):is\(\[data-ch-level="1"\], \[data-ch-level="2"\]\) \{\s*box-shadow: inset 0 0 0 var\(--_ch-seq-outline\)\s+color-mix\(\s*in srgb,\s*var\(--ch-seq-base, var\(--_ch-seq-default-base, var\(--ch-loss\)\)\) 45%,\s*var\(--ch-surface\)\s*\)/,
    )
    expect(THEMES.light.get('--_ch-seq-outline')).toBe('1px')
    expect(THEMES.dark.get('--_ch-seq-outline')).toBe('0px')
  })

  it('puts white text only on the darkest heatmap level', () => {
    expect(css).toMatch(
      /:is\(\[data-ch-part="heatmap-cell"\], \[data-ch-part="treemap-tile"\]\)\[data-ch-level="5"\] \{[^}]*color: var\(--_ch-seq-ink-strong\)/,
    )
    expect(css).toMatch(/\[data-ch-part="heatmap-cell"\] \{[^}]*color: var\(--ch-ink\)/)
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{[^}]*\[data-ch-part="heatmap"\] \*/,
    )
  })

  it('keeps heatmap columns at least a minimum cell wide and scrolls the grid instead', () => {
    expect(css).toMatch(
      /\[data-ch-part="heatmap-cell"\] \{[^}]*min-width: var\(--ch-heatmap-min-cell, 56px\);/,
    )
    expect(css).toMatch(
      /\[data-ch-part="heatmap-grid"\] \{[^}]*grid-template-columns: max-content repeat\(var\(--_ch-heatmap-columns\), 1fr\);/,
    )
    expect(css).toMatch(/\[data-ch-part="heatmap-scroll"\] \{[^}]*overflow-x: auto;/)
    // minmax(0, 1fr) let names and values overlap at 320px (A11Y-8).
    expect(css).not.toContain('minmax(0, 1fr)')
  })

  it('lets the top heatmap cell glow in the base color, except under reduced transparency', () => {
    expect(css).toMatch(
      /\[data-ch-part="heatmap-cell"\]\[data-ch-peak="true"\] \{\s*box-shadow: [^;]*color-mix\(in srgb, var\(--ch-seq-base, var\(--ch-loss\)\)/,
    )
    expect(css).toMatch(
      /@media \(prefers-reduced-transparency: reduce\) \{\s*\[data-ch-part="heatmap-cell"\]\[data-ch-peak="true"\] \{\s*box-shadow: none;/,
    )
  })

  it('keeps the light 1px outline on a glowing level 1 or 2 cell, with or without the glow', () => {
    // Whitespace-insensitive: the formatter may wrap a long selector.
    const flat = css.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')')
    const peakLow =
      '[data-ch-part="heatmap-cell"][data-ch-peak="true"]:where([data-ch-level="1"], [data-ch-level="2"])'
    const outline =
      'inset 0 0 0 var(--_ch-seq-outline) color-mix(in srgb, var(--ch-seq-base, var(--ch-loss)) 45%, var(--ch-surface))'
    // Outline first, then the glow; :where keeps it under the active and focus rules after it.
    expect(flat).toContain(`${peakLow} { box-shadow: ${outline}, 0 6px 18px -6px`)
    expect(flat.indexOf(peakLow)).toBeLessThan(
      flat.indexOf('[data-ch-part="heatmap-cell"][data-ch-active="true"] {'),
    )
    // Under reduced transparency only the outline is left.
    const reduced = flat.slice(flat.indexOf('@media (prefers-reduced-transparency: reduce)'))
    expect(reduced.slice(0, reduced.indexOf('} }') + 3)).toContain(
      `${peakLow} { box-shadow: ${outline}; }`,
    )
  })

  it('draws band swatches with the band fill and line markers like the series points', () => {
    const bandFill = 'color-mix(in srgb, var(--_ch-swatch-color) 18%, transparent)'
    expect(css).toContain(`[data-ch-part="band"] {\n  fill: ${bandFill};`)
    expect(css).toContain(
      `[data-ch-part="legend-swatch"][data-ch-shape="band"] {\n  background: ${bandFill};`,
    )
    expect(css).toMatch(
      /\[data-ch-marker="ring"\]::after \{\s*border: 2px solid var\(--_ch-swatch-color\);\s*background: var\(--ch-surface\);/,
    )
  })

  it('paints toned text through one shared rule that mixes the tone with ink', () => {
    const inkMix =
      'color-mix(in srgb, var(--_ch-swatch-color) var(--ch-tone-text-mix), var(--ch-ink))'
    const rule = css.match(/\n\[data-ch-tone-text\] \{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toContain(`color: ${inkMix}`)
    expect(rule).toContain(`fill: ${inkMix}`)
    // No rule paints text in the raw tone any more.
    expect(css).not.toMatch(/(?:^|[;{\s])(?:color|fill): var\(--_ch-swatch-color\)/)
    expect(css).not.toContain('.ch-tone-text')
  })

  describe('candlestick', () => {
    const surfaceOf = (theme: keyof typeof THEMES) => hex(THEMES[theme].get('--ch-surface'))

    it('strokes the wick and the body in the tone and hollows the up body', () => {
      expect(themed).toMatch(
        /\[data-ch-part="candle-wick"\],\s*\[data-ch-part="candle-body"\] \{\s*stroke: var\(--_ch-swatch-color\);\s*stroke-width: 1\.5px;/,
      )
      expect(themed).toMatch(
        /\[data-ch-part="candle"\]\[data-ch-direction="up"\] \[data-ch-part="candle-body"\] \{\s*fill: var\(--ch-surface\);/,
      )
    })

    it.each(Object.keys(THEMES) as (keyof typeof THEMES)[])(
      'keeps the candle tones and the last-close tag at 3:1 on the surface, $0 theme',
      (theme) => {
        const surface = surfaceOf(theme)
        for (const tone of ['gain', 'loss']) {
          expect(contrast(hex(THEMES[theme].get(`--ch-${tone}`)), surface)).toBeGreaterThanOrEqual(
            3,
          )
        }
        // The tag: surface text on ink.
        expect(contrast(hex(THEMES[theme].get('--ch-ink')), surface)).toBeGreaterThanOrEqual(4.5)
      },
    )

    it('mixes the volume bars with the surface, so dimming still fades them', () => {
      expect(themed).toMatch(
        /\[data-ch-part="candle-volume"\] \{\s*fill: color-mix\(in srgb, var\(--_ch-swatch-color\) 35%, var\(--ch-surface\)\);/,
      )
    })

    it('writes the last close in the surface colour on an ink tag', () => {
      expect(themed).toMatch(/\[data-ch-part="candle-last-tag"\] rect \{\s*fill: var\(--ch-ink\);/)
      expect(themed).toMatch(
        /\[data-ch-part="candle-last-tag"\] text \{\s*fill: var\(--ch-surface\);/,
      )
    })

    it('keeps the candles out of pointer events and fades them in', () => {
      const rule =
        css.match(
          /\[data-ch-part="bar"\],\s*\[data-ch-part="bar-track"\],[^{]*\{\s*pointer-events: none;/,
        )?.[0] ?? ''
      for (const part of ['candle', 'candle-volume', 'candle-baseline', 'candle-last']) {
        expect(rule).toContain(`[data-ch-part="${part}"]`)
      }
      const fade =
        css.match(/\[data-ch-animate="true"\] \[data-ch-part="area"\],[^{]*\{/)?.[0] ?? ''
      expect(fade).toContain('[data-ch-part="candles"]')
      expect(fade).toContain('[data-ch-part="candle-volumes"]')
    })

    it('keeps hollow and filled apart in forced colors and borders the tag', () => {
      expect(forced).toMatch(
        /\[data-ch-part="candle"\]\[data-ch-direction="up"\] \[data-ch-part="candle-body"\] \{\s*fill: Canvas;/,
      )
      expect(forced).toMatch(
        /\[data-ch-part="candle-last-tag"\] rect \{\s*fill: Canvas;\s*stroke: CanvasText;/,
      )
    })

    it('outlines a legend swatch in its tone over the surface', () => {
      expect(themed).toMatch(
        /\[data-ch-part="legend-swatch"\]\[data-ch-outline="true"\] \{\s*background: var\(--ch-surface\);\s*box-shadow: inset 0 0 0 1\.5px var\(--_ch-swatch-color\);/,
      )
      expect(forced).toMatch(
        /\[data-ch-part="legend-swatch"\]\[data-ch-outline="true"\] \{\s*background: Canvas;/,
      )
    })
  })

  describe('bullet', () => {
    const SHARES = ['44%', '27%', '13%']
    const DARK_SHARES = ['60%', '38%', '20%']
    const bandFill = (level: 1 | 2 | 3) =>
      `color-mix(in srgb, var(--ch-neutral) var(--_ch-bullet-band-${level}), var(--ch-surface))`
    const bandColors = (theme: keyof typeof THEMES) =>
      ([1, 2, 3] as const).map((level) => hex(resolve(bandFill(level), THEMES[theme])))
    const surfaceOf = (theme: keyof typeof THEMES) => hex(THEMES[theme].get('--ch-surface'))

    it('declares the three band shares in every theme block, light at the artboard values', () => {
      const system = declarations(/:root:not\(\[data-ch-theme="light"\]\)/)
      for (const block of [THEMES.light, THEMES.dark, system]) {
        // All three, each a percentage: a block that declares only one share fails.
        expect([1, 2, 3].map((level) => block.get(`--_ch-bullet-band-${level}`))).toEqual([
          expect.stringMatching(/^\d+(\.\d+)?%$/),
          expect.stringMatching(/^\d+(\.\d+)?%$/),
          expect.stringMatching(/^\d+(\.\d+)?%$/),
        ])
      }
      expect([1, 2, 3].map((level) => THEMES.light.get(`--_ch-bullet-band-${level}`))).toEqual(
        SHARES,
      )
      // Dark takes larger steps (tuned on the dark screenshot), the same in both dark blocks.
      for (const block of [THEMES.dark, system]) {
        expect([1, 2, 3].map((level) => block.get(`--_ch-bullet-band-${level}`))).toEqual(
          DARK_SHARES,
        )
      }
    })

    it('paints each band level from its share of the neutral over the surface', () => {
      expect(css).toContain(`[data-ch-part="bullet-band"] {\n  fill: ${bandFill(3)};`)
      for (const level of [1, 2] as const) {
        expect(css).toContain(
          `[data-ch-part="bullet-band"][data-ch-level="${level}"] {\n  fill: ${bandFill(level)};`,
        )
      }
    })

    it.each(Object.keys(THEMES) as (keyof typeof THEMES)[])(
      'keeps the band grades apart, darkest first, in the $0 theme',
      (theme) => {
        const [worst, middle, best] = bandColors(theme) as [Rgb, Rgb, Rgb]
        const surface = surfaceOf(theme)
        expect(contrast(worst, surface)).toBeGreaterThan(contrast(middle, surface))
        expect(contrast(worst, middle)).toBeGreaterThanOrEqual(1.1)
        expect(contrast(middle, best)).toBeGreaterThanOrEqual(1.1)
        expect(contrast(best, surface)).toBeGreaterThanOrEqual(1.1)
      },
    )

    it.each(Object.keys(THEMES) as (keyof typeof THEMES)[])(
      'keeps the bar at 3:1 on its surface outline and the tick at 3:1 on the bands, $0 theme',
      (theme) => {
        const surface = surfaceOf(theme)
        for (const tone of ['accent', 'loss']) {
          expect(contrast(hex(THEMES[theme].get(`--ch-${tone}`)), surface)).toBeGreaterThanOrEqual(
            3,
          )
        }
        const ink = hex(THEMES[theme].get('--ch-ink'))
        // The tick's own outline is the surface, so it holds against the bar too.
        expect(contrast(ink, surface)).toBeGreaterThanOrEqual(3)
        for (const band of bandColors(theme)) expect(contrast(ink, band)).toBeGreaterThanOrEqual(3)
      },
    )

    it('outlines the tick in the surface, under its ink fill', () => {
      expect(themed).toMatch(
        /\[data-ch-part="bullet-target"\] \{\s*fill: var\(--ch-ink\);\s*stroke: var\(--ch-surface\);\s*stroke-width: 2px;\s*paint-order: stroke;/,
      )
    })

    it('outlines the hatched forecast like other hatched marks', () => {
      const rule = css.match(/\[data-ch-part="bar"\]\[data-ch-fill="hatch"\],[^{]*\{/)?.[0]
      expect(rule).toContain('[data-ch-part="bullet-forecast"]')
    })

    it('sets the headline in 600 and tones the difference of a missed row like its headline', () => {
      expect(themed).toMatch(
        /\[data-ch-part="bullet"\] \[data-ch-side="right"\] \[data-ch-part="row-label"\] \{\s*font-weight: 600;/,
      )
      expect(themed).toMatch(
        /\[data-ch-part="bullet"\]\s+\[data-ch-part="row-label"\]\[data-ch-tone="loss"\]\s+\+\s+\[data-ch-part="row-sublabel"\] \{\s*fill: color-mix\(in srgb, var\(--ch-loss\) var\(--ch-tone-text-mix\), var\(--ch-ink\)\);/,
      )
    })

    it('keeps the bands, forecast and tick out of pointer events', () => {
      const rule =
        css.match(
          /\[data-ch-part="bar"\],\s*\[data-ch-part="bar-track"\],[^{]*\{\s*pointer-events: none;/,
        )?.[0] ?? ''
      for (const part of ['bullet-band', 'bullet-forecast', 'bullet-target']) {
        expect(rule).toContain(`[data-ch-part="${part}"]`)
      }
    })

    it('borders the bands and inks the tick in forced colors, in the rows and the key', () => {
      // The band selector carries [data-ch-level] so it outranks the per-level shade rules
      // ([data-ch-part="bullet-band"][data-ch-level="1"]); without it levels 1 and 2 kept a mix.
      expect(forced).toMatch(
        /\[data-ch-part="bullet-band"\]\[data-ch-level\],\s*\[data-ch-part="bullet-key-item"\]\[data-ch-kind="band"\] rect \{\s*fill: Canvas;\s*stroke: GrayText;\s*stroke-width: 1px;/,
      )
      expect(forced).toMatch(
        /\[data-ch-part="bullet-target"\],\s*\[data-ch-part="bullet-key-item"\]\[data-ch-kind="target"\] rect \{\s*fill: CanvasText;\s*stroke: Canvas;/,
      )
    })

    it('paints the bar outline in the surface from CSS, Canvas in forced colors', () => {
      expect(themed).toMatch(/\[data-ch-part="bullet-outline"\] \{\s*fill: var\(--ch-surface\);/)
      expect(forced).toMatch(/\[data-ch-part="bullet-outline"\] \{\s*fill: Canvas;/)
      const rule =
        css.match(
          /\[data-ch-part="bar"\],\s*\[data-ch-part="bar-track"\],[^{]*\{\s*pointer-events: none;/,
        )?.[0] ?? ''
      expect(rule).toContain('[data-ch-part="bullet-outline"]')
    })

    it('grows the outline and the hatch with the bar on entry, from the plot start', () => {
      // view-box: the origin is the plot's x = 0, where the bar starts, so the hatch scales from
      // there with the bar instead of from its own left edge.
      expect(css).toMatch(
        /\[data-ch-part="bullet-outline"\],\s*\[data-ch-part="bullet-forecast"\] \{\s*transform-box: view-box;\s*transform-origin: 0 0;\s*\}/,
      )
      expect(css).toMatch(
        /\[data-ch-animate="true"\] \[data-ch-part="bullet-outline"\],\s*\[data-ch-animate="true"\] \[data-ch-part="bullet-forecast"\] \{\s*animation: ch-grow-x var\(--ch-duration\) var\(--ch-ease\) both;\s*\}/,
      )
      // The same keyframes and the same reduced-motion switch as the bar.
      expect(css).toMatch(
        /@media \(prefers-reduced-motion: reduce\) \{\s*\[data-ch-root\] \*,[^}]*animation: none !important;/,
      )
    })

    it('draws the key swatches like the marks: band shades with a grid border, ink tick, outlined hatch', () => {
      expect(css).toContain(
        `[data-ch-part="bullet-key-item"][data-ch-kind="band"] rect {\n  fill: ${bandFill(3)};\n  stroke: var(--ch-grid);\n  stroke-width: 1px;`,
      )
      for (const level of [1, 2] as const) {
        expect(css).toContain(
          `[data-ch-part="bullet-key-item"][data-ch-level="${level}"] rect {\n  fill: ${bandFill(level)};`,
        )
      }
      expect(themed).toMatch(
        /\[data-ch-part="bullet-key-item"\]\[data-ch-kind="target"\] rect \{\s*fill: var\(--ch-ink\);/,
      )
      expect(themed).toMatch(
        /\[data-ch-part="bullet-key-item"\] text \{\s*fill: var\(--ch-ink-muted\);\s*font-size: 13px;/,
      )
      const hatched = css.match(/\[data-ch-part="bar"\]\[data-ch-fill="hatch"\],[^{]*\{/)?.[0]
      expect(hatched).toContain('[data-ch-part="bullet-key-item"] [data-ch-fill="hatch"]')
      expect(forced).toContain('[data-ch-part="bullet-key-item"] text,')
    })
  })

  it('keeps the forced-colors block last, so nothing after it can undo it', () => {
    // After the media block's closing brace only whitespace remains: no top-level rule follows.
    let depth = 0
    let end = -1
    for (let i = css.indexOf('{', FORCED_AT); i < css.length; i++) {
      if (css[i] === '{') depth++
      else if (css[i] === '}' && --depth === 0) {
        end = i
        break
      }
    }
    expect(end).toBeGreaterThan(FORCED_AT)
    expect(
      css
        .slice(end + 1)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim(),
    ).toBe('')
  })

  it('scopes the legend marker rules to line swatches', () => {
    expect(css).not.toMatch(/\[data-ch-part="legend-swatch"\]\[data-ch-marker/)
    expect(css).toMatch(/\[data-ch-shape="line"\]\[data-ch-marker="ring"\]::after/)
  })

  it('insets an outline on hatched swatches, meter and inline bar fills and range gaps', () => {
    expect(css).toMatch(
      /\[data-ch-fill="hatch"\]:is\(\s*\[data-ch-part="legend-swatch"\],\s*\[data-ch-part="meter-fill"\],\s*\[data-ch-part="inline-bar-fill"\],\s*\[data-ch-part="range-gap"\],\s*\[data-ch-part="share-segment"\],\s*\[data-ch-part="share-swatch"\]\s*\),[^{]*\{\s*box-shadow: inset 0 0 0 1px\s+color-mix/,
    )
  })

  it('outlines hatched bars, soft-accent bars and dots, and hatched or soft swatches', () => {
    const outline =
      'stroke: color-mix(in srgb, var(--_ch-swatch-color) var(--ch-tone-text-mix), var(--ch-ink))'
    const rule = css.match(/\[data-ch-part="bar"\]\[data-ch-fill="hatch"\],[^{]*\{([^}]*)\}/)
    expect(rule?.[0]).toContain('[data-ch-part="region"][data-ch-fill="hatch"]')
    expect(rule?.[0]).toContain('[data-ch-part="bar"][data-ch-tone="accent-soft"]')
    expect(rule?.[0]).toContain(
      '[data-ch-part="dot"][data-ch-tone="accent-soft"]:not([data-ch-soft])',
    )
    expect(rule?.[0]).toContain('[data-ch-part="bubble"][data-ch-tone="accent-soft"]')
    expect(rule?.[1]).toContain(outline)
    expect(rule?.[1]).toContain('stroke-width: 1px')
    expect(css).toMatch(
      /\[data-ch-part="legend-swatch"\]\[data-ch-tone="accent-soft"\]:not\(\[data-ch-shape="line"\]\) \{\s*box-shadow: inset 0 0 0 1px\s+color-mix/,
    )
  })

  it('styles bubbles like dots: outline, entry animation, no pointer events, forced colors', () => {
    expect(css).toMatch(
      /\[data-ch-part="bubble"\] \{\s*fill: color-mix\(in srgb, var\(--_ch-swatch-color\) 22%, transparent\);\s*stroke: var\(--_ch-swatch-color\);\s*stroke-width: 1\.5px;/,
    )
    expect(css).toMatch(
      /\[data-ch-animate="true"\] \[data-ch-part="dot"\],\s*\[data-ch-animate="true"\] \[data-ch-part="bubble"\] \{/,
    )
    expect(css).toMatch(
      /\[data-ch-part="bubble"\],\s*\[data-ch-part="median"\],[^{]*\{\s*pointer-events: none;/,
    )
    expect(css).toMatch(
      /\[data-ch-part="axis-title"\],\s*\[data-ch-part="target-label"\],[^{]*\{\s*fill: var\(--ch-ink-muted\)/,
    )
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'))
    expect(forced).toMatch(/\[data-ch-part="bubble"\] \{\s*fill: Canvas;\s*\}/)
    // The forced rule adds no stroke of its own: the outline is the base rule's.
    expect(forced).not.toMatch(/\[data-ch-part="bubble"\] \{[^}]*stroke:/)
    expect(forced).toContain('[data-ch-part="axis-title"]')
  })

  it('lets the active bubble stroke beat the accent-soft outline of the same specificity', () => {
    const active = '[data-ch-part="bubble"][data-ch-active="true"] {'
    const soft = css.indexOf('[data-ch-part="bubble"][data-ch-tone="accent-soft"],')
    const at = css.indexOf(active)
    expect(soft).toBeGreaterThan(-1)
    expect(at).toBeGreaterThan(-1)
    // Same specificity (two attribute selectors), so the later rule wins.
    expect(at).toBeGreaterThan(soft)
    // And the soft rule is a real competitor: it sets the same property.
    expect(css.slice(soft, css.indexOf('}', soft))).toContain('stroke-width: 1px')
  })

  it('styles the active bubble solid with a surface stroke, and its ring, with forced-colors twins', () => {
    expect(css).toMatch(
      /\[data-ch-part="bubble"\]\[data-ch-active="true"\] \{\s*fill: color-mix\(in srgb, var\(--_ch-swatch-color\) 100%, transparent\);\s*stroke: var\(--ch-surface\);\s*stroke-width: 2px;/,
    )
    expect(css).toMatch(
      /\[data-ch-part="dot-ring"\],\s*\[data-ch-part="bubble-ring"\] \{\s*fill: none;\s*stroke-width: 2;/,
    )
    expect(css).toMatch(/\[data-ch-part="bubble-ring"\] \{\s*stroke: var\(--_ch-swatch-color\);/)
    expect(css).toMatch(
      /\[data-ch-part="bubble-ring"\],\s*\[data-ch-part="bubble"\],\s*\[data-ch-part="median"\],[^{]*\{\s*pointer-events: none;/,
    )
    const forced = css.slice(css.indexOf('@media (forced-colors: active)'))
    expect(forced).toMatch(
      /\[data-ch-part="bubble"\]\[data-ch-active="true"\] \{\s*fill: Highlight;\s*stroke: Canvas;/,
    )
    expect(forced).toMatch(/\[data-ch-part="bubble-ring"\] \{\s*stroke: Highlight;/)
  })

  it.each(TONE_MATRIX)(
    'keeps $tone text at 4.5:1 on the surface and the tooltip in the $theme theme',
    ({ theme, tone }) => {
      const text = inked(theme, tone)
      expect(contrast(text, hex(THEMES[theme].get('--ch-surface')))).toBeGreaterThanOrEqual(4.5)
      expect(contrast(text, hex(THEMES[theme].get('--ch-tooltip-bg')))).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(TONE_MATRIX)(
    'keeps $tone marks at 3:1 on the surface in the $theme theme',
    ({ theme, tone }) => {
      const surface = hex(THEMES[theme].get('--ch-surface'))
      // The outline of soft and hatched marks carries 3:1 for every tone.
      expect(contrast(inked(theme, tone), surface)).toBeGreaterThanOrEqual(3)
      // accent-soft keeps its soft fill (it means "estimate"); every other tone is a solid mark.
      if (tone !== 'accent-soft') {
        expect(contrast(hex(THEMES[theme].get(`--ch-${tone}`)), surface)).toBeGreaterThanOrEqual(3)
      }
    },
  )

  it('keeps the light warn, gain and neutral marks at the spec values', () => {
    expect(THEMES.light.get('--ch-warn')).toBe('#be802f')
    expect(THEMES.light.get('--ch-gain')).toBe('#3a93b8')
    expect(THEMES.light.get('--ch-neutral')).toBe('#8e8e95')
  })

  describe('data-ch-palette="vivid"', () => {
    const palette = themed.slice(PALETTE_AT)
    const rules = [...palette.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      selector: (m[1] ?? '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .trim(),
      body: m[2] ?? '',
    }))

    it('sits between the theme blocks and the forced-colors block', () => {
      expect(PALETTE_AT).toBeGreaterThan(css.indexOf('[data-ch-theme="dark"] {'))
      expect(PALETTE_AT).toBeLessThan(FORCED_AT)
      expect(rules.length).toBeGreaterThan(0)
    })

    it('brightens warn, gain and neutral and nothing else', () => {
      for (const { body } of rules) {
        const props = Object.fromEntries(
          [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
        )
        expect(props).toEqual({
          '--ch-warn': '#f1a23b',
          '--ch-gain': '#4fa3c7',
          '--ch-neutral': '#a3a3ab',
        })
      }
    })

    it('covers a light theme on, under and above the palette, and the system theme', () => {
      const selectors = rules.map((r) => r.selector).join(' | ')
      expect(selectors).toContain(':where([data-ch-palette="vivid"])[data-ch-theme="light"]')
      expect(selectors).toContain(':where([data-ch-palette="vivid"]) [data-ch-theme="light"]')
      expect(selectors).toContain('[data-ch-theme="light"] :where([data-ch-palette="vivid"]')
      expect(selectors).toMatch(/:not\(\[data-ch-theme\], \[data-ch-theme\] \*\)/)
      // The system rule is for light only: a dark system keeps the dark tokens.
      expect(palette).toMatch(/@media not \(prefers-color-scheme: dark\)/)
    })

    it('steps aside under forced colors, which map tokens only on :root and theme elements', () => {
      expect(palette).toMatch(/@media not \(forced-colors: active\) \{/)
      // Every vivid rule sits inside that guard.
      const guard = palette.indexOf('@media not (forced-colors: active)')
      expect(guard).toBeLessThan(palette.indexOf('--ch-warn'))
      const bare = palette.replace(/\/\*[\s\S]*?\*\//g, '').trim()
      expect(bare.startsWith('@media not (forced-colors: active) {')).toBe(true)
      expect(bare.endsWith('}')).toBe(true)
    })

    it('never selects a dark theme', () => {
      expect(palette).not.toContain('data-ch-theme="dark"')
    })
  })

  it('declares the same dark tokens for the system preference and the forced theme', () => {
    const system = declarations(/:root:not\(\[data-ch-theme="light"\]\)/)
    expect(system.size).toBeGreaterThan(0)
    expect(system).toEqual(THEMES.dark)
  })

  it.each(MATRIX)(
    'keeps heatmap text at 4.5:1 on $tone level $level in the $theme theme',
    ({ theme, tone, level }) => {
      const env = seqEnv(theme, tone)
      const background = ramp(theme, tone)[level - 1] as Rgb
      // Levels 1–4 inherit the cell's --ch-ink; level 5 switches to --_ch-seq-ink-strong.
      const ink = level === 5 ? '--_ch-seq-ink-strong' : '--ch-ink'
      const text = hex(resolve(env.get(ink) ?? '', env))
      expect(contrast(background, text)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(STEP_MATRIX)(
    'sets $tone level $level apart from the next by 1.3:1 in the $theme theme',
    ({ theme, tone, level }) => {
      const levels = ramp(theme, tone)
      expect(contrast(levels[level - 1] as Rgb, levels[level] as Rgb)).toBeGreaterThanOrEqual(1.3)
    },
  )

  it.each(TONE_MATRIX)(
    'keeps the $tone level 5 at 3:1 on the surface in the $theme theme',
    ({ theme, tone }) => {
      const surface = hex(THEMES[theme].get('--ch-surface'))
      expect(contrast(ramp(theme, tone)[4] as Rgb, surface)).toBeGreaterThanOrEqual(3)
    },
  )
})
