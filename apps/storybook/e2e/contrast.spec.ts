import { expect, type Page, test } from '@playwright/test'
import { contrastOf, open, STORIES, THEMELESS } from './stories'

// Rendered text contrast (spec §7, ported from the audit's rendered-contrast.mjs): axe reports
// SVG text as "incomplete", so this measures it. The text color is the computed fill or color
// (with every ancestor's opacity); the background is the screenshot under the text box with all
// text made transparent. The median contrast over the box must reach 4.5:1 (3:1 for large text).

interface TextRun {
  text: string
  x: number
  y: number
  width: number
  height: number
  color: string
  opacity: number
  large: boolean
  /** The nearest `data-ch-part` of the text, e.g. `treemap-tile-name`. */
  part: string | null
}

/** Visible text the library renders (charts, heatmaps and their HTML pieces), not story copy. */
function collect(): TextRun[] {
  const root = document.querySelector('#storybook-root') as Element
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const runs: TextRun[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement
    const text = node.textContent?.trim() ?? ''
    if (!el || !text || el.closest('.ch-sr-only, [hidden], title')) continue
    if (!el.closest('[data-ch-root], [data-ch-part]')) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    const box = range.getBoundingClientRect()
    if (box.width < 1 || box.height < 1) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden') continue
    // Fill-less SVG text (fill: none) paints nothing, so there is no colour to measure.
    if (el instanceof SVGElement && style.fill === 'none') continue
    // Text scrolled out of its clipping ancestor (the heatmap scroller) has no pixels to measure.
    // (Inlined: page.evaluate serialises only this function, so no module-level helpers.)
    let clip: DOMRect | null = null
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e)
      if ([s.overflow, s.overflowX, s.overflowY].some((v) => v !== 'visible')) {
        clip = e.getBoundingClientRect()
        break
      }
    }
    if (
      clip &&
      (box.right <= clip.left ||
        box.left >= clip.right ||
        box.bottom <= clip.top ||
        box.top >= clip.bottom)
    ) {
      continue
    }
    // Text the open treemap pill lies over, even in part, is hidden by it: the opaque pill's
    // pixels are not that text's background. Only the pill's own box counts (not its shadow), and
    // only the treemap's pill: other charts' tooltips keep the measurement they had. The covered
    // text was measured with nothing active; the pill's own text still is.
    const covered = [...document.querySelectorAll('[data-ch-part="treemap-tooltip"]')].some(
      (tip) => {
        if (tip.contains(el) || getComputedStyle(tip).visibility === 'hidden') return false
        const t = tip.getBoundingClientRect()
        return box.left < t.right && box.right > t.left && box.top < t.bottom && box.bottom > t.top
      },
    )
    if (covered) continue
    let opacity = 1
    for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
      opacity *= Number(getComputedStyle(e).opacity)
    }
    const size = Number.parseFloat(style.fontSize)
    const bold = Number(style.fontWeight) >= 700
    runs.push({
      text: text.slice(0, 40),
      x: box.x + window.scrollX,
      y: box.y + window.scrollY,
      width: box.width,
      height: box.height,
      color: el instanceof SVGElement ? style.fill : style.color,
      opacity,
      large: size >= 24 || (size >= 18.66 && bold),
      part: el.closest('[data-ch-part]')?.getAttribute('data-ch-part') ?? null,
    })
  }
  return runs
}

const HIDE = `#storybook-root * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; }
#storybook-root svg text, #storybook-root svg tspan { fill: transparent !important; stroke: none !important; }`

interface Result {
  text: string
  /** The median ratio, or null when no pixel under the box could be sampled. */
  ratio: number | null
  need: number
  part: string | null
}

