import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash, timingSafeEqual } from 'node:crypto'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { bearerAuth } from 'hono/bearer-auth'
import { createMiddleware } from 'hono/factory'
import { streamSSE } from 'hono/streaming'
import { WebSocketServer } from 'ws'
import type { Snapshot } from '../core/display.ts'
import { loadConfig } from './config.ts'
import { mcpHandler } from './mcp.ts'
import { loadDisplay, saveDisplay } from './persist.ts'
import { startScheduler } from './scheduler.ts'
import { frigateSource } from '../sources/frigate.ts'
import { createDisplayStore } from './store.ts'
import { videoRoutes } from './video.ts'

const config = loadConfig()
// Only loaded in dev, so production runs none of it.
const dev = config.dev ? (await import('./dev/index.ts')).devTools() : null
const store = createDisplayStore(loadDisplay(config.stateFile), dev?.clock)
store.subscribe((display) => saveDisplay(config.stateFile, display))
// Clears focus and overlays that ran out while the server was down, and
// rings timers that finished meanwhile, then keeps time.
store.dispatch({ type: 'expire' })
startScheduler(store)

// Cameras, when Frigate is set; a change to them changes the tools.
const frigate = config.frigate
  ? frigateSource(config.frigate, () => mcp.notify.toolsChanged())
  : null
const mcp = mcpHandler(
  store,
  config,
  { cameras: async () => (frigate ? frigate.cameras() : []) },
  dev?.instrument,
)
const web = resolve(import.meta.dirname, '../../dist')

const app = new Hono()

app.use('/mcp', bearerAuth({ token: config.token }))
app.all('/mcp', (c) => mcp.fetch(c.req.raw))

// What the TV reads needs the screen key, sent as `?key=` because
// EventSource and WebSocket can't set headers. Static files stay open.
const digest = (value: string) => createHash('sha256').update(value).digest()
const screenKey = digest(config.screenKey)
const screen = createMiddleware(async (c, next) => {
  if (!timingSafeEqual(digest(c.req.query('key') ?? ''), screenKey)) {
    return c.text('Open this screen with its key.', 401)
  }
  await next()
})
app.use('/state', screen)
app.use('/video/*', screen)

// The TV's view of the display: a full snapshot now and after every change,
// with the server's time so the TV's countdowns agree with it.
app.get('/state', (c) =>
  streamSSE(c, async (stream) => {
    const send = () => {
      const snapshot: Snapshot = { display: store.getState(), now: store.now() }
      return stream.writeSSE({
        event: 'snapshot',
        data: JSON.stringify(snapshot),
      })
    }
    // A clock jump (dev only) changes what the TV shows, like a change.
    const stop = [
      store.subscribe(() => void send()),
      store.clock.subscribe(() => void send()),
    ]
    // Comments keep idle connections from being closed along the way.
    const keepAlive = setInterval(() => void stream.write(': ping\n\n'), 25_000)
    stream.onAbort(() => {
      stop.forEach((unsubscribe) => unsubscribe())
      clearInterval(keepAlive)
    })
    await send()
    await new Promise<void>((done) => stream.onAbort(done))
  }),
)

if (frigate) {
  app.route('/video', videoRoutes(frigate))
}

if (dev) {
  // They change the display and show MCP calls: no more open than /state.
  app.use('/_dev/*', screen)
  app.route('/_dev', dev.routes(store))
}

// The built TV page; in dev, Vite serves it and proxies the rest here.
if (existsSync(web)) {
  app.use(serveStatic({ root: web }))
  app.get('*', serveStatic({ root: web, path: 'index.html' }))
}

serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: '0.0.0.0',
    websocket: { server: new WebSocketServer({ noServer: true }) },
  },
  () => console.log(`boxset: "${config.name}" on port ${config.port}`),
)
