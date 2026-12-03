import { expect, test } from 'vitest'
import { markdownPageUrl, resolveMarkdownRequest } from './markdown-route'

const resolve = (path: string) => resolveMarkdownRequest(new Request(`http://site.test${path}`))

test.each([
  ['/index.md', 'home'],
  ['/md', 'home'],
  ['/md/index', 'home'],
  ['/docs/line-chart.md', 'line-chart'],
  ['/md/docs/line-chart', 'line-chart'],
  ['/md/docs/line-chart.md', 'line-chart'],
])('%s is the page %s', (path, slug) => {
  expect(resolve(path)).toEqual({ slug })
})

test.each([
  '/line-chart.md',
  '/home.md',
  '/docs/home.md',
  '/docs.md',
  '/docs/line-chart/more.md',
  '/docs/Line_Chart.md',
  '/docs/..%2Fsecret.md',
  '/docs/%E0%A4%A.md',
])('%s is not a page', (path) => {
  expect(resolve(path)).toBeNull()
})

test('the canonical URL is the HTML page under SITE_URL', () => {
  const env = { SITE_URL: 'https://docs.test/' }
  expect(markdownPageUrl({ slug: 'home' }, env)).toBe('https://docs.test/')
  expect(markdownPageUrl({ slug: 'line-chart' }, env)).toBe('https://docs.test/docs/line-chart')
})
