import { createClient } from '@glokki-cms/sdk'
import { z } from 'zod'
import { cmsSlug, legacyCmsSlug, siteSlug } from './cms-slug'
import { deliveryPageSchema } from './fixtures'
import {
  loadNavigationConfig,
  type NavigationConfig,
  slugPattern,
  withAvailability,
} from './navigation-config'
import type { ContentSource, DeliveryPage, DeliveryPageListItem } from './types'

export const CMS_TAG = 'cms'
const PAGE_SIZE = 100

// glokki stores a page under its path on the site (`/`, `/docs/line-chart`); the site and the
// fixtures use the bare slug (`home`, `line-chart`). `cms-slug.ts` maps between the two, and still
// reads the form of a tenant that was seeded before (`/home`, `/line-chart`).
const isCurrent = (slug: unknown, site: string) =>
  typeof slug === 'string' && `/${slug.replace(/^\/+/, '')}` === cmsSlug(site)

interface GlokkiOptions {
  baseUrl: string
  tenant: string
  apiKey: string
  /** Read drafts, and never cache: no `cms` tag, `cache: 'no-store'`. Default `false`. */
  preview?: boolean
  /**
   * The preview token of the tenant (`CMS_PREVIEW_TOKEN`), used with `preview` only. The SDK asks
   * the delivery API for a draft (`?preview=true&token=…`) only when it has both; without the
   * token a preview read is uncached but returns the published page.
   */
  previewToken?: string | undefined
  /** Defaults to `content/navigation.json`. */
  navigationConfig?: () => Promise<NavigationConfig>
}

/**
 * Published pages from the glokki delivery API. Every fetch is tagged `cms` for `revalidateTag`;
 * with `preview` it is `no-store` instead, and with a `previewToken` too `getPage` reads the
 * latest draft.
 */
export function createGlokkiSource({
  baseUrl,
  tenant,
  apiKey,
  preview = false,
  previewToken,
  navigationConfig = () => loadNavigationConfig(),
}: GlokkiOptions): ContentSource {
  const client = createClient({
    baseUrl,
    apiKey,
    tenantSlug: tenant,
    ...(preview
      ? {
          preview: true,
          ...(previewToken ? { previewToken } : {}),
          fetchInit: { cache: 'no-store' },
        }
      : { fetchInit: { next: { tags: [CMS_TAG] } } }),
  })

  // A page that is not one of the docs (`siteSlug` is `null`) would be a 404 behind a sitemap
  // entry or a static param, so it is not listed. The offset counts what the API sent, not what
  // was kept. A page stored in both forms is listed once, as the current one.
  async function listPages() {
    const items = new Map<string, DeliveryPageListItem>()
    let received = 0
    for (;;) {
      const { data, meta } = await client.pages.list({ limit: PAGE_SIZE, offset: received })
      received += data.length
      for (const item of data) {
        const slug = siteSlug(item.slug)
        if (slug === null) continue
        if (!items.has(slug) || isCurrent(item.slug, slug)) items.set(slug, { ...item, slug })
      }
      if (data.length === 0 || received >= meta.total) return [...items.values()]
    }
  }

  return {
    kind: 'cms',
    async getPage(slug) {
      // The SDK pastes the slug into the URL, and route params arrive decoded (`..%2F` is `../`):
      // anything but a plain slug could reach other endpoints with the API key.
      if (!slugPattern.test(slug)) return null
      const page =
        (await client.pages.getBySlug(cmsSlug(slug))) ??
        (await client.pages.getBySlug(legacyCmsSlug(slug)))
      if (!page) return null
      const parsed = deliveryPageSchema.safeParse({ ...page, slug })
      if (!parsed.success)
        throw new Error(`glokki page "${slug}": ${z.prettifyError(parsed.error)}`)
      return parsed.data as unknown as DeliveryPage
    },
    listPages,
    async getNavigation() {
      const [config, published] = await Promise.all([navigationConfig(), client.navigation.get()])
      const slugs = new Set(published.map((item) => siteSlug(item.slug)))
      return withAvailability(config, (slug) => slugs.has(slug))
    },
  }
}
