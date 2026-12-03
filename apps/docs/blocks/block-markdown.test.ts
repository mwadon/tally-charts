import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type ComponentNode, renderPageToMarkdown } from '@glokki-cms/sdk'
import { expect, test, vi } from 'vitest'
import { examples } from '../examples.generated'
import { fence } from './block-markdown'
import { blockRegistry } from './registry'

vi.mock('next/headers', () => ({ draftMode: vi.fn() }))

const SITE = 'https://docs.test'

const render = (type: string, props: Record<string, unknown>) =>
  renderPageToMarkdown({
    componentTree: [{ id: 'n1', type, props } as ComponentNode],
    blockRegistry,
    data: { title: 'Page', slug: 'page', locale: 'en', publishedAt: null } as never,
    siteUrl: SITE,
  })

test('every block has a markdown hook', () => {
  for (const type of blockRegistry.getTypes()) {
    expect(typeof blockRegistry.getMarkdown(type), type).toBe('function')
  }
})

test('prose is passed through as written, not escaped', () => {
  expect(render('prose', { markdown: 'Use `tone` and **bold** [here](/docs/theming).' })).toBe(
    'Use `tone` and **bold** [here](/docs/theming).\n',
  )
})

test('heading uses its level', () => {
  expect(render('heading', { text: 'Usage', level: '2' })).toBe('## Usage\n')
  expect(render('heading', { text: 'Edge cases', level: '3' })).toBe('### Edge cases\n')
})

test('callout is a blockquote with its label', () => {
  expect(render('callout', { tone: 'warning', markdown: 'First.\n\nSecond `x`.' })).toBe(
    '> **Warning:** First.\n>\n> Second `x`.\n',
  )
})

test('code block is a fence with the language and the filename before it', () => {
  expect(render('code-block', { code: 'const a = 1\n', lang: 'ts', filename: 'a.ts' })).toBe(
    '`a.ts`:\n\n```ts\nconst a = 1\n```\n',
  )
})

test('a fence is longer than the backticks inside the code', () => {
  expect(fence('```\nx\n```', 'md')).toBe('````md\n```\nx\n```\n````')
})

test('chart example is its title and source', () => {
  const entry = examples['line-chart/revenue-forecast']
  const out = render('chart-example', {
    exampleId: 'line-chart/revenue-forecast',
    defaultView: 'preview',
  })
  expect(out).toContain(`**Example: ${entry.title}**`)
  expect(out).toContain('```tsx\n')
  expect(out).toContain(entry.source.trim())
})

test('props table is a GFM table with escaped pipes and the description as Markdown', () => {
  const out = render('props-table', { symbol: 'LineChart' })
  const lines = out.split('\n')
  expect(lines[0]).toBe('| Name | Type | Default | Required | Description |')
  expect(lines[1]).toBe('| --- | --- | --- | --- | --- |')
  expect(lines.find((line) => line.startsWith('| `data` |'))).toBeDefined()
  // Every row has the five columns: an unescaped `|` of a union type would add one.
  for (const line of lines.filter((l) => l.startsWith('|'))) {
    expect(line.split(/(?<!\\)\|/).length, line).toBe(7)
  }
})

test('a function lists parameters and what it returns', () => {
  const out = render('props-table', { symbol: 'runwayForecast' })
  expect(out).toContain('| Parameter | Type |')
  expect(out).toMatch(/\nReturns `.+`\n$/)
})

test('token table lists the tokens of the group with both values', () => {
  const out = render('token-table', { group: 'shared' })
  expect(out).toContain('| Token | Light | Dark |')
  expect(out).toMatch(/\| `--ch-[a-z0-9-]+` \| `.+` \| `.+` \|/)
})

test('palette swatches list each tone with its contrast', () => {
  const out = render('palette-swatches', { palette: 'default' })
  expect(out).toMatch(/\| `--ch-accent` \| `#[0-9a-f]{6}` \(\d+(\.\d+)?:1\) \|/i)
  expect(out).toContain('Contrast is against `--ch-surface` of the same theme.')
})

