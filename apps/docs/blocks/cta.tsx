import { defineBlock } from '@glokki-cms/sdk'
import { z } from 'zod'
import { blockMarkdown, ctaMarkdown } from './block-markdown'
import { CtaView } from './home-views'

export const ctaSchema = z.object({
  heading: z.string().min(1),
  text: z.string().optional(),
  command: z.string().optional(),
  // Two flat strings, not an object: glokki has no object field and would store it as text.
  actionLabel: z.string().min(1).optional(),
  actionHref: z.string().min(1).optional(),
})

export type CtaProps = z.infer<typeof ctaSchema>

export const ctaBlock = defineBlock({
  type: 'cta',
  label: 'Call to action',
  category: 'home',
  icon: 'megaphone',
  description: 'A closing band: a heading, a sentence, an install command and one button.',
  defaultProps: {
    heading: 'Draw your first chart',
    command: 'npm i tally-charts',
    actionLabel: 'Getting started',
    actionHref: '/docs/getting-started',
  },
  propsSchema: ctaSchema,
  markdown: blockMarkdown(ctaSchema, ctaMarkdown),
  component: CtaView,
})
