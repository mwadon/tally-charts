import { CMSPage } from '@glokki-cms/react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { componentRegistry } from '../../../blocks/registry'
import { type DeliveryPage, getContentSource } from '../../../lib/content'
import { editorConfig } from '../../../lib/editor-blocks'
import { resolveEditorTarget } from '../../../lib/editor-route'
import { EditorSwitch } from '../../_components/editor-switch'
import { SiteFooter } from '../../_components/site-footer'
import { SiteHeader } from '../../_components/site-header'
import DocsLayout from '../../docs/layout'

/*
 * The folder is `%5Fcms`, not `_cms`: Next keeps a folder that starts with `_` out of routing,
 * and `%5F` is the encoded underscore that opts back in.
 *
 * Editor counterpart of `/` and `/docs/[slug]`, served at `/_cms/…`. `next.config.ts` rewrites
 * every page request with `?_editor=1` here, so the public pages stay static. The page of the
 * content source is only the starting tree: a page glokki has not published yet (a new tenant, a
 * new page) still gets the editor canvas, because the editor sends its own tree after the
 * handshake. Without an allowed `_editorOrigin` the canvas shows that starting tree and listens
 * to nobody (see `EditorSwitch`).
 */
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { robots: { index: false, follow: false } }

interface Props {
  params: Promise<{ slug?: string[] }>
}

async function loadPage(slug: string): Promise<DeliveryPage | null> {
  try {
    return await getContentSource().getPage(slug)
  } catch {
    // The editor has to open even when the delivery API refuses or is down.
    return null
  }
}

export default async function EditorPage({ params }: Props) {
  const { slug: segments } = await params
  const target = resolveEditorTarget(segments)
  if (!target) notFound()

  const page = await loadPage(target.slug)
  const tree = page?.componentTree ?? []
  const content = (
    <EditorSwitch componentTree={tree} pageSlug={target.pageSlug} config={editorConfig()}>
      {page ? (
        <CMSPage componentTree={tree} registry={componentRegistry} />
      ) : (
        <p>This page has no published content yet.</p>
      )}
    </EditorSwitch>
  )

  if (target.home) {
    return (
      <>
        <SiteHeader home />
        <main id="main" className="home">
          {content}
        </main>
        <SiteFooter />
      </>
    )
  }
  return (
    <DocsLayout>
      <div className="doc-body">
        <article className="doc">
          {page ? (
            <header className="doc-hero">
              <h1>{page.title}</h1>
            </header>
          ) : null}
          {content}
        </article>
      </div>
    </DocsLayout>
  )
}
