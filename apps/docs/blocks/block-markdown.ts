import type { BlockMarkdown, MarkdownContext } from '@glokki-cms/sdk'
import type { z } from 'zod'
import api from '../api.generated.json'
import { examples } from '../examples.generated'
import { formatContrast } from '../lib/contrast'
import { PALETTES, type PaletteTone, TOKENS } from '../tokens.generated'
import type { CalloutProps } from './callout'
import type { ChartExampleBlockProps } from './chart-example'
import type { ChartIndexProps } from './chart-index'
import type { CodeBlockProps } from './code-block'
import type { CtaProps } from './cta'
import type { FeatureGridBlockProps } from './feature-grid'
import type { GalleryProps } from './gallery'
import type { HeadingProps } from './heading'
import type { HeroProps } from './hero'
import type { InstallProps } from './install'
import type { LinkRowProps } from './link-row'
import type { PaletteSwatchesProps } from './palette-swatches'
import type { PropsTableProps } from './props-table'
import type { ProseProps } from './prose'
import type { TokenTableProps } from './token-table'
import type { VisualLanguageProps } from './visual-language'

/*
 * How each block reads as Markdown at `/<page>.md` (`app/md`, `createMarkdownRoute` of the glokki
 * SDK). The fallback of the SDK prints only text fields, escaped, so it would drop what the docs
 * are made of: example source, API tables, tokens, links. Every block has a hook here instead.
 * The hooks are synchronous and never render a chart: a chart example is its source.
 */

type Md = MarkdownContext['md']

/**
 * The hook of a block, run only on props that pass its schema. Content from glokki is not
 * validated before it gets here, and a hook that throws makes the SDK print the escaped fields;
 * a block with bad props is left out, as it is on the production page.
 */
export function blockMarkdown<S extends z.ZodType>(
  schema: S,
  render: (props: z.output<S>, ctx: MarkdownContext) => string | null,
): BlockMarkdown<z.output<S>> {
  return (props, ctx) => {
    const parsed = schema.safeParse(props)
    return parsed.success ? render(parsed.data, ctx) : null
  }
}

const join = (...parts: (string | null | undefined | false)[]) =>
  parts.filter((part): part is string => typeof part === 'string' && part !== '').join('\n\n')

/** A fenced code block; the fence is longer than any run of backticks in the code. */
export function fence(code: string, lang = '') {
  const longest = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length))
  const ticks = '`'.repeat(Math.max(3, longest + 1))
  return `${ticks}${lang}\n${code.replace(/\n+$/, '')}\n${ticks}`
}

/** Inline code; the delimiter is longer than any run of backticks in the text. */
function code(text: string) {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const ticks = '`'.repeat(longest + 1)
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : ''
  return `${ticks}${pad}${text}${pad}${ticks}`
}

/** A cell of a GFM table: one line, and `|` escaped (also inside code, as GFM asks). */
const cell = (text: string) =>
  text
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\|/g, '\\|')
    .trim()

function table(head: string[], rows: string[][]) {
  const line = (cells: string[]) => `| ${cells.map(cell).join(' | ')} |`
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n')
}

/** `**title**: text`, the item of a list of cards. */
const titled = (md: Md, title: string, text: string | undefined) =>
  text ? `**${md.escape(title)}**: ${md.escape(text)}` : `**${md.escape(title)}**`

export const proseMarkdown = ({ markdown }: ProseProps) => markdown

export const headingMarkdown = ({ level, text }: HeadingProps, { md }: MarkdownContext) =>
  md.heading(level === '2' ? 2 : 3, text)

const CALLOUT_LABELS = { info: 'Note', warning: 'Warning', tip: 'Tip' } as const

export function calloutMarkdown({ tone, markdown }: CalloutProps) {
  const lines = `**${CALLOUT_LABELS[tone]}:** ${markdown.trim()}`.split('\n')
  return lines.map((line) => (line === '' ? '>' : `> ${line}`)).join('\n')
}

export const codeBlockMarkdown = ({ code: source, lang, filename }: CodeBlockProps) =>
  join(filename && `${code(filename)}:`, fence(source, lang))

/** The title and the source of the example; the chart itself has no text form. */
export function chartExampleMarkdown(
  { exampleId }: ChartExampleBlockProps,
  { md }: MarkdownContext,
) {
  const entry = examples[exampleId]
  return join(`**Example: ${md.escape(entry.title)}**`, fence(entry.source, 'tsx'))
}

interface ApiParam {
  name: string
  type: string
  required: boolean
  default: string | null
  description: string
}

interface ApiSymbol {
  kind: 'component' | 'function' | 'hook'
  props?: ApiParam[]
  params?: ApiParam[]
  returns?: string
}

const symbols = api.symbols as unknown as Record<string, ApiSymbol>

