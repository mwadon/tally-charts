'use client'

import { CMSPageEditor, VisualEditorProvider } from '@glokki-cms/react'
import { useMemo } from 'react'
import {
  createEditorBlockRegistry,
  editorLayoutRegistry,
  editorRegistry,
} from '../../blocks/editor-registry'
import type { ComponentNode } from '../../lib/content'
import type { EditorConfig } from '../../lib/editor-blocks'

interface EditorCanvasProps {
  componentTree: ComponentNode[]
  /** Path of the page as glokki opened it, sent back in the handshake. */
  pageSlug: string
  config: EditorConfig
}

/**
 * The page inside the glokki visual editor. Without the `_editorOrigin` parameter the provider
 * stays out of editor mode and renders `componentTree` as given (no handshake), which is how the
 * page looks when `?_editor=1` is opened outside the glokki iframe. With `_editorOrigin` the
 * provider trusts messages from that origin, so only `EditorSwitch` may mount this component: it
 * checks the origin against the allowed ones first.
 *
 * The block registry is built here from the definitions the server sent (`config.definitions`)
 * and the editor components: the server registry itself pulls Shiki into the browser. The
 * handshake carries those definitions, so glokki knows the block types, their fields and defaults.
 */
export default function EditorCanvas({ componentTree, pageSlug, config }: EditorCanvasProps) {
  const { definitions, categories, tenant } = config
  const blockRegistry = useMemo(
    () => createEditorBlockRegistry(definitions, categories),
    [definitions, categories],
  )
  return (
    <VisualEditorProvider
      registry={editorRegistry}
      blockRegistry={blockRegistry}
      layoutRegistry={editorLayoutRegistry}
      fallbackTree={componentTree}
      pageSlug={pageSlug}
      tenantSlug={tenant}
    >
      <CMSPageEditor />
    </VisualEditorProvider>
  )
}
