// @vitest-environment node
import { expect, test } from 'vitest'
import { editorRewrites, resolveEditorTarget } from './editor-route'

test.each([
  [undefined, { slug: 'home', home: true, pageSlug: '/' }],
  [[], { slug: 'home', home: true, pageSlug: '/' }],
  // glokki opens a page by the slug it stores.
  [['home'], { slug: 'home', home: true, pageSlug: '/home' }],
  [['line-chart'], { slug: 'line-chart', home: false, pageSlug: '/line-chart' }],
  // The path of the site works too.
  [['docs', 'line-chart'], { slug: 'line-chart', home: false, pageSlug: '/docs/line-chart' }],
])('%j is the page %j', (segments, target) => {
  expect(resolveEditorTarget(segments)).toEqual(target)
})

test.each([
  [['docs', 'home']],
  [['docs', 'a', 'b']],
  [['blog', 'line-chart']],
  [['..']],
  [['Line_Chart']],
  [['docs', '..%2F']],
])('%j is not a page of the docs', (segments) => {
  expect(resolveEditorTarget(segments)).toBeNull()
})

test('only requests with _editor=1 are rewritten, to /_cms', () => {
  const rules = editorRewrites()

  expect(rules.map((rule) => rule.destination)).toEqual(['/_cms', '/_cms/:path'])
  for (const rule of rules) {
    expect(rule.has).toEqual([{ type: 'query', key: '_editor', value: '1' }])
  }
})

test('the path rule takes page paths and leaves internals, API, CDN, preview and files alone', () => {
  const source = editorRewrites()[1]?.source ?? ''
  const pattern = /^\/:path\((.+)\)$/.exec(source)?.[1] ?? ''
  const matches = (path: string) => new RegExp(`^/(${pattern})$`).test(path)

  for (const path of ['/home', '/line-chart', '/docs/line-chart', '/previewed']) {
    expect(matches(path), path).toBe(true)
  }
  for (const path of [
    '/_cms/home',
    '/_editor-preview',
    '/_next/static/x',
    '/api/revalidate',
    '/cdn/a/b',
    '/preview',
    '/sitemap.xml',
    '/icon.svg',
  ]) {
    expect(matches(path), path).toBe(false)
  }
})
