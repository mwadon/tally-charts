import type { CMSClient, DeliveryPage } from '@glokki-cms/sdk'
import { getContentSource } from './content'
import { HOME_SLUG } from './content/cms-slug'
import { slugPattern } from './content/navigation-config'
import { siteUrl } from './metadata'

type Env = Record<string, string | undefined>

/**
 * The page a Markdown request is for: `/index.md` (or `/md`, `/md/index`) is the home page,
 * `/docs/<slug>.md` (or `/md/docs/<slug>`) a docs page. The slug is the one of the site
 * (`home`, `line-chart`), which is what `markdownClient` reads. Anything else is `null`, a 404.
 */
export function resolveMarkdownRequest(request: Request): { slug: string } | null {
  const { pathname } = new URL(request.url)
  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    // An undecodable path matches no page below.
  }
  const segments = decoded
    .replace(/^\/md(?=\/|$)/, '')
    .replace(/\.md$/, '')
    .split('/')
    .filter(Boolean)
  if (segments.length === 0 || (segments.length === 1 && segments[0] === 'index')) {
    return { slug: HOME_SLUG }
  }
  const [first, slug, ...rest] = segments
  if (first !== 'docs' || slug === undefined || rest.length > 0) return null
  if (slug === HOME_SLUG || !slugPattern.test(slug)) return null
  return { slug }
}

/** The HTML page of a Markdown page: the canonical URL in its frontmatter and `Link` header. */
export function markdownPageUrl(page: Pick<DeliveryPage, 'slug'>, env: Env = process.env) {
  const base = siteUrl(env)
  return page.slug === HOME_SLUG ? `${base}/` : `${base}/docs/${page.slug}`
}

/**
 * What `createMarkdownRoute` reads pages from. Not the glokki client itself: the content source
 * also serves the fixtures (dev, tests, CI) and maps the site slug to the slug in glokki. It
 * reads published pages only (no preview), since the response is cached publicly.
 */
export const markdownClient = {
  pages: { getBySlug: (slug: string) => getContentSource().getPage(slug) },
} as unknown as Pick<CMSClient, 'pages'>
