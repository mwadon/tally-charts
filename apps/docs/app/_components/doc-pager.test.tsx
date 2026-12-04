import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { DocPager } from './doc-pager'

const waffle = { slug: 'waffle-columns', label: 'WaffleColumns', available: true }
const area = { slug: 'stacked-area-chart', label: 'StackedAreaChart', available: true }

test('links the previous and the next page, named with their direction', () => {
  render(<DocPager previous={waffle} next={area} />)

  const nav = screen.getByRole('navigation', { name: 'Previous and next page' })
  expect(nav.className).toBe('doc-pager')
  expect(screen.getByRole('link', { name: 'Previous WaffleColumns' }).getAttribute('href')).toBe(
    '/docs/waffle-columns',
  )
  expect(screen.getByRole('link', { name: 'Next StackedAreaChart' }).getAttribute('href')).toBe(
    '/docs/stacked-area-chart',
  )
  for (const icon of nav.querySelectorAll('.doc-pager-icon'))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
})

test('with one neighbour there is one link, and without any no navigation', () => {
  const first = render(<DocPager next={area} />)
  expect(screen.getAllByRole('link')).toHaveLength(1)
  expect(screen.getByRole('link', { name: 'Next StackedAreaChart' }).className).toBe(
    'doc-pager-next',
  )
  first.unmount()

  const { container } = render(<DocPager />)
  expect(container.innerHTML).toBe('')
})
