import { createMarkdownRoute } from '@glokki-cms/sdk'
import { blockRegistry } from '../../../blocks/registry'
import {
  markdownClient,
  markdownPageUrl,
  resolveMarkdownRequest,
} from '../../../lib/markdown-route'
import { siteUrl } from '../../../lib/metadata'

/**
 * Every published page as Markdown for agents: `/index.md`, `/docs/<slug>.md` (rewritten here by
 * `next.config.ts`). Each block prints itself through its `markdown` hook (`blocks/block-markdown.ts`).
 */
export const { GET } = createMarkdownRoute({
  client: markdownClient,
  blockRegistry,
  siteUrl: siteUrl(),
  resolve: resolveMarkdownRequest,
  pageUrl: (page) => markdownPageUrl(page),
})
