import { PageAnalytics } from '@glokki-cms/react'
import { draftMode } from 'next/headers'
import { ANALYTICS_ENDPOINT, analyticsConfig } from '../../lib/analytics'

/**
 * The glokki pageview beacon (cookieless; posts the path and the referrer to `/_e` on mount and
 * on every client-side navigation). Rendered only where views are counted (`analyticsConfig`)
 * and never in draft mode: `PageAnalytics` itself skips the visual editor (`?_editor=1`), but it
 * cannot see a draft preview of this site, which is a cookie and not `?preview=true`.
 */
export async function Analytics() {
  if (!analyticsConfig()) return null
  const { isEnabled } = await draftMode()
  return isEnabled ? null : <PageAnalytics endpoint={ANALYTICS_ENDPOINT} />
}
