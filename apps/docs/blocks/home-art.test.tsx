import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { CtaArt } from './home-art'

test('the ridges of the closing band are decoration colored by classes', () => {
  const { container } = render(<CtaArt />)
  const svg = container.querySelector('svg.cta-art')

  expect(svg?.getAttribute('aria-hidden')).toBe('true')
  expect(svg?.getAttribute('focusable')).toBe('false')
  const paths = [...container.querySelectorAll('path')]
  expect(paths.length).toBeGreaterThan(2)
  for (const path of paths) {
    expect(path.getAttribute('class')).toMatch(/^art-/)
    expect(path.getAttribute('fill')).toBeNull()
  }
})
