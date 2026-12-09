import { z } from 'zod'
import { Seconds } from '../../core/display.ts'
import { definePanel } from '../../core/panel.ts'

/**
 * Kept as its end time, so nothing ticks on the server: what's left and
 * whether it's done come from `endsAt` and the clock. The Familiar sends
 * and sees seconds (what's left), never `endsAt`.
 */
export const timer = definePanel({
  kind: 'timer',
  description:
    'A countdown. It flashes when done and stays until removed. Show it again with the same id to change the time; in get_display, seconds is the time left.',
  shapes: ['full', 'tall', 'wide', 'quarter'],
  params: z
    .object({
      title: z.string().optional(),
      /** Its whole length, for the progress bar. */
      seconds: Seconds,
      endsAt: z.number(),
    })
    .strict(),
  input: {
    schema: z
      .object({ title: z.string().optional(), seconds: Seconds })
      .strict(),
    toParams: (input, now) => ({
      ...input,
      endsAt: now + input.seconds * 1000,
    }),
    fromParams: ({ endsAt, ...params }, now) => ({
      ...params,
      seconds: Math.max(0, Math.ceil((endsAt - now) / 1000)),
    }),
  },
})
