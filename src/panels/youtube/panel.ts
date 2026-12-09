import { z } from 'zod'
import { definePanel } from '../../core/panel.ts'

const ID = /^[A-Za-z0-9_-]{11}$/
const HOSTS = /^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/

/** `90`, `90s`, `1m30s` or `1h2m3s` → seconds. */
const seconds = (text: string | null) => {
  const match = text?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  if (!text || !match) {
    return undefined
  }
  const [, h = 0, m = 0, s = 0] = match
  return +h * 3600 + +m * 60 + +s
}

/** A video id, or a YouTube URL → its id and the URL's start time. */
export const parseVideo = (
  text: string,
): { id: string; start?: number } | null => {
  if (ID.test(text)) {
    return { id: text }
  }
  let url: URL
  try {
    url = new URL(text.includes('://') ? text : `https://${text}`)
  } catch {
    return null
  }
  const path = url.pathname.split('/').filter(Boolean)
  const id =
    url.hostname === 'youtu.be'
      ? path[0]
      : HOSTS.test(url.hostname)
        ? path[0] === 'watch'
          ? url.searchParams.get('v')
          : ['embed', 'shorts', 'live', 'v'].includes(path[0]!)
            ? path[1]
            : undefined
        : undefined
  if (!id || !ID.test(id)) {
    return null
  }
  const start = seconds(
    url.searchParams.get('t') ?? url.searchParams.get('start'),
  )
  return start === undefined ? { id } : { id, start }
}

const Start = z.number().int().min(0).max(86_400)

/**
 * A YouTube video in the embedded player; no sign-in. The server keeps what
 * was asked for (video, start, paused); where it's up to lives in the TV's
 * player. A new video or start makes a new player; `paused` is applied to
 * the one playing.
 */
export const youtube = definePanel({
  kind: 'youtube',
  description:
    'A YouTube video, by URL or id. To pause or resume, show it again with paused.',
  shapes: ['full', 'wide', 'quarter'],
  params: z
    .object({
      video: z.string().regex(ID),
      start: Start.optional(),
      paused: z.boolean().optional(),
    })
    .strict(),
  input: {
    schema: z
      .object({
        video: z
          .string()
          .refine(
            (text) => parseVideo(text) !== null,
            'Not a YouTube URL or video id.',
          ),
        start: Start.optional(),
        paused: z.boolean().optional(),
      })
      .strict(),
    toParams: ({ video, start, paused }) => {
      const parsed = parseVideo(video)!
      const at = start ?? parsed.start
      return {
        video: parsed.id,
        ...(at !== undefined && { start: at }),
        ...(paused !== undefined && { paused }),
      }
    },
    fromParams: (params) => params,
  },
})
