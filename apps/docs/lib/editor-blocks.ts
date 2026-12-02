import type { SerializedBlockCategory, SerializedBlockDefinition } from '@glokki-cms/sdk'
import { blockRegistry } from '../blocks/registry'
import { editorOrigins } from './editor-origin'

/**
 * What the editor canvas needs from the server, as plain data: the origins that may drive it, the
 * tenant, and the definitions of the blocks (label, category, default props, fields). The
 * definitions come from the server registry, whose modules (Shiki, `next/headers`) cannot be
 * imported in the browser; the canvas joins them with its own components and sends them to glokki
 * in the handshake, which is how the CMS learns the block types and their schemas.
 */
export interface EditorConfig {
  allowedOrigins: string[]
  tenant?: string | undefined
  definitions: SerializedBlockDefinition[]
  categories?: SerializedBlockCategory[] | undefined
}

type Env = Record<string, string | undefined>

export function editorConfig(env: Env = process.env): EditorConfig {
  const categories = blockRegistry.getCategories()
  return {
    allowedOrigins: editorOrigins(env),
    tenant: env.CMS_TENANT || env.NEXT_PUBLIC_CMS_TENANT || undefined,
    definitions: [...blockRegistry.getSerializedDefinitions()],
    categories: categories ? [...categories] : undefined,
  }
}
