# boxset

A screen (first the kitchen TV) that Familiars arrange over MCP. The design,
state model and stages are in `.plans/boxset.md` (local, not committed); read
it before changing how state, layout or tools work.

## Rules the code relies on

- The server's store (`src/server/store.ts`) is the display's only writer.
  Every change is a `Command` through `reduce` in `src/core/reduce.ts`, which
  holds the invariants. Don't add another path that changes the display; add a
  command.
- Time is stored only as absolute timestamps (`Focus.until`, a timer's
  `endsAt`); nothing ticks on the server. Server code reads the clock from
  `store.now` (injected in `createDisplayStore`), never `Date.now()`, and
  `reduce` gets it as `now`. `src/server/scheduler.ts` sends `expire` at
  `nextDeadline`; a new kind of deadline goes in `nextDeadline` and `expire`.
- A kind whose Familiar-facing params differ from what's kept (a timer's
  `seconds` vs `endsAt`) declares `input` in its `panel.ts`; see
  `src/core/panel.ts`.
- Layout is derived, never stored: `arrange` in `src/core/arrange.ts`. The TV
  page and `get_display` both call it, so they can't disagree.
- `src/core`, `src/server` and each panel's `panel.ts` run on the server and
  stay React-free (lint enforces it). Views are `src/panels/<kind>/view.tsx`.
- A new panel kind is a `panel.ts` + `view.tsx`, listed in
  `src/panels/index.ts` and `src/panels/views.ts`. The MCP tools pick it up
  from the registry; no tool changes.
- The TV page's store (`src/web/lib/display.ts`) only mirrors snapshots from
  `/state`. Input from the TV, when it comes, sends commands to the server.

## Running

- `.env` needs `BOXSET_NAME` (the display's spoken name), `BOXSET_TOKEN`
  (for MCP) and `BOXSET_SCREEN_KEY` (for the TV page), each token from
  `pnpm -s new-token`. See `.env.example`.
- The TV page is `/?key=<BOXSET_SCREEN_KEY>`; the kiosk bookmarks it. The
  page sends the key as `?key=` on `/state`, which refuses without it
  (EventSource can't send headers). The key can only watch the display;
  the MCP token can change it.
- `pnpm dev` runs the server (port 4320) and Vite (port 5180) bound to all
  interfaces. Share the LAN and tailnet URLs, not localhost.
- MCP is at `/mcp` with `Authorization: Bearer <token>`. Try tools with
  `npx @modelcontextprotocol/inspector --cli http://<host>:4320/mcp --transport http --header "Authorization: Bearer <token>" --method tools/list`.
- State lives in `data/display.json`; delete it to start empty.
- The dev host is an old MacBook that reboots under load: run installs, builds,
  typechecks and tests one at a time.
- Never connect a dev boxset to a live Familiar's main assistants, or change
  live Familiar's config. Use a test Familiar.
- The repo is public. Keep the home network out of tracked files: addresses,
  hostnames, tailnet names and tokens belong in `.env` or the gitignored
  `.plans`.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (tests cover `reduce` and
`arrange` only; keep it that way unless asked).
