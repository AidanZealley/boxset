import { Hono } from 'hono'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { Hint, overlays } from '../../core/display.ts'
import { type Command, CommandError } from '../../core/reduce.ts'
import type { DisplayStore } from '../store.ts'
import { createCallLog, recordCalls } from './calls.ts'
import { createDevClock } from './clock.ts'
import type { ClockChange, DevSnapshot } from './protocol.ts'

/** A command's shape; `reduce` checks the rest. */
const CommandBody: z.ZodType<Command> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('show'),
    id: z.string().optional(),
    kind: z.string(),
    params: z.unknown(),
    hint: Hint.optional(),
  }),
  z.object({ type: z.literal('remove'), panel: z.string() }),
  z.object({
    type: z.literal('focus'),
    panel: z.string().nullable(),
    seconds: z.number().optional(),
  }),
  z.object({
    type: z.literal('set-timer'),
    id: z.string().optional(),
    title: z.string().optional(),
    seconds: z.number(),
  }),
  z.object({ type: z.literal('cancel-timer'), timer: z.string() }),
  z.object({
    type: z.literal('save'),
    slot: z.number(),
    name: z.string().optional(),
  }),
  z.object({
    type: z.literal('load'),
    slot: z.union([z.number(), z.string()]),
    fill: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal('overlay'),
    show: z.enum(overlays).nullable(),
    seconds: z.number().optional(),
  }),
  z.object({ type: z.literal('expire') }),
])

const ClockBody: z.ZodType<ClockChange> = z.union([
  z.object({ advance: z.number().int().positive() }),
  z.object({ reset: z.literal(true) }),
])

/**
 * The dev tools' server half, made only when `BOXSET_DEV=1`: a clock the
 * tools can move forward, a log of MCP tool calls, and the `/_dev` routes.
 * Commands go through `store.dispatch` like the Familiar's, so the store
 * stays the display's only writer.
 */
export function devTools() {
  const clock = createDevClock()
  const log = createCallLog(clock.now)

  const routes = (store: DisplayStore) => {
    const app = new Hono()

    app.post('/command', async (c) => {
      const body = CommandBody.safeParse(await c.req.json().catch(() => null))
      if (!body.success) {
        return c.json({ error: z.prettifyError(body.error) }, 400)
      }
      try {
        return c.json({ display: store.dispatch(body.data) })
      } catch (error) {
        if (error instanceof CommandError) {
          return c.json({ error: error.message }, 400)
        }
        throw error
      }
    })

    app.post('/clock', async (c) => {
      const body = ClockBody.safeParse(await c.req.json().catch(() => null))
      if (!body.success) {
        return c.json({ error: z.prettifyError(body.error) }, 400)
      }
      if ('reset' in body.data) {
        clock.reset()
      } else {
        clock.advance(body.data.advance)
      }
      return c.json({ offset: clock.offset() })
    })

    app.get('/events', (c) =>
      streamSSE(c, async (stream) => {
        const send = () => {
          const snapshot: DevSnapshot = {
            offset: clock.offset(),
            calls: log.calls(),
          }
          return stream.writeSSE({
            event: 'dev',
            data: JSON.stringify(snapshot),
          })
        }
        const stop = [
          log.subscribe(() => void send()),
          clock.subscribe(() => void send()),
        ]
        const keepAlive = setInterval(
          () => void stream.write(': ping\n\n'),
          25_000,
        )
        stream.onAbort(() => {
          stop.forEach((unsubscribe) => unsubscribe())
          clearInterval(keepAlive)
        })
        await send()
        await new Promise<void>((done) => stream.onAbort(done))
      }),
    )

    return app
  }

  return { clock, instrument: recordCalls(log), routes }
}
