# Docs: Markdown for agents

Date: 2026-12-03. Source: https://glokki.com/docs/markdown-for-agents.md

## Intent

Agents and crawlers read the docs site as Markdown, without page chrome: `/index.md` and
`/docs/<slug>.md` for every published page.

## Goals and non-goals

- Every page in the navigation, and the home page, answers at its `.md` URL in both content
  sources (glokki and the fixtures).
- The Markdown carries what the docs are made of: prose, example source, API tables, tokens, links.
- Not in scope: `Accept: text/markdown` negotiation, `llms.txt`, drafts, charts as images.

## Approaches

1. **`createMarkdownRoute` with an adapter over `getContentSource()`** (chosen). The route takes
   any object with `pages.getBySlug`, so the adapter keeps the fixtures working and reuses the
   slug mapping (`line-chart` ↔ `/docs/line-chart`) and the `cms` cache tag.
2. The glokki client passed directly, as in the guide. Rejected: no Markdown in dev, tests and CI,
   and the slug mapping with its legacy fallback would be written twice.
3. `renderPageToMarkdown` in a hand-written route. Rejected: it repeats the headers, frontmatter
   and error handling the SDK route already has.

## Design

- `app/md/[[...slug]]/route.ts`: `createMarkdownRoute` with `resolve` and `pageUrl` from
  `lib/markdown-route.ts`. Only `/` and `/docs/<slug>` resolve; anything else is a 404.
- `next.config.ts`: rewrite `/:path*.md` → `/md/:path*`, after the editor rewrites.
- `blocks/block-markdown.ts`: a `markdown` hook for each of the 16 blocks, because the SDK
  fallback escapes text and skips `select` and `url` fields. Hooks run only on props that pass
  the block's schema. A chart example is its title and source; charts are never rendered.
- No negotiation on the page URL: it needs a `proxy.ts` in front of every static page, and the
  `.md` URLs already serve agents.

## Tests

- `blocks/block-markdown.test.ts`: every block's output, every block has a hook, every fixture
  block prints something.
- `lib/markdown-route.test.ts`: resolving and canonical URLs.
- `e2e/markdown.spec.ts`: every page of the navigation at its `.md` URL, headers, 404s.
