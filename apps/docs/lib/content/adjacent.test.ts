import { expect, test } from 'vitest'
import { adjacentPages } from './adjacent'
import type { NavigationGroup } from './types'

const page = (slug: string, available = true) => ({ slug, label: slug.toUpperCase(), available })

const groups: NavigationGroup[] = [
  { label: 'Start', items: [page('a')] },
  { label: 'Charts', items: [page('b'), page('soon', false), page('c')] },
  { label: 'Reference', items: [page('d')] },
]

test('the neighbours follow the sidebar order across groups', () => {
  expect(adjacentPages(groups, 'b')).toEqual({ previous: page('a'), next: page('c') })
  expect(adjacentPages(groups, 'c')).toEqual({ previous: page('b'), next: page('d') })
})

test('the first page has no previous one and the last no next one', () => {
  expect(adjacentPages(groups, 'a')).toEqual({ next: page('b') })
  expect(adjacentPages(groups, 'd')).toEqual({ previous: page('c') })
})

test('pages that do not exist yet are skipped, also as the current page', () => {
  expect(adjacentPages(groups, 'b').next?.slug).toBe('c')
  expect(adjacentPages(groups, 'soon')).toEqual({})
})

test('a slug outside the navigation has no neighbours', () => {
  expect(adjacentPages(groups, 'elsewhere')).toEqual({})
  expect(adjacentPages([], 'a')).toEqual({})
})
