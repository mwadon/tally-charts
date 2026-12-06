import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import navigation from '../../content/navigation.json'
import { SITE_TAGLINE } from '../../lib/metadata'
import { SiteFooter } from './site-footer'

test('the footer has the name with the tagline and the license', () => {
  render(<SiteFooter />)
  const footer = screen.getByRole('contentinfo')

  expect(within(footer).getByText(SITE_TAGLINE)).toBeTruthy()
  expect(within(footer).getByText('tally-charts · MIT')).toBeTruthy()
  // The name is not a second link to the page the reader is on.
  expect(within(footer).queryByRole('link', { name: 'tally-charts' })).toBeNull()
  expect(footer.querySelector('svg.mark')?.getAttribute('aria-hidden')).toBe('true')
})

test('the license line credits glokki with a link to its site', () => {
  render(<SiteFooter />)

  const link = within(screen.getByRole('contentinfo')).getByRole('link', {
    name: 'powered by glokki',
  })
  expect(link.getAttribute('href')).toBe('https://glokki.com/')
  expect(link.closest('.footer-legal')).not.toBeNull()
})

test('the Project column links GitHub and npm', () => {
  render(<SiteFooter />)

  const nav = screen.getByRole('navigation', { name: 'Project' })
  expect(within(nav).getByRole('link', { name: 'GitHub' }).getAttribute('href')).toBe(
    'https://github.com/mwadon/tally-charts',
  )
  expect(within(nav).getByRole('link', { name: 'npm' }).getAttribute('href')).toBe(
    'https://www.npmjs.com/package/tally-charts',
  )
})

test('each column is a navigation named by its heading', () => {
  render(<SiteFooter />)

  for (const name of ['Start', 'Guides', 'Charts', 'Project']) {
    const nav = screen.getByRole('navigation', { name })
    expect(within(nav).getByRole('heading', { level: 2, name })).toBeTruthy()
    expect(within(nav).getAllByRole('link').length).toBeGreaterThan(1)
  }
})

test('every docs link of the footer is a page of the navigation', () => {
  render(<SiteFooter />)

  const slugs = new Set(navigation.groups.flatMap((group) => group.items.map((item) => item.slug)))
  const hrefs = within(screen.getByRole('contentinfo'))
    .getAllByRole('link')
    .map((link) => link.getAttribute('href') ?? '')
  const docs = hrefs.filter((href) => href.startsWith('/docs/'))
  expect(docs.length).toBeGreaterThan(8)
  for (const href of docs) expect(slugs, href).toContain(href.slice('/docs/'.length))
  expect(hrefs).toContain('#charts')
})
