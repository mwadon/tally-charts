import { slugPattern } from './navigation-config'

/** The slug of the home page on the site and in the fixtures; glokki has it at `/`. */
export const HOME_SLUG = 'home'

const DOCS_PREFIX = '/docs/'

/**
 * The slug of a page in glokki, which is its path on the site: `/` for `home`,
 * `/docs/<slug>` for the rest. The link of a page in the glokki panel is the Frontend URL plus
 * this slug, so it has to be a path the site serves.
 */
export const cmsSlug = (slug: string) => (slug === HOME_SLUG ? '/' : `${DOCS_PREFIX}${slug}`)

/**
 * The slug the CMS used before (`/home`, `/line-chart`). `getPage` still falls back to it and
 * the seed renames such a page, so a tenant seeded the old way keeps working until it is moved.
 */
export const legacyCmsSlug = (slug: string) => `/${slug}`

/**
 * The site slug of a page of glokki, or `null` for a page that is not one of the docs. Reads the
 * current form (`/`, `/docs/line-chart`) and the old one (`/home`, `/line-chart`), with or
 * without the leading `/`.
 */
export function siteSlug(slug: unknown): string | null {
  if (typeof slug !== 'string') return null
  const path = `/${slug.replace(/^\/+/, '')}`
  if (path === '/') return HOME_SLUG
  const bare = path.startsWith(DOCS_PREFIX) ? path.slice(DOCS_PREFIX.length) : path.slice(1)
  // `/docs/home` is not a page: the home page is `/` (or `/home` in the old form).
  if (bare === HOME_SLUG && path.startsWith(DOCS_PREFIX)) return null
  return slugPattern.test(bare) ? bare : null
}