/** The median contrast of each run against the pixels under it, in a text-free screenshot. */
async function measure(page: Page): Promise<Result[]> {
  const runs = await page.evaluate(collect)
  const style = await page.addStyleTag({ content: HIDE })
  const shot = (await page.screenshot({ fullPage: true, animations: 'disabled' })).toString(
    'base64',
  )
  await style.evaluate((el) => (el as Element).remove())
  return page.evaluate(
    async ({ runs, shot }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${shot}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d') as CanvasRenderingContext2D
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      const channel = (v: number) => {
        const s = v / 255
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      const lum = ([r = 0, g = 0, b = 0]: number[]) =>
        0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
      // Only sRGB forms are understood: rgb()/rgba() (0–255) and color(srgb …) (0–1).
      const parse = (color: string) => {
        const m = /^(rgba?|color)\((.*)\)$/.exec(color)
        if (!m || (m[1] === 'color' && !/^srgb\s/.test(m[2] ?? ''))) return null
        const body = (m[2] ?? '').replace(/^srgb\s/, '')
        const v = body.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi)?.map(Number) ?? []
        if (v.length < 3 || v.some((c) => Number.isNaN(c))) return null
        const scale = m[1] === 'color' ? 255 : 1
        return { rgb: v.slice(0, 3).map((c) => c * scale), alpha: v[3] ?? 1 }
      }
      return runs.map((run) => {
        const parsed = parse(run.color)
        if (!parsed) throw new Error(`unparseable colour "${run.color}" on "${run.text}"`)
        const { rgb, alpha } = parsed
        const a = alpha * run.opacity
        const ratios: number[] = []
        for (let y = Math.floor(run.y); y < Math.ceil(run.y + run.height); y++) {
          for (let x = Math.floor(run.x); x < Math.ceil(run.x + run.width); x++) {
            if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) continue
            const i = (y * canvas.width + x) * 4
            const bg = [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0]
            const fg = rgb.map((c, k) => c * a + (bg[k] ?? 0) * (1 - a))
            const [hi, lo] = [lum(fg), lum(bg)].sort((p, q) => q - p) as [number, number]
            ratios.push((hi + 0.05) / (lo + 0.05))
          }
        }
        ratios.sort((p, q) => p - q)
        return {
          text: run.text,
          // No sampled pixel is a failure, reported by name in failing(): never a pass.
          ratio: ratios.length > 0 ? (ratios[Math.floor(ratios.length / 2)] ?? null) : null,
          need: run.large ? 3 : 4.5,
          part: run.part,
        }
      })
    },
    { runs, shot },
  )
}

const failing = (results: Result[]) =>
  results
    .filter((r) => r.ratio === null || r.ratio < r.need)
    .map((r) =>
      r.ratio === null ? `${r.text} no pixels sampled` : `${r.text} ${r.ratio.toFixed(2)}`,
    )

/**
 * Known low ratios on the treemap's active pass, still measured and still failing below `floor`.
 * Each entry must match a run on its platform (a stale entry fails) and stay under the bar.
 */
const ALLOWED: {
  story: string
  platform: NodeJS.Platform
  part: string
  text: string
  floor: number
}[] = [
  // A neighbouring tile's name under the open tooltip's transient drop shadow: with Kitchen
  // focused, the one-line pill ends just above "Electrical" and its shadow darkens the tile
  // under the name to 4.37:1 (linux fonts; on darwin the pill wraps to two lines and covers the
  // name). The shadow token --ch-tooltip-shadow is shared by all charts and is not changed here.
  {
    story: 'charts-treemap--narrow',
    platform: 'linux',
    part: 'treemap-tile-name',
    text: 'Electrical',
    floor: 4,
  },
]

/**
 * Tile names and value lines the treemap's active pass must still measure (the text the stories
 * show, less what the open pill covers), so the pass cannot go vacuous.
 */
// Counted on darwin with the first tile focused (rest − covered): light and dark 23 − 4 (the
// pill opens inside the top of Kitchen, a full-height tile), flat 24 − 2, plain 24 − 1, tone
// 22 − 4, many 52 − 3, narrow 17 − 5 (the pill below Kitchen, wrapped to two lines). Linux
// covers the same, except narrow 17 − 0 (a one-line pill). long-tail: 19 measured on darwin
// with Item 1 focused (most of its 30 tiles are too small for text).
const TILE_TEXT_ACTIVE: Record<string, number> = {
  'charts-treemap--light': 19,
  'charts-treemap--dark': 19,
  'charts-treemap--flat': 22,
  'charts-treemap--plain': 23,
  'charts-treemap--tone': 18,
  'charts-treemap--many': 49,
  'charts-treemap--narrow': 12,
  'charts-treemap--long-tail': 19,
}

