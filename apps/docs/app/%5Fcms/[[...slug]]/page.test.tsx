// @vitest-environment node
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'

const getPage = vi.fn()
vi.mock('../../../lib/content', async (original) => ({
  ...(await original<typeof import('../../../lib/content')>()),
  getContentSource: () => ({
    kind: 'cms',
    getPage,
    getNavigation: async () => ({ groups: [] }),
    listPages: async () => [],
  }),
}))
// The docs layout is an async server component (covered by its own test); a plain wrapper here.
vi.mock('../../docs/layout', () => ({
  default: ({ children }: { children: ReactNode }) => <div data-docs-layout>{children}</div>,
}))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  usePathname: () => '/',
}))

afterEach(() => getPage.mockReset())

const render = async (slug?: string[]) => {
  const { default: EditorPage } = await import('./page')
  return renderToStaticMarkup(await EditorPage({ params: Promise.resolve({ slug }) }))
}

test('a page glokki does not have yet still renders (the editor mounts in the browser)', async () => {
  getPage.mockResolvedValue(null)

  const html = await render(['home'])

  expect(getPage).toHaveBeenCalledWith('home')
  expect(html).toContain('This page has no published content yet.')
  expect(html).toContain('class="home"')
})

test('a delivery API that throws does not keep the editor from opening', async () => {
  getPage.mockRejectedValue(new Error('503'))

  const html = await render(['line-chart'])

  expect(html).toContain('This page has no published content yet.')
  expect(html).toContain('data-docs-layout')
  expect(getPage).toHaveBeenCalledWith('line-chart')
})

test('a path that is no page of the docs is a 404', async () => {
  await expect(render(['a', 'b', 'c'])).rejects.toThrow('NEXT_NOT_FOUND')
  expect(getPage).not.toHaveBeenCalled()
})

test('the route is dynamic and not indexed', async () => {
  const route = await import('./page')

  expect(route.dynamic).toBe('force-dynamic')
  expect(route.metadata.robots).toEqual({ index: false, follow: false })
})
