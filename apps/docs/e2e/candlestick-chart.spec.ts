import { expect, type Page, test } from '@playwright/test'
import { revealCharts, themeSuite } from './support'

const FIRST = 'Lumber price per thousand board feet, daily'
const LEGEND = 'Plywood sheet price, daily, with a legend'
const WEEKLY = 'Copper pipe price per foot, weekly'
const FIXED = 'Concrete price per cubic yard, monthly, fixed scale'
const NAMES = [FIRST, LEGEND, WEEKLY, FIXED]

themeSuite({
  name: 'candlestick-chart',
  path: '/docs/candlestick-chart',
  h1: 'CandlestickChart',
  chart: FIRST,
})

const chartOf = (page: Page, name: string) => page.getByRole('application', { name, exact: true })

const candlesOf = (page: Page, name: string, direction: 'up' | 'down') =>
  chartOf(page, name).locator(`[data-ch-part="candle"][data-ch-direction="${direction}"]`)

test('/docs/candlestick-chart is a page, and the sidebar links to it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const response = await page.goto('/docs/candlestick-chart')
  expect(response?.status()).toBe(200)

  await expect(page.getByRole('heading', { level: 1, name: 'CandlestickChart' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Documentation' })
  const link = nav.getByRole('link', { name: 'CandlestickChart', exact: true })
  await expect(link).toHaveAttribute('href', '/docs/candlestick-chart')
  await expect(link).toHaveAttribute('aria-current', 'page')
  await expect(nav.locator('.nav-soon', { hasText: 'CandlestickChart' })).toHaveCount(0)
})

test('/docs/candlestick-chart documents the CandlestickChart props once', async ({ page }) => {
  await page.goto('/docs/candlestick-chart')

  await expect(
    page.getByRole('region', { name: 'Props of CandlestickChart', exact: true }),
  ).toHaveCount(1)
})

test('the page has all four examples', async ({ page }) => {
  await page.goto('/docs/candlestick-chart')
  await revealCharts(page)

  for (const name of NAMES) await expect(chartOf(page, name)).toBeVisible()
})

test.describe('1280 px', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('candles, volume, the last close and the legend follow the data', async ({ page }) => {
    await page.goto('/docs/candlestick-chart')
    await revealCharts(page)

    // 24 trading days: 15 close up (hollow) and 9 down (filled), a volume bar each, dates on the axis.
    const lumber = chartOf(page, FIRST)
    await expect(candlesOf(page, FIRST, 'up')).toHaveCount(15)
    await expect(candlesOf(page, FIRST, 'down')).toHaveCount(9)
    await expect(lumber.locator('[data-ch-part="candle-volume"]')).toHaveCount(24)
    await expect(lumber.locator('[data-ch-part="candle-last-tag"]')).toHaveText('$576')
    await expect(lumber.locator('[data-ch-side="bottom"]')).toContainText('Oct 19')

    // Up and down differ without colour: the up body is the surface, the down body its tone.
    const fills = await lumber.evaluate((el) => {
      const fill = (direction: string) => {
        const body = el.querySelector(
          `[data-ch-part="candle"][data-ch-direction="${direction}"] [data-ch-part="candle-body"]`,
        )
        return body ? getComputedStyle(body).fill : ''
      }
      return {
        up: fill('up'),
        down: fill('down'),
        surface: getComputedStyle(document.body).backgroundColor,
      }
    })
    expect(fills.up).toBe(fills.surface)
    expect(fills.down).not.toBe(fills.surface)

    // The legend above the second chart: a hollow swatch for up, a filled one for down.
    await expect(candlesOf(page, LEGEND, 'up')).toHaveCount(10)
    await expect(candlesOf(page, LEGEND, 'down')).toHaveCount(6)
    const card = page.locator('.chart-example', { has: chartOf(page, LEGEND) })
    const swatches = card.locator('[data-ch-part="legend-swatch"]')
    await expect(swatches).toHaveCount(2)
    await expect(swatches.nth(0)).toHaveAttribute('data-ch-outline', 'true')
    await expect(swatches.nth(1)).not.toHaveAttribute('data-ch-outline', /.*/)
    await expect(chartOf(page, LEGEND).locator('[data-ch-part="candle-last-tag"]')).toHaveText(
      '$42',
    )

    // Categories as they are, no volume strip.
    const weekly = chartOf(page, WEEKLY)
    await expect(weekly.locator('[data-ch-part="candle"]')).toHaveCount(12)
    await expect(weekly.locator('[data-ch-part="candle-volumes"]')).toHaveCount(0)
    await expect(weekly.locator('[data-ch-side="bottom"]')).toContainText('W36')
    await expect(weekly.locator('[data-ch-part="candle-last-tag"]')).toHaveText('47.8')

    // A fixed scale from $130 to $170 and no last close.
    const fixed = chartOf(page, FIXED)
    await expect(fixed.locator('[data-ch-part="candle"]')).toHaveCount(12)
    await expect(fixed.locator('[data-ch-part="candle-last"]')).toHaveCount(0)
    const prices = fixed.locator('[data-ch-side="left"]')
    await expect(prices).toContainText('$130')
    await expect(prices).toContainText('$170')
  })

  test('the keyboard walks the candles and announces the period, the prices and the volume', async ({
    page,
  }) => {
    await page.goto('/docs/candlestick-chart')
    const chart = chartOf(page, FIRST)
    await chart.focus()
    const live = chart.locator('xpath=ancestor::figure[1]').locator('[aria-live]')
    await expect(live).toHaveText(
      '1 of 24, Oct 19, open $512, high $523, low $506, close $520, volume 380',
    )
    await page.keyboard.press('ArrowRight')
    await expect(live).toHaveText(
      '2 of 24, Oct 20, open $520, high $526, low $518, close $524, volume 290',
    )
    await page.keyboard.press('End')
    await expect(live).toHaveText(
      '24 of 24, Nov 19, open $570, high $578, low $564, close $576, volume 190',
    )
    const tooltip = page.locator('[data-ch-part="tooltip"]')
    await expect(tooltip).toContainText('Nov 19')
    await expect(tooltip).toContainText('$576')
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
  })
})

test.describe('375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('every candle is still drawn and the date labels thin out', async ({ page }) => {
    await page.goto('/docs/candlestick-chart')
    await revealCharts(page)

    const lumber = chartOf(page, FIRST)
    await expect(lumber.locator('[data-ch-part="candle"]')).toHaveCount(24)
    const labels = await lumber.locator('[data-ch-side="bottom"] text').count()
    expect(labels).toBeGreaterThan(1)
    expect(labels).toBeLessThan(24)
  })
})