for (const id of [...STORIES, 'reference-last-12-weeks--selectable']) {
  for (const theme of THEMELESS.has(id) ? (['light', 'dark'] as const) : [undefined]) {
    test(`${id}${theme ? ` (${theme})` : ''} text keeps its contrast`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await open(page, id, theme)
      const rest = await measure(page)
      // Non-vacuity: a story that renders no measurable text would otherwise pass.
      expect(rest.length, 'no rendered text found').toBeGreaterThan(0)
      expect(failing(rest)).toEqual([])
      // With a point active: the tooltip pill, highlighted labels and dimmed marks.
      const widget = page.getByRole('application').first()
      if ((await widget.count()) > 0) {
        await widget.focus()
        await expect(page.locator('[data-ch-part="tooltip"]').first()).toBeVisible()
        const active = await measure(page)
        expect(active.length, 'no rendered text found').toBeGreaterThan(0)
        expect(failing(active)).toEqual([])
      }
      // A treemap is a listbox of focusable tiles, not an application: focus the first tile for
      // its pill and the active tile's ring.
      const tile = page.locator('#storybook-root [data-ch-part="treemap-tile"]').first()
      if ((await tile.count()) > 0) {
        await tile.focus()
        await expect(page.locator('[data-ch-part="treemap-tooltip"]')).toBeVisible()
        const active = await measure(page)
        const tileText = active.filter((r) => r.part?.startsWith('treemap-tile-'))
        // Non-vacuity: the pill's text and the tiles' text it does not cover are measured.
        expect(active.some((r) => r.part?.startsWith('pill-') && r.text.endsWith('of total'))).toBe(
          true,
        )
        const min = TILE_TEXT_ACTIVE[id]
        expect(min, `${id} needs an entry in TILE_TEXT_ACTIVE`).toBeDefined()
        expect(tileText.length).toBeGreaterThanOrEqual(min ?? Number.POSITIVE_INFINITY)
        // Allowlisted runs are still measured: each must be found, stay at or above its floor and
        // still be under the bar (else the entry is stale and must go).
        const allowed = ALLOWED.filter((a) => a.story === id && a.platform === process.platform)
        const isAllowed = (r: Result) => allowed.some((a) => a.part === r.part && a.text === r.text)
        for (const a of allowed) {
          const run = active.find((r) => r.part === a.part && r.text === a.text)
          expect(run, `allowlisted "${a.text}" is no longer measured`).toBeDefined()
          const ratio = run?.ratio ?? 0
          expect(ratio, `allowlisted "${a.text}" fell below ${a.floor}`).toBeGreaterThanOrEqual(
            a.floor,
          )
          expect(ratio, `allowlisted "${a.text}" now passes: remove the entry`).toBeLessThan(
            run?.need ?? 0,
          )
        }
        expect(failing(active.filter((r) => !isAllowed(r)))).toEqual([])
      }
    })
  }
}

// BulletChart marks (spec §5, owner's decision): the bar is measured against its surface-coloured
// outline, its adjacent colour, not against the band under the outline (the light loss bar is
// about 2.2:1 on the darkest band by design). The hatched forecast's edge is measured against the
// same outline. The tick is measured against every band of its row; where it crosses the bar or
// the forecast, its own surface outline (a 2 px stroke painted under the fill) separates it from
// the bar, so the tick holds 3:1 against that outline and the outline 3:1 against the bar. Every
// story declares how many of each it measures, so the check cannot pass on nothing.
const BULLET_MARKS: Record<
  string,
  { bars: number; forecasts: number; ticks: number; bands: number; crossings: number }
> = {
  'charts-bulletchart--light': { bars: 4, forecasts: 1, ticks: 4, bands: 12, crossings: 2 },
  'charts-bulletchart--dark': { bars: 4, forecasts: 1, ticks: 4, bands: 12, crossings: 2 },
  'charts-bulletchart--narrow': { bars: 4, forecasts: 1, ticks: 4, bands: 12, crossings: 2 },
  'charts-bulletchart--costs': { bars: 4, forecasts: 0, ticks: 4, bands: 12, crossings: 1 },
  'charts-bulletchart--forecast': { bars: 3, forecasts: 2, ticks: 3, bands: 9, crossings: 1 },
  'charts-bulletchart--plain': { bars: 5, forecasts: 0, ticks: 5, bands: 5, crossings: 3 },
}

test('every bullet story is in the mark contrast check', () => {
  expect(STORIES.filter((id) => id.startsWith('charts-bulletchart--')).sort()).toEqual(
    Object.keys(BULLET_MARKS).sort(),
  )
})

