import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import type { VideoSource } from '../server/video.ts'

/** How often Frigate's cameras are re-read, so a change is noticed. */
const REFRESH_MS = 60_000
const TIMEOUT_MS = 3_000
/** Frigate's MJPEG feed comes from its detect stream, about 5 fps. */
const MJPEG = 'fps=5&h=720'

/** What's read of `/api/config`; Frigate sends much more. */
const FrigateConfig = z.object({
  cameras: z.record(
    z.string(),
    z.object({
      enabled: z.boolean(),
      friendly_name: z.string().nullish(),
      ui: z.object({ order: z.number() }).optional(),
      live: z.object({ streams: z.record(z.string(), z.string()) }),
    }),
  ),
})

type Camera = { id: string; label: string; stream: string }

/**
 * Frigate's cameras, as a `VideoSource`: the only code that knows Frigate.
 *
 * The camera list is one cached promise with one writer, the refresh loop:
 * read at start, then every minute after the last read finishes. Until the
 * first read settles, readers wait on it; after that a read replaces the
 * list only when it succeeds, so a Frigate restart keeps the last good one.
 * `onChange` is called when a read finds a different list.
 *
 * Live video goes through go2rtc's MSE WebSocket, which Frigate's own
 * server passes through, with its MJPEG feed for cameras go2rtc can't play.
 */
export function frigateSource(
  config: { url: string; labels: Record<string, string> },
  onChange: () => void,
): VideoSource {
  const load = async (): Promise<Camera[]> => {
    const response = await fetch(`${config.url}/api/config`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      throw new Error(`Frigate's config: HTTP ${response.status}`)
    }
    const { cameras } = FrigateConfig.parse(await response.json())
    return Object.entries(cameras)
      .filter(([, camera]) => camera.enabled)
      .sort(
        ([a, x], [b, y]) =>
          (x.ui?.order ?? 0) - (y.ui?.order ?? 0) || a.localeCompare(b),
      )
      .map(([id, camera]) => ({
        id,
        label: config.labels[id] ?? camera.friendly_name ?? id,
        // Frigate's first live stream for it is its go2rtc name.
        stream: Object.values(camera.live.streams)[0] ?? id,
      }))
  }

  const failed = (error: unknown) =>
    console.error('frigate:', error instanceof Error ? error.message : error)

  let cameras: Promise<Camera[]> = load().catch((error) => {
    failed(error)
    return []
  })

  const refresh = async () => {
    try {
      const previous = await cameras
      const next = await load()
      if (!isDeepStrictEqual(previous, next)) {
        cameras = Promise.resolve(next)
        onChange()
      }
    } catch (error) {
      failed(error)
    }
    setTimeout(refresh, REFRESH_MS).unref()
  }
  void cameras.then(() => setTimeout(refresh, REFRESH_MS).unref())

  const websocket = config.url.replace(/^http/, 'ws')

  return {
    async cameras() {
      return (await cameras).map(({ id, label }) => ({ id, label }))
    },
    async live(id) {
      const camera = (await cameras).find((camera) => camera.id === id)
      return camera
        ? {
            mse: `${websocket}/live/mse/api/ws?src=${encodeURIComponent(camera.stream)}`,
            mjpeg: `${config.url}/api/${encodeURIComponent(camera.id)}?${MJPEG}`,
          }
        : null
    },
  }
}
