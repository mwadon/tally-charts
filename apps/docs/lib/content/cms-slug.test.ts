import { expect, test } from 'vitest'
import { cmsSlug, legacyCmsSlug, siteSlug } from './cms-slug'

test('a page is stored in glokki under its path on the site', () => {
  expect(cmsSlug('home')).toBe('/')
  expect(cmsSlug('line-chart')).toBe('/docs/line-chart')
  expect(legacyCmsSlug('home')).toBe('/home')
  expect(legacyCmsSlug('line-chart')).toBe('/line-chart')
})

test.each([
  ['/', 'home'],
  ['', 'home'],
  ['/docs/line-chart', 'line-chart'],
  ['docs/line-chart', 'line-chart'],
  ['/home', 'home'],
  ['/line-chart', 'line-chart'],
  ['line-chart', 'line-chart'],
])('siteSlug(%j) is %j', (slug, expected) => {
  expect(siteSlug(slug)).toBe(expected)
})

test.each([
  ['/docs/home'],
  ['/docs/'],
  ['/docs/a/b'],
  ['/blog/post'],
  ['/docs/../secret'],
  ['/Line-Chart'],
  [undefined],
  [42],
])('siteSlug(%j) is null: not a page of the docs', (slug) => {
  expect(siteSlug(slug)).toBeNull()
})

test('every site slug survives the round trip', () => {
  for (const slug of ['home', 'line-chart', 'migration-1-0']) {
    expect(siteSlug(cmsSlug(slug))).toBe(slug)
    expect(siteSlug(legacyCmsSlug(slug))).toBe(slug)
  }
})
