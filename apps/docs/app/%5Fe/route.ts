import { createInsightsRoute } from '@glokki-cms/sdk'
import { analyticsConfig } from '../../lib/analytics'

/**
 * `POST /_e`: the same-origin proxy of the glokki pageview beacon (`PageAnalytics` in the root
 * layout). It adds the delivery key, the visitor's IP and User-Agent and forwards the beacon to
 * the CMS. Always 204, also when the CMS fails. Where views are not counted (`analyticsConfig`)
 * nothing is forwarded. The folder is `%5Fe` because Next skips folders that start with `_`.
 */
export async function POST(request: Request) {
  const config = analyticsConfig()
  if (!config) {
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  }
  return createInsightsRoute(config).POST(request)
}
