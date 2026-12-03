import { CMSPageEditor, VisualEditorProvider } from '@glokki-cms/react'
import { createMessage } from '@glokki-cms/sdk'
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import line from '../content/line-chart.json'
import type { ComponentNode } from '../lib/content'
import { createEditorBlockRegistry, editorLayoutRegistry, editorRegistry } from './editor-registry'
import { blockRegistry } from './registry'

let errors: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  errors = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  errors.mockRestore()
  history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

const tree = line.componentTree as unknown as ComponentNode[]

function renderEditor(componentTree: ComponentNode[] = tree) {
  return render(
    <VisualEditorProvider
      registry={editorRegistry}
      layoutRegistry={editorLayoutRegistry}
      fallbackTree={componentTree}
      pageSlug="/docs/line-chart"
    >
      <CMSPageEditor />
    </VisualEditorProvider>,
  )
}

test('the editor registry covers exactly the block types of the server registry, in order', () => {
  const types = blockRegistry.getTypes()

  expect(types).toHaveLength(16)
  expect([...editorRegistry.keys()]).toEqual(types)
  for (const component of editorRegistry.values()) expect(component).toBeDefined()
})

// The chart of an example is a lazy import; on a busy CI runner it can take longer than the
// default 1000 ms of `findBy`.
const LAZY_CHART = { timeout: 5000 }

test('CMSPageEditor renders the blocks of line-chart.json from the fallback tree', async () => {
  const { container } = renderEditor()

  expect(await screen.findByRole('heading', { level: 2, name: /^Props/ })).toBeTruthy()
  expect(container.querySelector('h2#props')).not.toBeNull()
  expect(
    await screen.findByRole('application', { name: /Monthly revenue/ }, LAZY_CHART),
  ).toBeTruthy()
  expect(container.querySelector('.block-error')).toBeNull()
  expect(errors).not.toHaveBeenCalled()
})

// Only the SDK's editor mode (`_editor=1` together with `_editorOrigin`, as in the glokki iframe)
// wraps blocks in `[data-block-id]`; the fallback tree above is rendered without wrappers.
test('in editor mode the tree from the CMS is rendered as blocks with data-block-id', async () => {
  const origin = 'http://cms.test'
  // jsdom has no ResizeObserver, which the editor uses to report the page height.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  history.replaceState(null, '', `/docs/line-chart?_editor=1&_editorOrigin=${origin}`)
  const { container } = renderEditor([])

  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', {
        origin,
        data: createMessage('tree:update', {
          componentTree: tree,
          selectedBlockId: null,
          viewport: 'desktop',
        }),
      }),
    )
  })

  expect(
    await screen.findByRole('application', { name: /Monthly revenue/ }, LAZY_CHART),
  ).toBeTruthy()
  const ids = [...container.querySelectorAll('[data-block-id]')].map((el) =>
    el.getAttribute('data-block-id'),
  )
  expect(ids).toEqual((line.componentTree as { id: string }[]).map((node) => node.id))
  expect(container.querySelector('.block-error')).toBeNull()
  expect(errors).not.toHaveBeenCalled()
})

test('the simplified code block shows the plain source without a highlighter', () => {
  const { container } = renderEditor([
    {
      id: 'c1',
      type: 'code-block',
      props: { code: 'const a = 1', lang: 'ts', filename: 'a.ts' },
      children: [],
    },
  ] as unknown as ComponentNode[])

  expect(screen.getByRole('region', { name: 'a.ts' }).textContent).toBe('const a = 1')
  expect(container.querySelector('[style*="--shiki"]')).toBeNull()
  expect(errors).not.toHaveBeenCalled()
})

test('an unknown example or symbol is always a visible error', () => {
  const { container } = renderEditor([
    { id: 'e1', type: 'chart-example', props: { exampleId: 'nope', defaultView: 'preview' } },
    { id: 'e2', type: 'props-table', props: { symbol: 'NotASymbol' } },
  ] as unknown as ComponentNode[])

  const boxes = [...container.querySelectorAll('.block-error')].map((box) => box.textContent)
  expect(boxes).toEqual(['Unknown example: nope', 'Unknown symbol: NotASymbol'])
})