/** The same rows as `PropsTableView`; descriptions are already Markdown (TSDoc). */
export function propsTableMarkdown({ symbol }: PropsTableProps) {
  const entry = symbols[symbol] as ApiSymbol
  const isComponent = entry.kind === 'component'
  const rows = (isComponent ? entry.props : entry.params) ?? []
  const noun = isComponent ? 'props' : 'parameters'
  return join(
    rows.length === 0
      ? `${code(symbol)} has no ${noun}.`
      : table(
          [isComponent ? 'Name' : 'Parameter', 'Type', 'Default', 'Required', 'Description'],
          rows.map((row) => [
            code(row.name),
            code(row.type),
            row.default === null ? '—' : code(row.default),
            row.required ? 'Yes' : 'No',
            row.description === '' ? '—' : row.description,
          ]),
        ),
    entry.returns && `Returns ${code(entry.returns)}`,
  )
}

export function tokenTableMarkdown({ group }: TokenTableProps) {
  const tokens = group === undefined ? TOKENS : TOKENS.filter((token) => token.group === group)
  return table(
    ['Token', 'Light', 'Dark'],
    tokens.map((token) => [code(token.name), code(token.light), code(token.dark)]),
  )
}

const TONES: readonly PaletteTone[] = ['accent', 'accent-soft', 'loss', 'warn', 'gain', 'neutral']

export function paletteSwatchesMarkdown({ palette }: PaletteSwatchesProps) {
  const { light, dark, surface } = PALETTES[palette]
  const hasDark = dark !== undefined && surface.dark !== undefined
  const swatch = (color: string, on: string) => `${code(color)} (${formatContrast(color, on)})`
  return join(
    table(
      ['Token', 'Light', ...(hasDark ? ['Dark'] : [])],
      TONES.map((tone) => [
        code(`--ch-${tone}`),
        swatch(light[tone], surface.light),
        ...(hasDark ? [swatch(dark[tone], surface.dark as string)] : []),
      ]),
    ),
    `${hasDark ? '' : 'Light only: the palette does not change the dark theme. '}Contrast is against \`--ch-surface\` of the same theme.`,
  )
}

/** The page's `# title`, the lede, the buttons as links and the two snippets; no chart. */
export function heroMarkdown(props: HeroProps, { md }: MarkdownContext) {
  return join(
    md.heading(1, props.title),
    md.escape(props.lede),
    md.list(props.actions.map((action) => md.link(action.label, action.href))),
    props.command && fence(props.command, 'bash'),
    props.demoHeading && md.heading(2, props.demoHeading),
    props.demoText && md.escape(props.demoText),
    props.code &&
      join(props.codeFilename && `${code(props.codeFilename)}:`, fence(props.code, 'tsx')),
  )
}

export const visualLanguageMarkdown = (
  { heading, lede, items }: VisualLanguageProps,
  { md }: MarkdownContext,
) =>
  join(
    md.heading(2, heading),
    lede && md.escape(lede),
    md.list(items.map((item) => titled(md, item.title, item.text))),
  )

/** The dashboards by name; they are live charts, so there is nothing more to print. */
export const galleryMarkdown = ({ heading, lede, items }: GalleryProps, { md }: MarkdownContext) =>
  join(
    md.heading(2, heading),
    lede && md.escape(lede),
    md.list(
      items.map((item) => titled(md, item.label ?? examples[item.exampleId].title, item.caption)),
    ),
  )

export const installMarkdown = ({ heading, command }: InstallProps, { md }: MarkdownContext) =>
  join(md.heading(2, heading), command && fence(command, 'bash'))

export const featureGridMarkdown = (
  { heading, items }: FeatureGridBlockProps,
  { md }: MarkdownContext,
) =>
  join(
    md.heading(2, heading),
    md.list(
      items.map((item) => {
        const text = titled(md, item.title, item.text)
        return item.href ? `${text} ${md.link(item.linkLabel ?? item.title, item.href)}` : text
      }),
    ),
  )

export const linkRowMarkdown = ({ heading, items }: LinkRowProps, { md }: MarkdownContext) =>
  join(md.heading(2, heading), md.list(items.map((item) => md.link(item.label, item.href))))

export const chartIndexMarkdown = (
  { heading, lede, items }: ChartIndexProps,
  { md }: MarkdownContext,
) =>
  join(
    md.heading(2, heading),
    lede && md.escape(lede),
    md.list(items.map((item) => `${md.link(item.label, item.href)}: ${md.escape(item.text)}`)),
  )

export const ctaMarkdown = (props: CtaProps, { md }: MarkdownContext) =>
  join(
    md.heading(2, props.heading),
    props.text && md.escape(props.text),
    props.command && fence(props.command, 'bash'),
    props.actionLabel && props.actionHref && md.link(props.actionLabel, props.actionHref),
  )
