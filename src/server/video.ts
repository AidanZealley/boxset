import { upgradeWebSocket } from '@hono/node-server'
import { Hono } from 'hono'
import type { WebSocket as Socket } from 'ws'
import type { Option } from '../core/panel.ts'

/**
 * Where cameras come from: the contract the video panel needs, which a
 * source (Frigate) implements. URLs are for the server only; the TV reads
 * them through the routes below.
 */
export type VideoSource = {
  /** The cameras there are now. */
  cameras(): Promise<Option[]>
  /**
   * A camera's live video: a WebSocket speaking go2rtc's MSE protocol, and
   * an MJPEG stream. Null if there's no such camera.
   */
  live(camera: string): Promise<{ mse: string; mjpeg: string } | null>
}

/** The most a slow TV may fall behind before its socket is closed. */
const MAX_BUFFERED = 8 * 1024 * 1024

/**
 * The TV's video endpoints, under `/video/:camera`. Each pipes one
 * upstream stream to one TV, and ends it when either side goes away.
 */
export function videoRoutes(source: VideoSource) {
  const routes = new Hono<{
    Variables: { live: { mse: string; mjpeg: string } }
  }>()

  // What people call each camera, for the panel's label.
  routes.get('/', async (c) => c.json(await source.cameras()))

  routes.use('/:camera/*', async (c, next) => {
    const live = await source.live(c.req.param('camera'))
    if (!live) {
      return c.text('No such camera.', 404)
    }
    c.set('live', live)
    await next()
  })

  // Frames pass through unchanged both ways: the TV sends the codecs it
  // can play, gets a mime type back, then fMP4 segments. The upstream
  // socket is opened with the TV's and closed with it.
  routes.get(
    '/:camera/mse',
    upgradeWebSocket((c) => {
      const { mse } = c.get('live')
      let upstream: WebSocket
      return {
        onOpen(_event, tv) {
          const raw = tv.raw as unknown as Socket
          upstream = new WebSocket(mse)
          upstream.binaryType = 'arraybuffer'
          upstream.addEventListener('message', ({ data }) => {
            if (raw.bufferedAmount > MAX_BUFFERED) {
              tv.close(1013, 'Too far behind')
            } else {
              tv.send(data)
            }
          })
          upstream.addEventListener('close', () => tv.close())
          upstream.addEventListener('error', () => tv.close(1011))
        },
        onMessage({ data }) {
          // Waiting on `open` keeps the TV's messages in order.
          const send = () => upstream.send(data as string | ArrayBuffer)
          if (upstream.readyState === WebSocket.OPEN) {
            send()
          } else {
            upstream.addEventListener('open', send, { once: true })
          }
        },
        onClose() {
          upstream.close()
        },
      }
    }),
  )

  routes.get('/:camera/mjpeg', async (c) => {
    const upstream = await fetch(c.get('live').mjpeg, {
      signal: c.req.raw.signal,
    })
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'content-type': upstream.headers.get('content-type') ?? '',
        'cache-control': 'no-store',
      },
    })
  })

  return routes
}
