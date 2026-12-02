import type { Metadata } from 'next'
import { editorConfig } from '../../lib/editor-blocks'
import { EditorSwitch } from '../_components/editor-switch'

/*
 * `/_editor-preview`: where glokki edits block templates, saved trees with no page of their own.
 * It renders nothing until the CMS opens it with `?_editor=1&_editorOrigin=<allowed origin>`,
 * then the tree the editor sends. The folder is `%5Feditor-preview` because Next keeps a folder
 * that starts with `_` out of routing.
 */
export const metadata: Metadata = { robots: { index: false, follow: false } }

export default function EditorPreviewPage() {
  return (
    <main id="main" className="home">
      <EditorSwitch componentTree={[]} pageSlug="/_editor-preview" config={editorConfig()}>
        {null}
      </EditorSwitch>
    </main>
  )
}
