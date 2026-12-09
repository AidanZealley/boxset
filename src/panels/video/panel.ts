import { z } from 'zod'
import { definePanel } from '../../core/panel.ts'

/**
 * A live camera. The server proxies its video, so the TV never talks to
 * the camera's service; `camera` is an id from the `cameras` list.
 */
export const video = definePanel({
  kind: 'video',
  description: 'A live camera.',
  shapes: ['full', 'wide', 'quarter'],
  params: z.object({ camera: z.string() }).strict(),
  options: { camera: 'cameras' },
})
