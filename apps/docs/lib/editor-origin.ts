/**
 * The origins in `value` (one, or several separated by commas) as `scheme://host[:port]`. Anything
 * that is not an http(s) URL is dropped, so a wildcard or a stray directive never reaches the
 * allowlist of the editor or the `frame-ancestors` source list.
 */
export function parseEditorOrigins(value: string | undefined): string[] {
  const origins = (value ?? '').split(',').flatMap((entry) => {
    const text = entry.trim()
    if (!/^https?:\/\/[^\s*;,'"]+$/i.test(text)) return []
    try {
      return [new URL(text).origin]
    } catch {
      return []
    }
  })
  return [...new Set(origins)]
}

type Env = Record<string, string | undefined>

/**
 * The origins that may frame the site and drive the visual editor over `postMessage`: the origin
 * of `CMS_BASE_URL` (the glokki admin lives on the origin of its API) and any extra ones of
 * `NEXT_PUBLIC_CMS_EDITOR_ORIGIN` (a dashboard on another host, such as a local one). Server
 * only: `CMS_BASE_URL` does not exist in the browser, so the pages hand the list to
 * `EditorSwitch` as a prop and `next.config.ts` builds the CSP from the same list. Without
 * either variable no origin is trusted.
 */
export function editorOrigins(env: Env = process.env): string[] {
  return [
    ...new Set([
      ...parseEditorOrigins(env.CMS_BASE_URL),
      ...parseEditorOrigins(env.NEXT_PUBLIC_CMS_EDITOR_ORIGIN),
    ]),
  ]
}