for (const [id, expected] of Object.entries(BULLET_MARKS)) {
  for (const theme of THEMELESS.has(id) ? (['light', 'dark'] as const) : [undefined]) {
    test(`${id}${theme ? ` (${theme})` : ''} bullet marks keep 3:1 against what they touch`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await open(page, id, theme)
      const marks = await page.evaluate(() => {
        const root = document.querySelector('#storybook-root') as Element
        const read = (selector: string) =>
          [...root.querySelectorAll(selector)].map((el) => {
            const style = getComputedStyle(el)
            const box = el.getBoundingClientRect()
            return {
              fill: style.fill,
              stroke: style.stroke,
              strokeWidth: Number.parseFloat(style.strokeWidth),
              paintOrder: style.paintOrder,
              opacity: Number.parseFloat(style.opacity),
              left: box.left,
              right: box.right,
              top: box.top,
              bottom: box.bottom,
              mid: box.top + box.height / 2,
            }
          })
        return {
          bars: read('[data-ch-part="bullet-bar"] [data-ch-part="bar"]'),
          outlines: read('[data-ch-part="bullet-outline"]'),
          forecasts: read('[data-ch-part="bullet-forecast"]'),
          ticks: read('[data-ch-part="bullet-target"]'),
          bands: read('[data-ch-part="bullet-band"]'),
          // The story's surface as the chart computes it: a probe painted with --ch-surface.
          surface: (() => {
            const chart = root.querySelector('[data-ch-root]') as Element
            const probe = document.createElement('span')
            probe.style.color = 'var(--ch-surface)'
            chart.append(probe)
            const color = getComputedStyle(probe).color
            probe.remove()
            return color
          })(),
        }
      })
      // The row of a mark: the outline (or the bands) its vertical centre falls in.
      type Mark = (typeof marks.bars)[number]
      const sameRow = (a: Mark, b: Mark) => Math.abs(a.mid - b.mid) < 1
      const outlineOf = (m: Mark) => {
        const found = marks.outlines.filter((o) => sameRow(o, m))
        expect(found, 'one outline per drawn row').toHaveLength(1)
        return found[0] as Mark
      }
      // contrastOf reads anything it cannot parse (e.g. `none`) as black, so every colour it is
      // given must first be a real sRGB colour: a mark that lost its paint fails here.
      const rgb = (color: string) => {
        const m = /^(rgba?|color)\((.*)\)$/.exec(color)
        if (!m || (m[1] === 'color' && !/^srgb\s/.test(m[2] ?? ''))) return null
        const v = (m[2] ?? '').replace(/^srgb\s/, '').match(/-?[\d.]+(?:e[+-]?\d+)?/gi)
        if (!v || v.length < 3) return null
        const alpha = v[3] === undefined ? 1 : Number(v[3])
        if (alpha < 1) return null
        const scale = m[1] === 'color' ? 255 : 1
        return v.slice(0, 3).map((c) => Math.round(Number(c) * scale))
      }
      const surface = rgb(marks.surface)
      expect(surface, `surface ${marks.surface} is a colour`).not.toBeNull()
      // The bar outline and the tick's outline are the surface itself, never a missing paint.
      expect(marks.outlines.length).toBeGreaterThan(0)
      for (const o of marks.outlines) expect(rgb(o.fill), `outline fill ${o.fill}`).toEqual(surface)
      for (const t of marks.ticks)
        expect(rgb(t.stroke), `tick outline ${t.stroke}`).toEqual(surface)
      const failures: string[] = []
      const need = (what: string, a: string, b: string) => {
        expect(rgb(a), `${what}: ${a} is an opaque colour`).not.toBeNull()
        expect(rgb(b), `${what}: ${b} is an opaque colour`).not.toBeNull()
        const ratio = contrastOf(a, b)
        if (!(ratio >= 3)) failures.push(`${what}: ${a} on ${b} is ${ratio.toFixed(2)}:1`)
      }

      // The bar: wrapped by its outline (1 px above, below and past its end) and 3:1 against it.
      expect(marks.bars).toHaveLength(expected.bars)
      for (const bar of marks.bars) {
        expect(bar.right - bar.left, 'the bar is drawn').toBeGreaterThan(0)
        expect(bar.opacity).toBe(1)
        const outline = outlineOf(bar)
        expect(bar.top - outline.top).toBeCloseTo(1, 1)
        expect(outline.bottom - bar.bottom).toBeCloseTo(1, 1)
        expect(outline.right - bar.right).toBeGreaterThanOrEqual(0.99)
        need('bar on its outline', bar.fill, outline.fill)
      }

      // The forecast: its edge (the inked outline of a hatched mark) against the surface outline.
      expect(marks.forecasts).toHaveLength(expected.forecasts)
      for (const forecast of marks.forecasts) {
        expect(forecast.fill).toMatch(/^url\(/)
        expect(forecast.strokeWidth).toBeGreaterThanOrEqual(1)
        const outline = outlineOf(forecast)
        expect(outline.right - forecast.right).toBeCloseTo(1, 1)
        need('forecast edge on its outline', forecast.stroke, outline.fill)
      }

      // The tick: against every band of its row; across a bar, through its own surface outline.
      expect(marks.ticks).toHaveLength(expected.ticks)
      let bandPairs = 0
      let crossings = 0
      for (const tick of marks.ticks) {
        const bands = marks.bands.filter((b) => sameRow(b, tick))
        expect(bands.length).toBeGreaterThan(0)
        // 4 px beyond the bands on both sides.
        for (const band of bands) {
          expect(band.top - tick.top).toBeCloseTo(4, 1)
          expect(tick.bottom - band.bottom).toBeCloseTo(4, 1)
          need('tick on a band', tick.fill, band.fill)
          bandPairs++
        }
        expect(tick.paintOrder).toMatch(/^stroke/)
        expect(tick.strokeWidth).toBeGreaterThanOrEqual(2)
        need('tick on its outline', tick.fill, tick.stroke)
        const crossed = [...marks.bars, ...marks.forecasts].filter(
          (m) => sameRow(m, tick) && m.left < tick.right && m.right > tick.left,
        )
        for (const mark of crossed) {
          crossings++
          need(
            'tick outline on the bar it crosses',
            tick.stroke,
            mark.fill.startsWith('url(') ? mark.stroke : mark.fill,
          )
        }
      }
      expect(bandPairs).toBe(expected.bands)
      expect(crossings).toBe(expected.crossings)
      expect(failures).toEqual([])
    })
  }
}