test('hero is the h1, the lede, absolute links and the snippets, without the chart', () => {
  const out = render('hero', {
    title: 'Charts that say what changed',
    lede: 'Bars and lines.',
    actions: [{ label: 'Read the docs', href: '/docs/line-chart', primary: true }],
    exampleId: 'bar-chart/margin-vs-target',
    command: 'npm i tally-charts',
    demoHeading: 'One component',
    code: '<BarChart />',
    codeFilename: 'App.tsx',
  })
  expect(out).toBe(
    [
      '# Charts that say what changed',
      'Bars and lines.',
      `- [Read the docs](${SITE}/docs/line-chart)`,
      '```bash\nnpm i tally-charts\n```',
      '## One component',
      '`App.tsx`:',
      '```tsx\n<BarChart />\n```\n',
    ].join('\n\n'),
  )
})

test('the home sections are a heading and a list', () => {
  expect(
    render('visual-language', {
      heading: 'A visual language',
      items: [{ title: 'Hatched is plan', text: 'Stripes.', exampleId: 'visual-language/hatch' }],
    }),
  ).toBe('## A visual language\n\n- **Hatched is plan**: Stripes.\n')
  expect(
    render('gallery', {
      heading: 'Dashboards',
      items: [{ exampleId: 'reference/07-forecast', label: 'Forecast', caption: 'Next quarter' }],
    }),
  ).toBe('## Dashboards\n\n- **Forecast**: Next quarter\n')
  expect(render('install', { heading: 'Install' })).toBe(
    '## Install\n\n```bash\nnpm i tally-charts\n```\n',
  )
  expect(
    render('feature-grid', {
      heading: 'Built in',
      items: [{ title: 'Accessible', text: 'Keyboard.', href: '/docs/accessibility' }],
    }),
  ).toBe(`## Built in\n\n- **Accessible**: Keyboard. [Accessible](${SITE}/docs/accessibility)\n`)
  expect(
    render('link-row', {
      heading: 'Keep going',
      items: [{ label: 'GitHub', href: 'https://github.com/' }],
    }),
  ).toBe('## Keep going\n\n- [GitHub](https://github.com/)\n')
  expect(
    render('chart-index', {
      heading: 'Charts',
      items: [{ label: 'BarChart', text: 'Values', href: '/docs/bar-chart', thumb: 'bar-chart' }],
    }),
  ).toBe(`## Charts\n\n- [BarChart](${SITE}/docs/bar-chart): Values\n`)
  expect(
    render('cta', {
      heading: 'Draw',
      command: 'npm i tally-charts',
      actionLabel: 'Getting started',
      actionHref: '/docs/getting-started',
    }),
  ).toBe(
    `## Draw\n\n\`\`\`bash\nnpm i tally-charts\n\`\`\`\n\n[Getting started](${SITE}/docs/getting-started)\n`,
  )
})

test('a block with props that fail its schema is left out', () => {
  expect(render('chart-example', { exampleId: 'no/such', defaultView: 'preview' })).toBe('')
  expect(render('heading', { text: 'x', level: '9' })).toBe('')
})

const CONTENT = join(import.meta.dirname, '../content')
const pages = readdirSync(CONTENT).filter((f) => f.endsWith('.json') && f !== 'navigation.json')

test.each(pages)('fixture %s prints every block', (file) => {
  const page = JSON.parse(readFileSync(join(CONTENT, file), 'utf8'))
  const blocks: ComponentNode[] = page.componentTree
  expect(blocks.length).toBeGreaterThan(0)
  for (const node of blocks) {
    const out = renderPageToMarkdown({
      componentTree: [node],
      blockRegistry,
      data: { title: page.title, slug: page.slug, locale: 'en', publishedAt: null } as never,
      siteUrl: SITE,
    })
    expect(out, `${node.type} ${node.id}`).not.toBe('')
  }
})
