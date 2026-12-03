import { expect, type Page, test } from '@playwright/test'
import { revealCharts, themeSuite } from './support'

const FIRST = 'Operating targets, Q3'
const COSTS = 'Costs against their caps, September'
const OUTLOOK = 'Year-end outlook'
const PLAIN = 'Billed hours per crew member, last week'
const NAMES = [FIRST, COSTS, OUTLOOK, PLAIN]

themeSuite({
  name: 'bullet-chart',
  path: '/docs/bullet-chart',
  h1: 'BulletChart',
  chart: FIRST,
})

const chartOf = (page: Page, name: string) => page.getByRole('application', { name, exact: true })

const layoutOf = (page: Page, name: string) =>
  chartOf(page, name).locator('[data-ch-part="bullet"]').getAttribute('data-ch-layout')

test('/docs/bullet-chart is a page, and the sidebar links to it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const response = await page.goto('/docs/bullet-chart')
  expect(response?.status()).toBe(200)

  await expect(page.getByRole('heading', { level: 1, name: 'BulletChart' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'Documentation' })
  const link = nav.getByRole('link', { name: 'BulletChart', exact: true })
  await expect(link).toHaveAttribute('href', '/docs/bullet-chart')
  await expect(link).toHaveAttribute('aria-current', 'page')
  await expect(nav.locator('.nav-soon', { hasText: 'BulletChart' })).toHaveCount(0)
})

test('/docs/bullet-chart documents the BulletChart props once', async ({ page }) => {
  await page.goto('/docs/bullet-chart')

  await expect(page.getByRole('region', { name: 'Props of BulletChart', exact: true })).toHaveCount(
    1,
  )
})

test('the page has all four examples', async ({ page }) => {
  await page.goto('/docs/bullet-chart')
  await revealCharts(page)

  for (const name of NAMES) await expect(chartOf(page, name)).toBeVisible()
})

test.describe('1280 px', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('rows are columns; the key, the hatch and the shades follow the data', async ({ page }) => {
    await page.goto('/docs/bullet-chart')
    await revealCharts(page)

    for (const name of NAMES) expect(await layoutOf(page, name)).toBe('columns')

    // Three shades, the target and the one drawn hatch.
    const targets = chartOf(page, FIRST)
    await expect(targets.locator('[data-ch-part="bullet-key-item"]')).toHaveText([
      'Poor',
      'Fair',
      'Good',
      'Target',
      'Forecast',
    ])
    await expect(targets.locator('[data-ch-part="bullet-forecast"]')).toHaveCount(1)
    await expect(targets.locator('[data-ch-part="bar"][data-ch-tone="loss"]')).toHaveCount(1)

    // Lower is better: no forecast in the key, the darkest band last in every row.
    const costs = chartOf(page, COSTS)
    await expect(costs.locator('[data-ch-part="bullet-key-item"]')).toHaveText([
      'Poor',
      'Fair',
      'Good',
      'Target',
    ])
    const levels = await costs
      .locator('[data-ch-part="bullet-band"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-ch-level')))
    expect(levels).toEqual(['3', '2', '1', '3', '2', '1', '3', '2', '1', '3', '2', '1'])

    // A forecast below the value draws no hatch: two hatches for three forecasts.
    const outlook = chartOf(page, OUTLOOK)
    await expect(outlook.locator('[data-ch-part="bullet-forecast"]')).toHaveCount(2)
    await expect(
      outlook.locator('[data-ch-part="bullet-key-item"][data-ch-kind="forecast"]'),
    ).toHaveCount(1)

    // No ranges: a plain track per row and no key.
    const plain = chartOf(page, PLAIN)
    await expect(plain.locator('[data-ch-part="bullet-key"]')).toHaveCount(0)
    await expect(plain.locator('[data-ch-part="bullet-band"]')).toHaveCount(5)
  })

  test('the keyboard walks the rows and announces the figures, the difference and the band', async ({
    page,
  }) => {
    await page.goto('/docs/bullet-chart')
    const chart = chartOf(page, FIRST)
    await chart.focus()
    const live = chart.locator('xpath=ancestor::figure[1]').locator('[aria-live]')
    await expect(live).toHaveText('1 of 4, Gross margin, 36%, target 32%, +4 pts, Good')
    await page.keyboard.press('ArrowDown')
    await expect(live).toHaveText('2 of 4, On-time completion, 84%, target 90%, −6 pts, Fair')
    await page.keyboard.press('End')
    await expect(live).toHaveText(
      '4 of 4, Revenue, full year, $1.52M, target $2M, forecast $1.84M, −$160K, Good',
    )
    const tooltip = page.locator('[data-ch-part="tooltip"]')
    await expect(tooltip).toContainText('−$160K forecast')
    await page.keyboard.press('Escape')
    await expect(tooltip).toHaveCount(0)
  })
})

test.describe('375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('rows stack their texts above the bands', async ({ page }) => {
    await page.goto('/docs/bullet-chart')
    await revealCharts(page)

    for (const name of NAMES) expect(await layoutOf(page, name)).toBe('stacked')
  })
})
