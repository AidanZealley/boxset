# Dev tools

Tools for working on boxset without a Familiar or a stopwatch: send any
command, watch MCP tool calls, see why the layout is what it is, and move
the server's clock forward.

They exist only when the server runs with `BOXSET_DEV=1` (`pnpm dev` sets
it) and only in Vite's dev build of the page. `pnpm start` and `pnpm build`
have none of it: the server never loads `src/server/dev/`, and the page's
import of `src/web/devtools/` is behind `import.meta.env.DEV`.

## Using them

Run `pnpm dev`. To run a second copy beside another checkout's, pick other
ports: `PORT=4321` in `.env`, then `pnpm dev:server` and
`PORT=4321 pnpm dev:web --port 5181`.

Both take the screen key, as the TV page does:

- `/dev?key=<BOXSET_SCREEN_KEY>` on the Vite dev server: the tools on their
  own page, for a laptop or phone driving the TV.
- The TV page with `&dev`, or press `` ` `` on it: the same tools in a side
  panel, and each slot labelled with its area and panel id. `` ` `` again
  hides them.

Tabs:

- **Command**: `show` (kind, params, id, hint), `remove`, `focus` (with
  seconds), `set-timer`, `cancel-timer`, `save`, `load` (with fill as
  JSON), `overlay` and `expire`. A kind's form is built from its input schema
  (`z.toJSONSchema(inputSchema(kind))`), so a new kind appears with no
  dev-tool code; params can also be edited as JSON. Sent to
  `POST /_dev/command`, which calls `store.dispatch`; a `CommandError`
  comes back as its message.
- **Calls**: the last 100 MCP tool calls: time, tool, arguments, and the
  result or error.
- **Layout**: a map of the slots (area, panel id, kind, hint), the hidden
  list, focus and its `until`, timers, the overlay, saved layouts (and
  which is showing), and `version`.
- **Clock**: how far the server's clock is ahead; buttons to jump it
  forward, and to reset. Also one-click scenes.

## State model

Class of problem: observing and poking a single-writer store from outside,
plus a controllable clock. Patterns: commands through the existing store
(no second writer); snapshot-on-change streams, as `/state` does; a bounded
ring buffer for the log; an observable clock, so the scheduler's existing
reconcile loop and the TV streams treat a clock jump like a display change.

| State                                | One writer                                                                                | Readers                                                             | Lives               |
| ------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------- |
| `Display`                            | the store's `dispatch` (unchanged; the dev command endpoint is one more caller, like MCP) | as before                                                           | server              |
| clock offset (ms ahead of real time) | the dev clock, via `POST /_dev/clock`                                                     | `clock.now()`, so everything that reads `store.now`; the dev stream | server, memory only |
| tool-call log (last 100)             | the call log, fed by the MCP tool wrapper                                                 | the dev stream                                                      | server, memory only |
| dev mirror (log, offset)             | the page's `/_dev/events` handler                                                         | dev UI                                                              | browser             |
| overlay open                         | the page (key or `?dev`)                                                                  | overlay                                                             | browser             |

The clock:

```ts
type Clock = { now(): number; subscribe(onJump: () => void): () => void }
```

- `createDisplayStore(initial, clock = systemClock)`; `store.now` stays
  the one time source and `store.clock.subscribe` reports jumps.
  `systemClock` is `Date.now` and never notifies, so production behaves
  exactly as before.
- In dev, `main.ts` gives the store the dev clock: `now = Date.now() +
offset`. `advance(ms)` and `reset()` change the offset and notify.
- Readers that derive from time as well as the display subscribe to both:
  the scheduler reconciles on a jump (re-arms for `nextDeadline`; a deadline
  now past fires at once, and `expire` clears it through `dispatch`), and
  each `/state` stream re-sends its snapshot, so the TV's offset follows.
  Persistence doesn't: the display didn't change.

How the scheduler learns of a jump: by subscribing to the clock, the same
way it learns of a change by subscribing to the store. No `reconcile()` is
exposed and nothing calls the scheduler; the dev endpoint only changes the
clock.

The log: `mcpHandler` takes an optional `instrument(server)` that runs
before the tools are registered; in dev it wraps each tool's handler to
record `{ at, tool, arguments, result | error }`. The log reads `at` from
`store.now`, so entries line up with the display's times.

Invariants:

1. The store is still the display's only writer; the dev endpoint sends
   `Command`s, and the TV's mirror is never changed locally.
2. After every clock jump, the scheduler is armed for
   `nextDeadline(display)` against the new `now`, and every TV has a
   snapshot with the new `now`.
3. The offset only changes through `advance` (forward) or `reset` (to 0).
   Reset moves time back: a timer that was done runs again, an expired
   focus stays cleared, and a focus set while ahead lasts that much longer. Fine for testing; the offset isn't saved, so a
   restart resets it too.
4. The log holds at most 100 entries; oldest drop first.

Concurrent actors: MCP requests, dev requests, the scheduler's timeout, TV
and dev streams. All on Node's one thread; only `dispatch` writes the
display, only the dev clock writes the offset, only the log writes the log.

Design review (2026-12-09): ready, no required changes. Optional, both
taken: keep `instrument` (a 3-line change to `mcp.ts` rather than wrapping
each tool, while stage 3 edits the same file), and note what a reset does to
focus.

Security: the `/_dev` endpoints take the screen key (`?key=`), like
`/state`, not the MCP token. So in dev, whoever has the screen key can also
change the display and see MCP arguments, which is why they exist only with
`BOXSET_DEV=1`.
