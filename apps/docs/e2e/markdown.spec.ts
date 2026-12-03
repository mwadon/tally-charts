import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

interface Navigation {
  groups: { items: { slug: string }[] }[]
}

const navigation: Navigation = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../content/navigation.json'), 'utf8'),
)

/** `SITE_URL` is unset in the e2e build, so canonical URLs use the default of `siteUrl()`. */
const SITE = 'http://localhost:3100'

/** The Markdown URL and the HTML page of the home page and of every page in the sidebar. */
const PAGES = [
  { md: '/index.md', html: '/' },
  ...navigation.groups.flatMap((g) =>
    g.items.map((i) => ({ md: `/docs/${i.slug}.md`, html: `/docs/${i.slug}` })),
  ),
]

for (const { md, html } of PAGES) {
  test(`${md} is the page as Markdown`, async ({ request }) => {
    const response = await request.get(md)
    expect(response.status()).toBe(200)
    const headers = response.headers()
    expect(headers['content-type']).toBe('text/markdown; charset=utf-8')
    expect(headers['x-robots-tag']).toBe('noindex')
    expect(headers.vary).toContain('Accept')
    expect(headers.link).toBe(`<${SITE}${html === '/' ? '/' : html}>; rel="canonical"`)

    const body = await response.text()
    expect(body).toMatch(/^---\ntitle: ".+"\n/)
    expect(body).toContain(`\nurl: "${SITE}${html === '/' ? '/' : html}"\n`)
    expect(body).not.toContain('<!DOCTYPE')
    // More than the frontmatter: the blocks printed something.
    expect(body.split('\n---\n')[1]?.trim().length).toBeGreaterThan(100)
  })
}

test('a docs page has its example source and its API table', async ({ request }) => {
  const body = await (await request.get('/docs/line-chart.md')).text()
  expect(body).toContain('```tsx\n')
  expect(body).toContain("from 'tally-charts'")
  expect(body).toContain('| Name | Type | Default | Required | Description |')
})

test('the route answers at /md too, and the HTML page is untouched', async ({ request }) => {
  expect((await request.get('/md/docs/line-chart')).headers()['content-type']).toContain(
    'text/markdown',
  )
  expect((await request.get('/docs/line-chart')).headers()['content-type']).toContain('text/html')
})

for (const path of ['/docs/no-such-page.md', '/line-chart.md', '/docs/line-chart/x.md']) {
  test(`${path} is a 404 in plain text`, async ({ request }) => {
    const response = await request.get(path)
    expect(response.status()).toBe(404)
    expect(response.headers()['content-type']).toContain('text/plain')
  })
}
