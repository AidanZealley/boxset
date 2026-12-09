import { z } from 'zod'
import { definePanel } from '../../core/panel.ts'

export const steps = definePanel({
  kind: 'steps',
  description:
    'Numbered steps, such as a recipe method, with the current one highlighted. Show it again with the same id to move on.',
  shapes: ['full', 'tall'],
  params: z
    .object({
      title: z.string().optional(),
      steps: z.array(z.string()).min(1),
      current: z
        .number()
        .int()
        .min(1)
        .max(99)
        .optional()
        .describe('The step being done, from 1.'),
    })
    .strict(),
})
