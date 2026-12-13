import { expect, type Page, test } from '@playwright/test'

// Windows high contrast, emulated in Chromium (spec §5): marks and focus indicators stay visible.
async function openForced(page: Page, id: string, colorScheme: 'light' | 'dark') {
  await page.emulateMedia({ forcedColors: 'active', colorScheme })
  await page.goto(`/iframe.html?id=${id}&viewMode=story`)
  await page
    .locator('#storybook-root [data-ch-root], #storybook-root [data-ch-part]')
    .first()
    .waitFor()
}

/** A system color as the page computes it, e.g. `rgb(255, 255, 255)` for Canvas. */
function systemColor(page: Page, name: string) {
  return page.evaluate((color) => {
    const probe = document.createElement('span')
    probe.style.color = color
    document.body.append(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }, name)
}

/**
 * Paint helpers for forced-colors tests: the Canvas colour, a resolver and the `isRealColor` check.
 * The helper checks run here, so a helper that accepts everything fails every test using it.
 */
async function colorHelpers(page: Page) {
  const canvas = await systemColor(page, 'Canvas')
  // Computed colors serialize as rgb(), rgba() or color(srgb ...), so resolve them to RGBA
  // numbers in the page (a 1x1 canvas parses every form) and compare those.
  // Resolved twice with different seeds: a value the canvas ignores keeps the seed, so the
  // two results differ and the value counts as unparseable (null), never as a colour.
  const resolve = (value: string) =>
    page.evaluate((v) => {
      const ctx = document.createElement('canvas').getContext('2d', {
        willReadFrequently: true,
      }) as CanvasRenderingContext2D
      const paint = (seed: string) => {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = seed
        ctx.fillStyle = v
        ctx.fillRect(0, 0, 1, 1)
        return [...ctx.getImageData(0, 0, 1, 1).data]
      }
      const first = paint('#010203')
      const second = paint('#fdfcfb')
      return first.every((c, i) => c === second[i]) ? first : null
    }, value)
  const canvasRgba = await resolve(canvas)
  if (!canvasRgba) throw new Error(`Canvas (${canvas}) did not resolve to a color`)
  // Real: not 'none', at least 20% opaque, and after compositing over the Canvas color some
  // channel differs from Canvas by more than 24.
  const isRealColor = async (value: string) => {
    if (value === 'none' || value.startsWith('url(')) return false
    const rgba = await resolve(value)
    if (!rgba) return false
    const [r = 0, g = 0, b = 0, a = 0] = rgba
    if (a < 0.2 * 255) return false
    const over = [r, g, b].map((c, i) => (c * a + (canvasRgba[i] ?? 0) * (255 - a)) / 255)
    return over.some((c, i) => Math.abs(c - (canvasRgba[i] ?? 0)) > 24)
  }
  // The helper can fail: Canvas itself in any serialization, fully transparent, none.
  const [cr = 0, cg = 0, cb = 0] = canvasRgba
  expect(await isRealColor(`color(srgb ${cr / 255} ${cg / 255} ${cb / 255})`)).toBe(false)
  expect(await isRealColor(canvas)).toBe(false)
  expect(await isRealColor('color(srgb 0 0 0 / 0)')).toBe(false)
  expect(await isRealColor('rgb(0 0 0 / 0)')).toBe(false)
  expect(await isRealColor('none')).toBe(false)
  expect(await isRealColor('url(#nope)')).toBe(false)
  expect(await isRealColor('notacolor')).toBe(false)
  expect(await resolve('notacolor')).toBeNull()
  expect(await isRealColor('rgb(255 0 0)')).toBe(true)
  return { canvas, resolve, isRealColor }
}

const MARKS = [
  ['primitives-legend--default', 'legend-swatch'],
  ['reference-gross-margin--light', 'meter-fill'],
  ['primitives-small-pieces--default', 'inline-bar-fill'],
  ['primitives-small-pieces--default', 'dot-count-dot'],
  ['reference-result--light', 'range-dot'],
  ['reference-result--light', 'range-gap'],
] as const

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`forced colors, ${colorScheme} scheme`, () => {
    for (const [id, part] of MARKS) {
      test(`${part} in ${id} keeps a visible fill`, async ({ page }) => {
        await openForced(page, id, colorScheme)
        const canvas = await systemColor(page, 'Canvas')
        const fills = await page
          .locator(`#storybook-root [data-ch-part="${part}"]`)
          .evaluateAll((els) =>
            els.map((el) => {
              const style = getComputedStyle(el)
              return { color: style.backgroundColor, image: style.backgroundImage }
            }),
          )
        expect(fills.length).toBeGreaterThan(0)
        for (const { color, image } of fills) {
          // A hatch is a gradient image over a transparent color; a solid fill is a color.
          if (image !== 'none') continue
          expect(color).not.toBe(canvas)
          expect(color).not.toMatch(/rgba\(.*, 0\)$/)
        }
      })
    }

    test(`a custom color gives way to system colors (${colorScheme})`, async ({ page }) => {
      await openForced(page, 'primitives-small-pieces--colors', colorScheme)
      const root = page.locator('#storybook-root')
      // Segments and swatches are HTML with forced-color-adjust: none, so the fallback is theirs.
      const html = await root.locator('[data-ch-colored="true"]:not(rect)').evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el)
          return { color: style.backgroundColor, image: style.backgroundImage }
        }),
      )
      // A hatch is a gradient over a transparent color; its stripes use the same variable.
      const solid = html.filter(({ image }) => image === 'none').map(({ color }) => color)
      expect(solid.length).toBeGreaterThan(0)
      const bars = await root
        .locator('rect[data-ch-part="bar"][data-ch-colored="true"]')
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))
      expect(bars.length).toBe(4)
      const allowed = new Set([
        await systemColor(page, 'Highlight'),
        await systemColor(page, 'GrayText'),
        await systemColor(page, 'CanvasText'),
      ])
      expect([...solid, ...bars].filter((color) => !allowed.has(color))).toEqual([])
    })

    test(`grouped bars stay visible and apart (${colorScheme})`, async ({ page }) => {
      await openForced(page, 'charts-groupedbarchart--light', colorScheme)
      const canvas = await systemColor(page, 'Canvas')
      const bars = await page
        .locator('#storybook-root rect[data-ch-part="bar"]')
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            const box = el.getBoundingClientRect()
            return {
              fill: style.fill,
              stroke: style.stroke,
              hatched: el.getAttribute('data-ch-fill') !== 'solid',
              left: box.left,
              right: box.right,
            }
          }),
        )
      // 4 quarters × 3 crews, drawn one crew after another.
      expect(bars).toHaveLength(12)
      for (const bar of bars) {
        if (bar.hatched) {
          // A hatch is a pattern; its tone outline keeps the bar's edge.
          expect(bar.stroke).not.toBe('none')
          continue
        }
        expect(bar.fill).not.toBe(canvas)
        expect(bar.fill).not.toBe('none')
        expect(bar.fill).not.toMatch(/rgba\(.*, 0\)$/)
      }
      // Tones collapse onto a few system colors, so the gap is what keeps a group's bars apart.
      for (let row = 0; row < 4; row++) {
        const group = [0, 1, 2].map((s) => bars[s * 4 + row] as (typeof bars)[number])
        for (let k = 1; k < group.length; k++) {
          const prev = group[k - 1] as (typeof bars)[number]
          const next = group[k] as (typeof bars)[number]
          expect(next.left - prev.right).toBeGreaterThanOrEqual(3)
        }
      }
    })

    test(`stacked segments stay visible and apart (${colorScheme})`, async ({ page }) => {
      await openForced(page, 'charts-stackedbarchart--light', colorScheme)
      const canvas = await systemColor(page, 'Canvas')
      const bars = await page
        .locator('#storybook-root rect[data-ch-part="bar"]')
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            const box = el.getBoundingClientRect()
            return {
              fill: style.fill,
              centre: Math.round((box.left + box.right) / 2),
              top: box.top,
              bottom: box.bottom,
            }
          }),
        )
      // 6 months × 3 series, plus the over-budget piece of April's and June's top segment.
      expect(bars).toHaveLength(20)
      for (const bar of bars) {
        expect(bar.fill).not.toBe(canvas)
        expect(bar.fill).not.toBe('none')
        expect(bar.fill).not.toMatch(/rgba\(.*, 0\)$/)
      }
      // Tones collapse onto a few system colors, so the gap is what keeps a stack's segments apart.
      const stacks = new Map<number, typeof bars>()
      for (const bar of bars) stacks.set(bar.centre, [...(stacks.get(bar.centre) ?? []), bar])
      expect(stacks.size).toBe(6)
      for (const stack of stacks.values()) {
        const sorted = [...stack].sort((a, b) => b.top - a.top)
        for (let k = 1; k < sorted.length; k++) {
          const below = sorted[k - 1] as (typeof bars)[number]
          const above = sorted[k] as (typeof bars)[number]
          expect(below.top - above.bottom).toBeGreaterThanOrEqual(1.5)
        }
      }
    })

    test(`stacked area layers, hatch, rule and labels stay visible (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-stackedareachart--light', colorScheme)
      const { canvas, isRealColor } = await colorHelpers(page)
      const layers = await page
        .locator('#storybook-root path[data-ch-part="area-layer"]')
        .evaluateAll((els) =>
          els.map((el) => {
            const fill = getComputedStyle(el).fill
            const id = /^url\("?#([^")]+)"?\)$/.exec(fill)?.[1]
            const pattern = id ? document.getElementById(id) : null
            const line = pattern?.querySelector('line')
            const style = line ? getComputedStyle(line) : undefined
            return {
              fill,
              kind: el.getAttribute('data-ch-fill'),
              hatchStroke: style?.stroke,
              hatchWidth: style ? Number.parseFloat(style.strokeWidth) : 0,
            }
          }),
        )
      // Three layers, each a solid part (W1 to W9) and a hatched one (W9 to W12).
      const solid = layers.filter((l) => l.kind === 'solid')
      const hatched = layers.filter((l) => l.kind === 'hatch')
      expect(solid).toHaveLength(3)
      expect(hatched).toHaveLength(3)
      for (const layer of solid) expect(await isRealColor(layer.fill)).toBe(true)
      // A hatched fill is a url(); what keeps it visible is the stripe line inside its pattern.
      for (const layer of hatched) {
        expect(layer.fill).toMatch(/^url\(/)
        expect(layer.hatchStroke).toBeDefined()
        expect(await isRealColor(layer.hatchStroke as string)).toBe(true)
        expect(layer.hatchWidth).toBeGreaterThan(0)
      }
      // Tones collapse onto few system colors, so the separators keep neighbouring layers apart.
      const separators = await page
        .locator('#storybook-root path[data-ch-part="area-separator"]')
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            return { stroke: style.stroke, width: Number.parseFloat(style.strokeWidth) }
          }),
        )
      expect(separators.length).toBeGreaterThanOrEqual(2)
      for (const sep of separators) {
        expect(sep.stroke).toBe(canvas)
        expect(sep.width).toBeGreaterThanOrEqual(1.5)
      }
      // The hatched part keeps its upper edge: a real stroke, not the canvas colour.
      const edges = await page
        .locator('#storybook-root path[data-ch-part="area-edge"]')
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            return { stroke: style.stroke, width: Number.parseFloat(style.strokeWidth) }
          }),
        )
      expect(edges.length).toBeGreaterThanOrEqual(3)
      for (const edge of edges) {
        expect(await isRealColor(edge.stroke)).toBe(true)
        expect(edge.width).toBeGreaterThanOrEqual(1)
      }
      const rule = await page
        .locator('#storybook-root [data-ch-part="forecast-rule"]')
        .evaluate((el) => ({
          stroke: getComputedStyle(el).stroke,
          box: el.getBoundingClientRect().height,
        }))
      expect(await isRealColor(rule.stroke)).toBe(true)
      expect(rule.box).toBeGreaterThan(50)
      for (const part of ['forecast-label', 'end-label', 'end-value']) {
        const fills = await page
          .locator(`#storybook-root [data-ch-part="${part}"]`)
          .evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))
        expect(fills.length).toBeGreaterThan(0)
        for (const fill of fills) expect(await isRealColor(fill)).toBe(true)
      }
    })

    test(`scatter bubbles, target, rings and labels stay visible (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-scatterchart--light', colorScheme)
      const { canvas, resolve, isRealColor } = await colorHelpers(page)
      const root = '#storybook-root'
      const bubbles = await page.locator(`${root} [data-ch-part="bubble"]`).evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el)
          return { stroke: style.stroke, width: Number.parseFloat(style.strokeWidth) }
        }),
      )
      expect(bubbles).toHaveLength(16)
      // The tinted fill gives way to the page, so the outline alone must carry every bubble.
      for (const bubble of bubbles) {
        expect(await isRealColor(bubble.stroke)).toBe(true)
        expect(bubble.width).toBeGreaterThanOrEqual(1)
      }
      const target = await page.locator(`${root} [data-ch-part="target"]`).evaluate((el) => ({
        stroke: getComputedStyle(el).stroke,
        width: Number.parseFloat(getComputedStyle(el).strokeWidth),
        box: el.getBoundingClientRect().width,
      }))
      expect(await isRealColor(target.stroke)).toBe(true)
      expect(target.width).toBeGreaterThanOrEqual(1)
      expect(target.box).toBeGreaterThan(100)
      for (const part of ['target-label', 'axis-title']) {
        const fills = await page
          .locator(`${root} [data-ch-part="${part}"]`)
          .evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))
        expect(fills.length).toBeGreaterThan(0)
        for (const fill of fills) expect(await isRealColor(fill)).toBe(true)
      }
      // Walking with the keyboard activates a bubble: solid Highlight with a Canvas stroke, and a
      // Highlight ring around it, for an accent bubble and for a loss one (the stylesheet owns the
      // fill, so the tone's own colour never leaks in). System colours are compared as resolved
      // RGBA, not as strings.
      const highlight = await resolve(await systemColor(page, 'Highlight'))
      const canvasRgba = await resolve(canvas)
      await page.keyboard.press('Tab')
      await expect(page.locator(`${root} [role="application"]`)).toBeFocused()
      const sameColor = async (value: string, expected: number[] | null) => {
        expect(expected).not.toBeNull()
        expect(await resolve(value)).toEqual(expected)
      }
      const checkActive = async (tone: string) => {
        const active = page.locator(`${root} [data-ch-part="bubble"][data-ch-active="true"]`)
        await expect(active).toHaveCount(1)
        await expect(active).toHaveAttribute('data-ch-tone', tone)
        const paint = await active.evaluate((el) => ({
          fill: getComputedStyle(el).fill,
          stroke: getComputedStyle(el).stroke,
          width: Number.parseFloat(getComputedStyle(el).strokeWidth),
        }))
        expect(await isRealColor(paint.fill)).toBe(true)
        await sameColor(paint.fill, highlight)
        await sameColor(paint.stroke, canvasRgba)
        expect(paint.width).toBeGreaterThanOrEqual(1.5)
        const ring = await page.locator(`${root} [data-ch-part="bubble-ring"]`).evaluate((el) => ({
          stroke: getComputedStyle(el).stroke,
          width: Number.parseFloat(getComputedStyle(el).strokeWidth),
        }))
        expect(await isRealColor(ring.stroke)).toBe(true)
        await sameColor(ring.stroke, highlight)
        expect(ring.width).toBeGreaterThanOrEqual(1.5)
      }
      await checkActive('accent')
      // End is the largest estimate (accent); one step left is a job under target.
      await page.keyboard.press('End')
      await page.keyboard.press('ArrowLeft')
      await checkActive('loss')
    })

    for (const [story, layers] of [
      ['charts-funnelchart--light', 1],
      ['charts-funnelchart--series', 4],
    ] as const) {
      test(`funnel ribbon, active guide and headers stay visible in ${story} (${colorScheme})`, async ({
        page,
      }) => {
        await openForced(page, story, colorScheme)
        const { canvas, resolve, isRealColor } = await colorHelpers(page)
        const root = '#storybook-root'
        const canvasRgba = await resolve(canvas)
        const areas = await page
          .locator(`${root} path[data-ch-part="funnel-area"]`)
          .evaluateAll((els) =>
            els.map((el) => {
              const style = getComputedStyle(el)
              return {
                fill: style.fill,
                stroke: style.stroke,
                width: Number.parseFloat(style.strokeWidth),
                series: el.getAttribute('data-ch-series'),
              }
            }),
          )
        // The ribbon, or one layer per series: each filled with a system colour, not the page.
        expect(areas).toHaveLength(layers)
        for (const area of areas) {
          expect(await isRealColor(area.fill)).toBe(true)
          // Tones collapse onto few system colours, so Canvas separators keep the layers apart.
          if (area.series) {
            expect(await resolve(area.stroke)).toEqual(canvasRgba)
            expect(area.width).toBeGreaterThanOrEqual(1)
          }
        }
        // Every header text (value, name, continue rate) is painted in a real colour.
        for (const [part, count] of [
          ['funnel-value', 5],
          ['funnel-name', 5],
          ['funnel-rate', 4],
        ] as const) {
          const fills = await page
            .locator(`${root} [data-ch-part="${part}"]`)
            .evaluateAll((els) => els.map((el) => getComputedStyle(el).fill))
          expect(fills).toHaveLength(count)
          for (const fill of fills) expect(await isRealColor(fill)).toBe(true)
        }
        // Walking with the keyboard draws the active step's guide in Highlight, across the figure.
        const highlight = await resolve(await systemColor(page, 'Highlight'))
        expect(highlight).not.toBeNull()
        await page.keyboard.press('Tab')
        await expect(page.locator(`${root} [role="application"]`)).toBeFocused()
        await page.keyboard.press('ArrowRight')
        const guide = page.locator(`${root} [data-ch-part="funnel-guide"][data-ch-active="true"]`)
        await expect(guide).toHaveCount(1)
        const paint = await guide.evaluate((el) => ({
          stroke: getComputedStyle(el).stroke,
          width: Number.parseFloat(getComputedStyle(el).strokeWidth),
          height: el.getBoundingClientRect().height,
        }))
        expect(await isRealColor(paint.stroke)).toBe(true)
        expect(await resolve(paint.stroke)).toEqual(highlight)
        expect(paint.width).toBeGreaterThanOrEqual(1.5)
        expect(paint.height).toBeGreaterThan(200)
      })
    }

    test(`donut slices, the active slice and the list stay visible (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-donutchart--light', colorScheme)
      const { resolve, isRealColor, canvas } = await colorHelpers(page)
      const root = '#storybook-root'
      const canvasRgba = await resolve(canvas)
      const paints = (part: string) =>
        page.locator(`${root} [data-ch-part="${part}"]`).evaluateAll((els) =>
          els.map((el) => {
            // The painted opacity: the element's and every ancestor's.
            let opacity = 1
            for (let node: Element | null = el; node; node = node.parentElement) {
              opacity *= Number.parseFloat(getComputedStyle(node).opacity)
            }
            return { fill: getComputedStyle(el).fill, opacity }
          }),
        )
      // Every slice and swatch is filled with the tone's system colour, never the page.
      for (const part of ['donut-slice', 'donut-swatch']) {
        const fills = await paints(part)
        expect(fills).toHaveLength(5)
        for (const { fill, opacity } of fills) {
          expect(await isRealColor(fill)).toBe(true)
          expect(await resolve(fill)).not.toEqual(canvasRgba)
          expect(opacity).toBe(1)
        }
      }
      // The list and the centre are painted in real colours.
      for (const [part, count] of [
        ['donut-name', 5],
        ['donut-value', 5],
        ['donut-percent', 5],
        ['donut-total', 1],
        ['donut-center-label', 1],
      ] as const) {
        const fills = await paints(part)
        expect(fills).toHaveLength(count)
        for (const { fill, opacity } of fills) {
          expect(await isRealColor(fill)).toBe(true)
          expect(opacity).toBe(1)
        }
      }
      // With a slice active, the others (and their swatches) are dimmed and the active one is not:
      // the slices share a system colour, so the opacity is what tells the active one apart.
      await page.keyboard.press('Tab')
      await expect(page.locator(`${root} [role="application"]`)).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(
        page.locator(`${root} [data-ch-part="donut-row"][data-ch-active="true"]`),
      ).toContainText('Service plans')
      for (const part of ['donut-slice', 'donut-swatch']) {
        const fills = await paints(part)
        expect(fills).toHaveLength(5)
        const [first, active, ...rest] = fills
        expect(active?.opacity).toBe(1)
        expect(await isRealColor(active?.fill ?? 'none')).toBe(true)
        for (const other of [first, ...rest]) {
          expect(other?.opacity).toBeLessThan(0.75)
          expect(await isRealColor(other?.fill ?? 'none')).toBe(true)
        }
      }
      // Text is never dimmed.
      for (const part of ['donut-name', 'donut-value', 'donut-percent']) {
        for (const { fill, opacity } of await paints(part)) {
          expect(await isRealColor(fill)).toBe(true)
          expect(opacity).toBe(1)
        }
      }
    })

    test(`gantt bars, hatch, diamonds, labels and the active row stay visible (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-ganttchart--light', colorScheme)
      const { canvas, resolve, isRealColor } = await colorHelpers(page)
      const root = '#storybook-root'
      const canvasRgba = await resolve(canvas)
      const highlight = await resolve(await systemColor(page, 'Highlight'))
      expect(highlight).not.toBeNull()
      const segments = () =>
        page.locator(`${root} [data-ch-part="gantt-segment"]`).evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            const id = /^url\("?#([^")]+)"?\)$/.exec(style.fill)?.[1]
            const line = id ? document.getElementById(id)?.querySelector('line') : null
            const stripe = line ? getComputedStyle(line) : undefined
            // The painted opacity: the element's and every ancestor's.
            let opacity = 1
            for (let node: Element | null = el; node; node = node.parentElement) {
              opacity *= Number.parseFloat(getComputedStyle(node).opacity)
            }
            return {
              row: el
                .closest('[data-ch-part="gantt-row"]')
                ?.querySelector('[data-ch-part="gantt-name"]')?.textContent,
              kind: el.getAttribute('data-ch-fill'),
              tone: el.getAttribute('data-ch-tone'),
              width: el.getBoundingClientRect().width,
              fill: style.fill,
              stroke: style.stroke,
              strokeWidth: Number.parseFloat(style.strokeWidth),
              stripe: stripe?.stroke,
              stripeWidth: stripe ? Number.parseFloat(stripe.strokeWidth) : 0,
              opacity,
            }
          }),
        )
      // 11 tasks: nine solid parts (done, two of them the overrun tails) and five hatched ones
      // (the rest of the running task and the four planned tasks).
      const all = await segments()
      // Every part paints something: no zero-width part next to a full one.
      expect(all.filter((s) => !(s.width > 0)).map((s) => s.row)).toEqual([])
      const solid = all.filter((s) => s.kind === 'solid')
      const hatched = all.filter((s) => s.kind === 'hatch')
      expect(solid).toHaveLength(9)
      expect(hatched).toHaveLength(5)
      expect(all.filter((s) => s.tone === 'loss').map((s) => s.row)).toEqual([
        'Demolition',
        'Plumbing rough-in',
      ])
      for (const s of solid) {
        expect(await isRealColor(s.fill)).toBe(true)
        expect(await resolve(s.fill)).not.toEqual(canvasRgba)
        expect(s.opacity).toBe(1)
      }
      // A hatched part stays a pattern: a url() fill whose stripe is a real colour, and an outline.
      for (const s of hatched) {
        expect(s.fill).toMatch(/^url\(/)
        expect(await isRealColor(s.stripe ?? 'none')).toBe(true)
        expect(s.stripeWidth).toBeGreaterThan(0)
        expect(await isRealColor(s.stroke)).toBe(true)
        expect(s.strokeWidth).toBeGreaterThanOrEqual(1)
      }
      // Diamonds are CanvasText outlines; the reached one is filled, the upcoming one is not.
      const diamonds = await page
        .locator(`${root} [data-ch-part="gantt-milestone"]`)
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            return {
              reached: el.getAttribute('data-ch-reached') === 'true',
              fill: style.fill,
              stroke: style.stroke,
              width: Number.parseFloat(style.strokeWidth),
            }
          }),
        )
      expect(diamonds.map((d) => d.reached)).toEqual([true, false])
      const canvasText = await resolve(await systemColor(page, 'CanvasText'))
      for (const d of diamonds) {
        expect(await isRealColor(d.stroke)).toBe(true)
        expect(await resolve(d.stroke)).toEqual(canvasText)
        expect(d.width).toBeGreaterThanOrEqual(2)
      }
      expect(await isRealColor(diamonds[0]?.fill ?? 'none')).toBe(true)
      expect(await isRealColor(diamonds[1]?.fill ?? 'none')).toBe(false)
      // Baselines, the now line, value labels, overrun tails and names are painted in real colours.
      const fills = (part: string) =>
        page.locator(`${root} [data-ch-part="${part}"]`).evaluateAll((els) =>
          els.map((el) => ({
            fill: getComputedStyle(el).fill,
            stroke: getComputedStyle(el).stroke,
          })),
        )
      for (const [part, count] of [
        ['gantt-value', 13],
        ['gantt-over', 4],
        ['gantt-name', 13],
        ['gantt-now-label', 1],
        ['gantt-baseline', 11],
      ] as const) {
        const painted = await fills(part)
        expect(painted).toHaveLength(count)
        for (const { fill } of painted) expect(await isRealColor(fill)).toBe(true)
      }
      for (const part of ['gantt-now', 'gantt-milestone-baseline']) {
        const painted = await fills(part)
        expect(painted.length).toBeGreaterThan(0)
        for (const { stroke } of painted) expect(await isRealColor(stroke)).toBe(true)
      }
      // The active row: walk to Plumbing rough-in. Its parts, the overrun tail included, are
      // Highlight; Demolition's tail keeps its own colour, and every other bar is dimmed.
      await page.keyboard.press('Tab')
      await expect(page.locator(`${root} [role="application"]`)).toBeFocused()
      for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown')
      await expect(
        page.locator(`${root} [data-ch-part="gantt-row"][data-ch-active="true"]`),
      ).toContainText('Plumbing rough-in')
      const after = await segments()
      const active = after.filter((s) => s.row === 'Plumbing rough-in')
      const others = after.filter((s) => s.row !== 'Plumbing rough-in')
      expect(active).toHaveLength(2)
      for (const s of active) {
        expect(await resolve(s.fill)).toEqual(highlight)
        expect(s.opacity).toBe(1)
      }
      const otherTail = others.find((s) => s.tone === 'loss')
      expect(otherTail?.row).toBe('Demolition')
      expect(await isRealColor(otherTail?.fill ?? 'none')).toBe(true)
      expect(await resolve(otherTail?.fill ?? 'none')).not.toEqual(highlight)
      for (const s of others) expect(s.opacity).toBeLessThan(0.75)
      // Text is never dimmed.
      for (const part of ['gantt-name', 'gantt-value']) {
        const opacities = await page
          .locator(`${root} [data-ch-part="${part}"]`)
          .evaluateAll((els) =>
            els.map((el) => {
              let opacity = 1
              for (let node: Element | null = el; node; node = node.parentElement) {
                opacity *= Number.parseFloat(getComputedStyle(node).opacity)
              }
              return opacity
            }),
          )
        expect(opacities).toHaveLength(13)
        for (const o of opacities) expect(o).toBe(1)
      }
    })

    for (const [id, counts] of [
      // The targets: 4 rows of 3 bands, bars accent, loss, accent, accent; one forecast; the
      // ticks of rows 1 and 3 cross their bars.
      ['charts-bulletchart--light', { bands: 12, accent: 3, loss: 1, forecasts: 1, crossings: 2 }],
      // Lower is better: Overtime's loss bar is crossed by its tick (64 h against 48 h).
      ['charts-bulletchart--costs', { bands: 12, accent: 3, loss: 1, forecasts: 0, crossings: 1 }],
    ] as const) {
      test(`bullet bands keep a border, bars and ticks stay apart, the hatch stays a pattern in ${id} (${colorScheme})`, async ({
        page,
      }) => {
        await openForced(page, id, colorScheme)
        const { canvas, resolve, isRealColor } = await colorHelpers(page)
        const root = '#storybook-root'
        const canvasRgba = await resolve(canvas)
        const canvasText = await resolve(await systemColor(page, 'CanvasText'))
        const highlight = await resolve(await systemColor(page, 'Highlight'))
        const read = (selector: string) =>
          page.locator(`${root} ${selector}`).evaluateAll((els) =>
            els.map((el) => {
              const style = getComputedStyle(el)
              const box = el.getBoundingClientRect()
              const pattern = /^url\("?#([^")]+)"?\)$/.exec(style.fill)?.[1]
              const line = pattern ? document.getElementById(pattern)?.querySelector('line') : null
              const stripe = line ? getComputedStyle(line) : undefined
              return {
                tone: el.getAttribute('data-ch-tone'),
                fill: style.fill,
                stroke: style.stroke,
                strokeWidth: Number.parseFloat(style.strokeWidth),
                stripe: stripe?.stroke,
                stripeWidth: stripe ? Number.parseFloat(stripe.strokeWidth) : 0,
                left: box.left,
                right: box.right,
                mid: box.top + box.height / 2,
                width: box.width,
              }
            }),
          )

        // Bands lose their greys and keep their extent through a GrayText border.
        const bands = await read('[data-ch-part="bullet-band"]')
        expect(bands).toHaveLength(counts.bands)
        for (const band of bands) {
          expect(await resolve(band.fill)).toEqual(canvasRgba)
          expect(await isRealColor(band.stroke)).toBe(true)
          expect(band.strokeWidth).toBeGreaterThanOrEqual(1)
        }
        // The bar outline is Canvas, so it separates the bar from the band borders.
        const outlines = await read('[data-ch-part="bullet-outline"]')
        expect(outlines.length).toBeGreaterThan(0)
        for (const o of outlines) expect(await resolve(o.fill)).toEqual(canvasRgba)

        // Bars: system colours, never Canvas; accent is Highlight, loss CanvasText.
        const bars = await read('[data-ch-part="bullet-bar"] [data-ch-part="bar"]')
        expect(bars.filter((b) => b.tone === 'accent')).toHaveLength(counts.accent)
        expect(bars.filter((b) => b.tone === 'loss')).toHaveLength(counts.loss)
        for (const bar of bars) {
          expect(bar.width).toBeGreaterThan(0)
          expect(await isRealColor(bar.fill)).toBe(true)
          expect(await resolve(bar.fill)).toEqual(bar.tone === 'loss' ? canvasText : highlight)
        }

        // Ticks: CanvasText with a Canvas outline painted under the fill. They differ from the
        // canvas and from every accent bar; where a tick crosses a bar it differs from that bar or,
        // for a loss bar (CanvasText too), its Canvas outline parts the two.
        const ticks = await read('[data-ch-part="bullet-target"]')
        expect(ticks.length).toBeGreaterThan(0)
        let crossings = 0
        for (const tick of ticks) {
          expect(await isRealColor(tick.fill)).toBe(true)
          expect(await resolve(tick.fill)).toEqual(canvasText)
          expect(await resolve(tick.stroke)).toEqual(canvasRgba)
          expect(tick.strokeWidth).toBeGreaterThanOrEqual(2)
          for (const bar of bars.filter((b) => b.tone === 'accent')) {
            expect(await resolve(bar.fill)).not.toEqual(await resolve(tick.fill))
          }
          const crossed = bars.filter(
            (b) => Math.abs(b.mid - tick.mid) < 1 && b.left < tick.right && b.right > tick.left,
          )
          for (const bar of crossed) {
            crossings++
            expect(await resolve(tick.stroke)).not.toEqual(await resolve(bar.fill))
          }
        }
        expect(crossings).toBe(counts.crossings)

        // The hatched forecast stays a pattern: a url() fill with real stripes, and an outline.
        const forecasts = await read('[data-ch-part="bullet-forecast"]')
        expect(forecasts).toHaveLength(counts.forecasts)
        for (const f of forecasts) {
          expect(f.fill).toMatch(/^url\(/)
          expect(await isRealColor(f.stripe ?? 'none')).toBe(true)
          expect(f.stripeWidth).toBeGreaterThan(0)
          expect(await isRealColor(f.stroke)).toBe(true)
          expect(f.strokeWidth).toBeGreaterThanOrEqual(1)
        }

        // The key: band swatches keep a border, the target tick is CanvasText, the Forecast
        // swatch (only where a hatch is drawn) is still a pattern with an outline, text is real.
        const swatches = await read('[data-ch-part="bullet-key-item"][data-ch-kind="band"] rect')
        expect(swatches).toHaveLength(3)
        for (const s of swatches) {
          expect(await isRealColor(s.stroke)).toBe(true)
          expect(s.strokeWidth).toBeGreaterThanOrEqual(1)
        }
        const keyTick = await read('[data-ch-part="bullet-key-item"][data-ch-kind="target"] rect')
        expect(keyTick).toHaveLength(1)
        expect(await isRealColor(keyTick[0]?.fill ?? 'none')).toBe(true)
        expect(await resolve(keyTick[0]?.fill ?? 'none')).toEqual(canvasText)
        const keyHatch = await read('[data-ch-part="bullet-key-item"] [data-ch-fill="hatch"]')
        expect(keyHatch).toHaveLength(counts.forecasts > 0 ? 1 : 0)
        for (const h of keyHatch) {
          expect(h.fill).toMatch(/^url\(/)
          expect(await isRealColor(h.stripe ?? 'none')).toBe(true)
          expect(h.stripeWidth).toBeGreaterThan(0)
          expect(await isRealColor(h.stroke)).toBe(true)
          expect(h.strokeWidth).toBeGreaterThanOrEqual(1)
        }
        const keyText = await read('[data-ch-part="bullet-key-item"] text')
        expect(keyText.length).toBe(counts.forecasts > 0 ? 5 : 4)
        for (const t of keyText) expect(await isRealColor(t.fill)).toBe(true)
      })
    }

    test(`candles stay hollow and filled, the last close keeps its tag, the legend its outline (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-candlestickchart--light', colorScheme)
      const { canvas, resolve, isRealColor } = await colorHelpers(page)
      const root = '#storybook-root'
      const canvasRgba = await resolve(canvas)
      const canvasText = await resolve(await systemColor(page, 'CanvasText'))
      expect(canvasText).not.toEqual(canvasRgba)
      const read = (selector: string) =>
        page.locator(`${root} ${selector}`).evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            return {
              direction: el.closest('[data-ch-direction]')?.getAttribute('data-ch-direction'),
              fill: style.fill,
              stroke: style.stroke,
              strokeWidth: Number.parseFloat(style.strokeWidth),
            }
          }),
        )

      // Both tones are CanvasText, so the shape carries the direction: an up body is Canvas
      // inside a CanvasText stroke, a down body is CanvasText all through.
      const bodies = await read('[data-ch-part="candle-body"]')
      expect(bodies.filter((b) => b.direction === 'up')).toHaveLength(15)
      expect(bodies.filter((b) => b.direction === 'down')).toHaveLength(9)
      for (const body of bodies) {
        expect(await resolve(body.stroke)).toEqual(canvasText)
        expect(body.strokeWidth).toBeGreaterThanOrEqual(1)
        expect(await resolve(body.fill)).toEqual(body.direction === 'up' ? canvasRgba : canvasText)
      }
      const wicks = await read('[data-ch-part="candle-wick"]')
      expect(wicks).toHaveLength(24)
      for (const wick of wicks) {
        expect(await resolve(wick.stroke)).toEqual(canvasText)
        expect(wick.strokeWidth).toBeGreaterThanOrEqual(1)
      }
      // The volume bars stay visible.
      const volumes = await read('[data-ch-part="candle-volume"]')
      expect(volumes).toHaveLength(24)
      for (const bar of volumes) expect(await isRealColor(bar.fill)).toBe(true)

      // The last close: a line, and a Canvas tag with a CanvasText border and CanvasText text.
      const [line] = await read('[data-ch-part="candle-last-line"]')
      expect(await isRealColor(line?.stroke ?? 'none')).toBe(true)
      const [tag] = await read('[data-ch-part="candle-last-tag"] rect')
      expect(await resolve(tag?.fill ?? 'none')).toEqual(canvasRgba)
      expect(await resolve(tag?.stroke ?? 'none')).toEqual(canvasText)
      expect(tag?.strokeWidth).toBeGreaterThanOrEqual(1)
      const [tagText] = await read('[data-ch-part="candle-last-tag"] text')
      expect(await resolve(tagText?.fill ?? 'none')).toEqual(canvasText)

      // The legend: the hollow swatch is Canvas inside a CanvasText line, the filled one
      // CanvasText, so the two still tell up from down.
      const swatches = await page
        .locator(`${root} [data-ch-part="legend-swatch"]`)
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el)
            return {
              outline: el.getAttribute('data-ch-outline') === 'true',
              background: style.backgroundColor,
              shadow: style.boxShadow,
            }
          }),
        )
      expect(swatches.map((s) => s.outline)).toEqual([true, false])
      const [hollow, filled] = swatches
      if (!hollow || !filled) throw new Error('no legend swatches')
      expect(await resolve(hollow.background)).toEqual(canvasRgba)
      // The computed shadow is "<colour> 0px 0px 0px 1.5px inset".
      const ring = /^(.+?) 0px 0px 0px 1\.5px inset$/.exec(hollow.shadow)
      expect(ring, `hollow swatch shadow ${hollow.shadow}`).not.toBeNull()
      expect(await resolve(ring?.[1] ?? 'none')).toEqual(canvasText)
      expect(await resolve(filled.background)).toEqual(canvasText)
      expect(await resolve(filled.background)).not.toEqual(await resolve(hollow.background))
    })

    test('heatmap levels differ by border width and keep a focus ring', async ({ page }) => {
      await openForced(page, 'reference-where-it-leaks--light', colorScheme)
      const borders = await page
        .locator('#storybook-root [data-ch-part="heatmap-cell"]')
        .evaluateAll((els) =>
          els.map((el) => [el.getAttribute('data-ch-level'), getComputedStyle(el).borderTopWidth]),
        )
      for (const [level, width] of borders) expect(width).toBe(`${Number(level) || 1}px`)
      await page.getByRole('gridcell', { name: '$14.8K' }).focus()
      const ring = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement as Element)
        return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor }
      })
      expect(ring.style).toBe('solid')
      expect(ring.width).toBe('2px')
      expect(ring.color).toBe(await systemColor(page, 'Highlight'))
    })

    test(`treemap tiles, the active tile and the text stay visible (${colorScheme})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 760 })
      await openForced(page, 'charts-treemap--light', colorScheme)
      const { canvas, resolve, isRealColor } = await colorHelpers(page)
      const root = '#storybook-root'
      const canvasRgba = await resolve(canvas)
      const highlight = await resolve(await systemColor(page, 'Highlight'))
      expect(highlight).not.toBeNull()
      const tiles = await page.locator(`${root} [data-ch-part="treemap-tile"]`).evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el)
          return {
            name: el.getAttribute('aria-label')?.split(',')[0],
            level: el.getAttribute('data-ch-level'),
            background: style.backgroundColor,
            border: style.borderTopColor,
            borderStyle: style.borderTopStyle,
            borderWidth: Number.parseFloat(style.borderTopWidth),
          }
        }),
      )
      expect(tiles).toHaveLength(13)
      // Fills are forced to the page, so each tile needs a border (or a fill) that is not Canvas;
      // as with heatmap cells, the border width carries the level.
      for (const tile of tiles) {
        const border =
          tile.borderStyle !== 'none' && tile.borderWidth >= 1 && (await isRealColor(tile.border))
        const fill =
          (await isRealColor(tile.background)) &&
          JSON.stringify(await resolve(tile.background)) !== JSON.stringify(canvasRgba)
        expect(border || fill, `${tile.name} has no visible edge or fill`).toBe(true)
        expect(tile.borderWidth, tile.name).toBe(Number(tile.level) || 1)
      }
      // Group headers, tile text and the legend are painted in real colours.
      for (const [part, min] of [
        ['treemap-group-name', 4],
        ['treemap-group-total', 4],
        ['treemap-tile-name', 8],
        ['treemap-tile-value', 4],
        ['treemap-legend-title', 1],
        ['legend-label', 5],
      ] as const) {
        const colors = await page
          .locator(`${root} [data-ch-part="${part}"]`)
          .evaluateAll((els) =>
            els
              .filter((el) => el.getBoundingClientRect().width > 0)
              .map((el) => getComputedStyle(el).color),
          )
        expect(colors.length, part).toBeGreaterThanOrEqual(min)
        for (const color of colors) expect(await isRealColor(color), part).toBe(true)
      }
      // The active tile, by keyboard and by hover, has a solid Highlight outline.
      const ringOf = (name: RegExp) =>
        page.getByRole('option', { name }).evaluate((el) => {
          const style = getComputedStyle(el)
          return {
            style: style.outlineStyle,
            width: Number.parseFloat(style.outlineWidth),
            color: style.outlineColor,
          }
        })
      await page.keyboard.press('Tab')
      await expect(page.getByRole('option', { name: /^Kitchen, / })).toBeFocused()
      const focusRing = await ringOf(/^Kitchen, /)
      expect(focusRing.style).toBe('solid')
      expect(focusRing.width).toBe(2)
      expect(await resolve(focusRing.color)).toEqual(highlight)
      // Another tile, under the pointer, while the focus stays on Kitchen.
      await page.getByRole('option', { name: /^Decks, / }).hover()
      await expect(
        page.locator(`${root} [data-ch-part="treemap-tile"][data-ch-active="true"]`),
      ).toHaveAccessibleName(/^Decks, /)
      const hoverRing = await ringOf(/^Decks, /)
      expect(hoverRing.style).toBe('solid')
      expect(hoverRing.width).toBe(2)
      expect(await resolve(hoverRing.color)).toEqual(highlight)
      // A tile that is neither active nor focused has no ring.
      expect((await ringOf(/^Bath, /)).style).toBe('none')
    })

    test(`runway cells keep a visible edge (${colorScheme})`, async ({ page }) => {
      await openForced(page, 'charts-runwaychart--states-light', colorScheme)
      const strokes = await page
        .locator('#storybook-root [data-ch-part="runway-cell"]')
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).stroke))
      expect(strokes.length).toBeGreaterThan(0)
      for (const stroke of strokes) expect(stroke).not.toBe('none')
    })

    test(`a keyboard-focused runway row gets a Highlight ring (${colorScheme})`, async ({
      page,
    }) => {
      await openForced(page, 'charts-runwaychart--states-light', colorScheme)
      const rows = page.locator('#storybook-root [data-ch-part="runway-row"]')
      await page.keyboard.press('Tab')
      await page.keyboard.press('ArrowDown')
      const ring = await rows.nth(1).evaluate((el) => {
        const style = getComputedStyle(el)
        return { style: style.outlineStyle, color: style.outlineColor }
      })
      expect(ring).toEqual({ style: 'solid', color: await systemColor(page, 'Highlight') })
      // The selected row, not focused, keeps its dashed outline.
      expect(await rows.nth(0).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('dashed')
    })

    test('chart text follows the system text color and the widget keeps its ring', async ({
      page,
    }) => {
      await openForced(page, 'reference-estimate-vs-actual--light', colorScheme)
      const text = await systemColor(page, 'CanvasText')
      const fill = await page
        .locator('#storybook-root [data-ch-part="row-label"]')
        .first()
        .evaluate((el) => getComputedStyle(el).fill)
      expect(fill).toBe(text)
      await page.keyboard.press('Tab')
      const ring = await page
        .getByRole('application')
        .evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(ring).toBe('solid')
    })
  })
}
