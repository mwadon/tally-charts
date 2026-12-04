import { createMessage } from '@glokki-cms/sdk'
import { expect, test } from '@playwright/test'
import { collectErrors, revealCharts } from './support'

const CHART = 'Monthly revenue, actual and forecast'
const copyButtons = '.code-block-bar button'

test('?_editor=1 shows the page through the editor canvas, without errors', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/docs/line-chart?_editor=1')

  await expect(page.getByRole('heading', { level: 1, name: 'LineChart' })).toBeVisible()
  // The server renders copy buttons; the editor's simplified code blocks have none, so zero
  // buttons means the canvas replaced the server content.
  await expect(page.locator(copyButtons)).toHaveCount(0)
  await expect(page.getByRole('application', { name: CHART })).toBeVisible()
  await expect(page.locator('h2#props')).toBeVisible()
  await expect(page.locator('.block-error')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('/?_editor=1 shows the home blocks through the editor canvas, without errors', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await page.goto('/?_editor=1')

  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Opinionated React charts for narrative business dashboards.',
    }),
  ).toBeVisible()
  await expect(page.locator('.block-error')).toHaveCount(0)
  // One dashboard is shown at a time; its charts are live.
  await expect(page.getByRole('tab')).toHaveCount(9)
  const charts = page.locator('.gallery-tile:not([hidden])').getByRole('application')
  await expect(charts.first()).toBeVisible()
  expect(errors).toEqual([])
})

// A tenant seeded before the pages moved under their site paths stores `/home` and `/line-chart`.
test('the old CMS slugs /home and /line-chart open the same pages', async ({ page }) => {
  const errors = collectErrors(page)

  await page.goto('/line-chart?_editor=1')
  await expect(page.getByRole('heading', { level: 1, name: 'LineChart' })).toBeVisible()
  await expect(page.locator(copyButtons)).toHaveCount(0)
  await expect(page.getByRole('application', { name: CHART })).toBeVisible()

  await page.goto('/home?_editor=1')
  await expect(page.getByRole('tab')).toHaveCount(9)
  await expect(page.locator('.block-error')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a slug with no page yet still answers 200 in the editor, and 404 outside it', async ({
  request,
}) => {
  const inEditor = await request.get('/not-written-yet?_editor=1')
  expect(inEditor.status()).toBe(200)
  expect(inEditor.headers()['x-robots-tag'] ?? (await inEditor.text())).toMatch(/noindex/)

  expect((await request.get('/not-written-yet')).status()).toBe(404)
  expect((await request.get('/_cms/home')).status()).toBe(200)
  expect((await request.get('/a/b/c?_editor=1')).status()).toBe(404)
})

test('?_editor=1 leaves files, the API and the preview route alone', async ({ request }) => {
  expect((await request.get('/robots.txt?_editor=1')).headers()['content-type']).toMatch(
    /text\/plain/,
  )
  expect((await request.get('/api/revalidate?_editor=1')).status()).toBe(405)
  expect((await request.get('/preview?_editor=1')).status()).toBe(401)
})

test('/_editor-preview is an empty, unindexed page outside the editor', async ({ page }) => {
  const errors = collectErrors(page)
  const response = await page.goto(
    '/_editor-preview?_editor=1&_editorOrigin=https%3A%2F%2Fevil.example',
  )

  expect(response?.status()).toBe(200)
  await expect(page.locator('main')).toBeEmpty()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  expect(errors).toEqual([])
})

test('without ?_editor=1 the server content stays and nothing is wrapped as a block', async ({
  page,
}) => {
  await page.goto('/docs/line-chart')

  await expect(page.getByRole('application', { name: CHART })).toBeVisible()
  await expect(page.locator(copyButtons).first()).toBeVisible()
  await expect(page.locator('[data-block-id]')).toHaveCount(0)
})

// The glokki iframe adds `_editorOrigin`, and the SDK then renders the tree that origin posts. The
// origin comes from the URL, so it counts only when it is an editor origin (the origin of
// CMS_BASE_URL or one of NEXT_PUBLIC_CMS_EDITOR_ORIGIN), and this build sets neither: whatever the
// URL names, the page keeps the
// server content and ignores the message. Opened as the top window the page is its own parent,
// so the test can post from the very origin the URL names. The allowed case, where the posted
// blocks are rendered and wrapped in data-block-id, is covered by editor-switch.test.tsx.
for (const origin of ['own', 'https://evil.example'] as const) {
  test(`_editorOrigin (${origin}) outside the allowlist does not let a message replace the page`, async ({
    page,
    baseURL,
  }) => {
    const errors = collectErrors(page)
    const named = origin === 'own' ? new URL(baseURL ?? '').origin : origin
    await page.goto(`/docs/line-chart?_editor=1&_editorOrigin=${encodeURIComponent(named)}`)
    await expect(page.getByRole('heading', { level: 1, name: 'LineChart' })).toBeVisible()
    await page.waitForLoadState('networkidle')

    const message = createMessage('tree:update', {
      componentTree: [{ id: 'x', type: 'prose', props: { markdown: 'INJECTED BY THE FRAME' } }],
      selectedBlockId: null,
      viewport: 'desktop',
    })
    await page.evaluate((data) => window.postMessage(data, '*'), message)
    // Long enough for the editor chunk to load and render, if it were going to.
    await page.waitForTimeout(1500)

    await expect(page.getByText('INJECTED BY THE FRAME')).toHaveCount(0)
    await expect(page.locator('[data-block-id]')).toHaveCount(0)
    await expect(page.locator(copyButtons).first()).toBeVisible()
    // The editor route mounts every chart lazily and the first card starts below the fold.
    await revealCharts(page)
    await expect(page.getByRole('application', { name: CHART })).toBeVisible()
    expect(errors).toEqual([])
  })
}
