import { slugPattern } from './content/navigation-config'

/** Path prefix of the dynamic route that renders editor requests (`app/%5Fcms`). */
export const EDITOR_RENDER_PREFIX = '/_cms'

const EDITOR_QUERY = [{ type: 'query' as const, key: '_editor', value: '1' }]

/**
 * `?_editor=1` on a page path is served by `/_cms/<path>`. Left alone: paths that start with `_`
 * (`/_next`, `/_cms` itself, `/_editor-preview`), `/api`, `/cdn`, `/preview` and files (a dot in
 * the path).
 */
export function editorRewrites() {
  return [
    { source: '/', has: EDITOR_QUERY, destination: EDITOR_RENDER_PREFIX },
    {
      source: '/:path((?!_|api/|cdn/|preview$)[^.]+)',
      has: EDITOR_QUERY,
      destination: `${EDITOR_RENDER_PREFIX}/:path`,
    },
  ]
}

export interface EditorTarget {
  /** Slug of the page in the content source (`home`, `line-chart`). */
  slug: string
  home: boolean
  /** The path glokki opened, sent back in the handshake as the page of the session. */
  pageSlug: string
}

/**
 * The page an editor request is for. glokki opens a page by its CMS slug, the path of the site
 * (`/`, `/docs/line-chart`); the slugs a tenant seeded before has (`/home`, `/line-chart`) work too. Anything else is not
 * a page of the docs: `null`.
 */
export function resolveEditorTarget(segments: readonly string[] = []): EditorTarget | null {
  const pageSlug = `/${segments.join('/')}`
  const [first, second, ...rest] = segments
  if (first === undefined) return { slug: 'home', home: true, pageSlug }
  if (rest.length > 0) return null
  const slug = second === undefined ? first : first === 'docs' ? second : null
  if (slug === null || !slugPattern.test(slug)) return null
  if (slug === 'home') return second === undefined ? { slug, home: true, pageSlug } : null
  return { slug, home: false, pageSlug }
}
