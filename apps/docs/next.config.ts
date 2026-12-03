import path from 'node:path'
import type { NextConfig } from 'next'
import { editorRewrites } from './lib/editor-route'
import { securityHeaders } from './lib/security-headers'

// The workspace root, so Next does not guess it from lockfiles and warn about it.
const root = path.join(import.meta.dirname, '../..')

const config: NextConfig = {
  outputFileTracingRoot: root,
  turbopack: { root },
  // Next writes an AGENTS.md on first `next dev`; the repo keeps agent rules in CLAUDE.md.
  agentRules: false,
  // Evaluated at build time, like the NEXT_PUBLIC_CMS_EDITOR_ORIGIN the CSP is made from.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders() }]
  },
  // The glokki visual editor opens a page with `?_editor=1`, by the slug the CMS knows, which is the
  // path of the site (`/`, `/docs/line-chart`; the old `/home`, `/line-chart` work too). Those requests go to the dynamic `/_cms` route,
  // which mounts the editor whether or not the page exists yet, so the public pages stay static
  // and never read the query. The browser URL is unchanged.
  async rewrites() {
    return {
      // `/index.md`, `/docs/line-chart.md`: the page as Markdown for agents (`app/md`).
      beforeFiles: [...editorRewrites(), { source: '/:path*.md', destination: '/md/:path*' }],
      afterFiles: [],
      fallback: [],
    }
  },
  // /docs has no page of its own.
  async redirects() {
    return [{ source: '/docs', destination: '/docs/getting-started', permanent: false }]
  },
}

export default config