test('the home page blocks render in the editor: the chart is live and a link is always a link', async () => {
  const { container } = renderEditor([
    {
      id: 'h1',
      type: 'hero',
      props: {
        title: 'Charts',
        lede: 'Lede',
        actions: [{ label: 'Docs', href: '/docs/getting-started', primary: true }],
        exampleId: 'bar-chart/margin-by-week',
      },
    },
    {
      id: 'l1',
      type: 'link-row',
      props: { heading: 'Keep going', items: [{ label: 'Soon', href: '/docs/getting-started' }] },
    },
    { id: 'i1', type: 'install', props: { heading: 'Install' } },
    {
      id: 'c1',
      type: 'chart-index',
      props: {
        heading: 'Charts',
        items: [{ label: 'BarChart', text: 'Bars', href: '/docs/bar-chart', thumb: 'bar-chart' }],
      },
    },
    {
      id: 'c2',
      type: 'cta',
      props: { heading: 'Start', actionLabel: 'Begin', actionHref: '/docs/getting-started' },
    },
  ] as unknown as ComponentNode[])

  expect(screen.getByRole('link', { name: /BarChart/ }).getAttribute('href')).toBe(
    '/docs/bar-chart',
  )
  expect(screen.getByRole('link', { name: 'Begin' }).className).toBe('button button-primary')

  expect(
    await screen.findByRole('application', { name: /Margin by week/ }, LAZY_CHART),
  ).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1, name: 'Charts' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Soon' }).getAttribute('href')).toBe(
    '/docs/getting-started',
  )
  expect(container.querySelector('.nav-soon')).toBeNull()
  expect(screen.getByRole('region', { name: 'bash' }).textContent).toBe('npm i tally-charts')
  expect(container.querySelector('.block-error')).toBeNull()
  expect(errors).not.toHaveBeenCalled()
})

test('a home page block with an unknown example is a visible error in the editor', () => {
  const { container } = renderEditor([
    {
      id: 'v1',
      type: 'visual-language',
      props: { heading: 'V', items: [{ title: 'a', text: 'b', exampleId: 'nope/missing' }] },
    },
    { id: 'g1', type: 'gallery', props: { heading: 'G', items: [{ exampleId: 'nope/also' }] } },
  ] as unknown as ComponentNode[])

  const boxes = [...container.querySelectorAll('.block-error')].map((box) => box.textContent)
  expect(boxes).toEqual(['Unknown example: nope/missing', 'Unknown example: nope/also'])
})

test('the gallery and the hero snippet render in the editor', async () => {
  renderEditor([
    {
      id: 'h1',
      type: 'hero',
      props: {
        title: 'Charts',
        lede: 'Lede',
        actions: [],
        exampleId: 'bar-chart/margin-by-week',
        command: 'npm i tally-charts',
        code: '<BarChart />',
        codeFilename: 'a.tsx',
      },
    },
    {
      id: 'g1',
      type: 'gallery',
      props: {
        heading: 'G',
        items: [
          { exampleId: 'line-chart/revenue-forecast', label: 'Forecast' },
          { exampleId: 'bar-chart/margin-by-week' },
        ],
      },
    },
  ] as unknown as ComponentNode[])

  expect(screen.getByRole('region', { name: 'a.tsx' }).textContent).toBe('<BarChart />')
  expect(screen.getByRole('button', { name: 'Copy code: npm i tally-charts' })).toBeTruthy()
  // A tab without a label is named by the title of its example.
  expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
    'Forecast',
    'Margin by week, last 6 weeks',
  ])
  expect(await screen.findByRole('tabpanel', { name: 'Forecast' })).toBeTruthy()
  expect(errors).not.toHaveBeenCalled()
})

test('the editor block registry is the server definitions with the editor components', () => {
  const definitions = blockRegistry.getSerializedDefinitions()
  const registry = createEditorBlockRegistry(definitions, blockRegistry.getCategories())

  expect(registry.getTypes()).toEqual(blockRegistry.getTypes())
  expect(registry.getSerializedDefinitions()).toEqual(definitions)
  expect(registry.getCategories()).toEqual(blockRegistry.getCategories())
  for (const type of registry.getTypes()) {
    expect(registry.getComponent(type), type).toBe(editorRegistry.get(type))
  }
  // The definitions cross the server/client boundary as props, so they must be plain data.
  expect(JSON.parse(JSON.stringify(definitions))).toEqual(definitions)
})