// CandlestickChart marks: up and down differ by shape, so both must be visible on the surface.
// The wick and the body's stroke (the whole of a hollow up candle) and the fill of a down body
// keep 3:1 against the surface; the last close's dotted line keeps 3:1 against the surface and
// the text on its tag 4.5:1 against the tag. Every story declares how many candles it draws, so
// the check cannot pass on nothing.
const CANDLE_MARKS: Record<string, { up: number; down: number }> = {
  'charts-candlestickchart--light': { up: 15, down: 9 },
  'charts-candlestickchart--dark': { up: 15, down: 9 },
  'charts-candlestickchart--narrow': { up: 15, down: 9 },
  'charts-candlestickchart--plain': { up: 5, down: 3 },
  'charts-candlestickchart--gaps': { up: 3, down: 1 },
}

test('every candlestick story is in the mark contrast check', () => {
  expect(STORIES.filter((id) => id.startsWith('charts-candlestickchart--')).sort()).toEqual(
    Object.keys(CANDLE_MARKS).sort(),
  )
})

for (const [id, expected] of Object.entries(CANDLE_MARKS)) {
  for (const theme of THEMELESS.has(id) ? (['light', 'dark'] as const) : [undefined]) {
    test(`${id}${theme ? ` (${theme})` : ''} candles and the last close keep their contrast`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await open(page, id, theme)
      const marks = await page.evaluate(() => {
        const root = document.querySelector('#storybook-root') as Element
        const paint = (el: Element | null) => {
          if (!el) return null
          const style = getComputedStyle(el)
          const box = el.getBoundingClientRect()
          return {
            fill: style.fill,
            stroke: style.stroke,
            strokeWidth: Number.parseFloat(style.strokeWidth),
            opacity: Number.parseFloat(style.opacity),
            width: box.width,
            height: box.height,
          }
        }
        return {
          candles: [...root.querySelectorAll('[data-ch-part="candle"]')].map((el) => ({
            direction: el.getAttribute('data-ch-direction'),
            opacity: Number.parseFloat(getComputedStyle(el).opacity),
            wick: paint(el.querySelector('[data-ch-part="candle-wick"]')),
            body: paint(el.querySelector('[data-ch-part="candle-body"]')),
          })),
          lines: [...root.querySelectorAll('[data-ch-part="candle-last-line"]')].map(paint),
          tags: [...root.querySelectorAll('[data-ch-part="candle-last-tag"]')].map((el) => ({
            rect: paint(el.querySelector('rect')),
            text: paint(el.querySelector('text')),
            label: el.querySelector('text')?.textContent ?? '',
          })),
          // The story's surface as the chart computes it: a probe painted with --ch-surface.
          surface: (() => {
            const chart = root.querySelector('[data-ch-root]') as Element
            const probe = document.createElement('span')
            probe.style.color = 'var(--ch-surface)'
            chart.append(probe)
            const color = getComputedStyle(probe).color
            probe.remove()
            return color
          })(),
        }
      })
      // contrastOf reads anything it cannot parse (e.g. `none`) as black, so every colour it is
      // given must first be a real, opaque sRGB colour: a mark that lost its paint fails here.
      const rgb = (color: string) => {
        const m = /^(rgba?|color)\((.*)\)$/.exec(color)
        if (!m || (m[1] === 'color' && !/^srgb\s/.test(m[2] ?? ''))) return null
        const v = (m[2] ?? '').replace(/^srgb\s/, '').match(/-?[\d.]+(?:e[+-]?\d+)?/gi)
        if (!v || v.length < 3) return null
        const alpha = v[3] === undefined ? 1 : Number(v[3])
        if (alpha < 1) return null
        const scale = m[1] === 'color' ? 255 : 1
        return v.slice(0, 3).map((c) => Math.round(Number(c) * scale))
      }
      const surface = rgb(marks.surface)
      expect(surface, `surface ${marks.surface} is a colour`).not.toBeNull()
      const failures: string[] = []
      const need = (what: string, a: string, b: string, least: number) => {
        expect(rgb(a), `${what}: ${a} is an opaque colour`).not.toBeNull()
        expect(rgb(b), `${what}: ${b} is an opaque colour`).not.toBeNull()
        const ratio = contrastOf(a, b)
        if (!(ratio >= least)) failures.push(`${what}: ${a} on ${b} is ${ratio.toFixed(2)}:1`)
      }

      expect(marks.candles.filter((c) => c.direction === 'up')).toHaveLength(expected.up)
      expect(marks.candles.filter((c) => c.direction === 'down')).toHaveLength(expected.down)
      for (const candle of marks.candles) {
        const { wick, body, direction } = candle
        if (!wick || !body) throw new Error('a candle without a wick or a body')
        expect(candle.opacity).toBe(1)
        expect(wick.height, 'the wick is drawn').toBeGreaterThan(0)
        expect(body.width, 'the body is drawn').toBeGreaterThan(0)
        expect(wick.strokeWidth).toBeGreaterThanOrEqual(1)
        expect(body.strokeWidth).toBeGreaterThanOrEqual(1)
        need(`${direction} wick on the surface`, wick.stroke, marks.surface, 3)
        need(`${direction} body stroke on the surface`, body.stroke, marks.surface, 3)
        if (direction === 'up') {
          // Hollow: the body is the surface inside its stroke.
          expect(rgb(body.fill), `up body fill ${body.fill}`).toEqual(surface)
        } else {
          need('down body fill on the surface', body.fill, marks.surface, 3)
        }
      }

      // The last close: one dotted line and one tag in every story.
      expect(marks.lines).toHaveLength(1)
      expect(marks.tags).toHaveLength(1)
      const [line] = marks.lines
      const [tag] = marks.tags
      if (!line || !tag?.rect || !tag.text) throw new Error('no last close to measure')
      expect(line.strokeWidth).toBeGreaterThanOrEqual(1)
      need('last close line on the surface', line.stroke, marks.surface, 3)
      expect(tag.label).not.toBe('')
      expect(tag.rect.width, 'the tag is drawn').toBeGreaterThan(0)
      need('last close tag on the surface', tag.rect.fill, marks.surface, 3)
      need('last close text on its tag', tag.text.fill, tag.rect.fill, 4.5)
      expect(failures).toEqual([])
    })
  }
}
