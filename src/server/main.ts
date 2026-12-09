import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { bearerAuth } from 'hono/bearer-auth'
import { streamSSE } from 'hono/streaming'
import type { Snapshot } from '../core/display.ts'
import { loadConfig } from './config.ts'
import { mcpHandler } from './mcp.ts'
import { loadDisplay, saveDisplay } from './persist.ts'
import { startScheduler } from './scheduler.ts'
import { createDisplayStore } from './store.ts'

const config = loadConfig()
const store = createDisplayStore(loadDisplay(config.stateFile))
store.subscribe((display) => saveDisplay(config.stateFile, display))
// Clears focus that ran out while the server was down, then keeps time.
store.dispatch({ type: 'expire' })
startScheduler(store)

const mcp = mcpHandler(store, config)
const web = resolve(import.meta.dirname, '../../dist')

const app = new Hono()

app.use('/mcp', bearerAuth({ token: config.token }))
app.all('/mcp', (c) => mcp.fetch(c.req.raw))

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
    const unsubscribe = store.subscribe(() => void send())
    // Comments keep idle connections from being closed along the way.
    const keepAlive = setInterval(() => void stream.write(': ping\n\n'), 25_000)
    stream.onAbort(() => {
      unsubscribe()
      clearInterval(keepAlive)
    })
    await send()
    await new Promise<void>((done) => stream.onAbort(done))
  }),
)

// The built TV page; in dev, Vite serves it and proxies the rest here.
if (existsSync(web)) {
  app.use(serveStatic({ root: web }))
  app.get('*', serveStatic({ root: web, path: 'index.html' }))
}

serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, () =>
  console.log(`boxset: "${config.name}" on port ${config.port}`),
)
