import { z } from 'zod'
import { definePanel } from '../../core/panel.ts'

export const text = definePanel({
  kind: 'text',
  description: 'A note or message, sized to fit.',
  shapes: ['full', 'tall', 'wide', 'quarter'],
  params: z
    .object({
      title: z.string().optional(),
      body: z.string().describe('Plain text; line breaks are kept.'),
    })
    .strict(),
})
