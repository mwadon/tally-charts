import type { InsightsRouteConfig } from '@glokki-cms/sdk'

type Env = Record<string, string | undefined>

/** Same-origin path of the analytics proxy (`app/%5Fe/route.ts`), the default of `PageAnalytics`. */
export const ANALYTICS_ENDPOINT = '/_e'

/**
 * Config of the glokki pageview proxy, or `null` when views are not counted. Views count only on
 * the live site: `APP_ENV=production` with `CMS_BASE_URL`, `CMS_TENANT` and `CMS_API_KEY` set.
 * A preview deploy has the same CMS variables and would otherwise add its views to the stats of
 * the tenant; a build on fixtures has no CMS to report to.
 */
export function analyticsConfig(env: Env = process.env): InsightsRouteConfig | null {
  if (env.APP_ENV !== 'production') return null
  const { CMS_BASE_URL: baseUrl, CMS_TENANT: tenantSlug, CMS_API_KEY: apiKey } = env
  if (!baseUrl || !tenantSlug || !apiKey) return null
  return { baseUrl, tenantSlug, apiKey }
}
