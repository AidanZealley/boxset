import { z } from 'zod'
import { definePanel } from '../../core/panel.ts'

/**
 * Where the running timers go in a layout. It has no params: the timers
 * are the display's own (`display.timers`, set with `set-timer`), so a
 * saved layout keeps the place, not the timers.
 */
export const timers = definePanel({
  kind: 'timers',
  description:
    'Where the running timers show, in a grid; set them with set_timer. No params; one is enough.',
  shapes: ['full', 'tall', 'wide', 'quarter'],
  params: z.object({}).strict(),
})
