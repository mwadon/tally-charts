import { createHmac } from 'node:crypto'
import { revalidateTag } from 'next/cache'
import { CMS_TAG } from '../../../lib/content/glokki'
import { secretFromHeaders, secretMatches } from '../../../lib/secret'

/**
 * Webhook for the CMS: refreshes everything fetched with the `cms` tag. The secret is
 * `REVALIDATE_SECRET` (or `CMS_REVALIDATE_SECRET`, the name glokki sites use); without one every
 * request is rejected. Two ways to prove it:
 *
 * - glokki signs its webhook: `X-Editor-Signature` is the hex HMAC-SHA256 of
 *   `<X-Editor-Timestamp>.<body>` with the secret;
 * - by hand (`curl`): the secret itself in `Authorization: Bearer` or `x-revalidate-secret`.
 */
export async function POST(request: Request) {
  const expected = process.env.REVALIDATE_SECRET || process.env.CMS_REVALIDATE_SECRET
  if (!expected || !(await authorized(request, expected))) {
    return Response.json({ revalidated: false }, { status: 401 })
  }
  revalidateTag(CMS_TAG, 'max')
  return Response.json({ revalidated: true })
}

async function authorized(request: Request, secret: string) {
  const timestamp = request.headers.get('x-editor-timestamp')
  const signature = request.headers.get('x-editor-signature')
  if (timestamp && signature) {
    const body = await request.text()
    const digest = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')
    return secretMatches(signature, digest)
  }
  return secretMatches(secretFromHeaders(request.headers, 'x-revalidate-secret'), secret)
}
