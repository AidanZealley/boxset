# boxset

A screen (first the kitchen TV) that Familiars arrange over MCP. The design,
state model and stages are in `.plans/boxset.md`, and work beyond that first
plan is in `.plans/features.md` (both local, not committed); read them
before changing how state, layout or tools work.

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
- A kind whose Familiar-facing params differ from what's kept (a YouTube
  URL vs its video id) declares `input` in its `panel.ts`; see
  `src/core/panel.ts`.
- Timers aren't panels: they're `display.timers` (at most 4), shown in the
  status bar, in a `timers` panel and in the timers overlay. A timer's
  `rung` records that its finish was announced; `expire` sets it, and
  opens the timers overlay unless a `timers` panel is in view.
- Saved layouts (`display.layouts`, slots 1–4) are copies of `panels`;
  which one is showing is derived (`currentSlot`, by arrangement). The
  overlay (`display.overlay`) is one value, so one overlay at a time. The
  switcher's highlight moving from the old slot to the new is the TV's
  transition, from its previous snapshot.
- Layout is derived, never stored: `arrange` in `src/core/arrange.ts`. The TV
  page and `get_display` both call it, so they can't disagree.
- `src/core`, `src/server` and each panel's `panel.ts` run on the server and
  stay React-free (lint enforces it). Views are `src/panels/<kind>/view.tsx`.
- The TV page has one size: `src/web/index.css` sets the root font size from
  the screen, so use stock shadcn components and Tailwind's rem sizes, not
  vh or vw. Panels are `PanelCard`s (`src/panels/card.tsx`) with no header:
  one quiet label, or a chip over a picture.
- Timers show soonest first (`soonestFirst`), a matter for the views; the
  display keeps them in the order they were set.
- A new panel kind is a `panel.ts` + `view.tsx`, listed in
  `src/panels/index.ts` and `src/panels/views.ts`. The MCP tools pick it up
  from the registry; no tool changes.
- The TV page's store (`src/web/lib/display.ts`) only mirrors snapshots from
  `/state`. Input from the TV, when it comes, sends commands to the server.
- Sources (`src/sources/`) are the only code that knows an outside service;
  `frigate.ts` is the only code that knows Frigate. Contracts are per data
  shape and live with their user (`VideoSource` in `src/server/video.ts`).
- A param whose values come from a source declares `options` in its
  `panel.ts` (the video kind: `{ camera: 'cameras' }`). `src/server/mcp.ts`
  reads the lists once per request and turns that param into an enum, in
  `show_panel` and `list_panels` alike; a kind with an empty list isn't
  offered. The display keeps no copy, and kept params only check the type.
  The Frigate source re-reads cameras every minute and calls
  `notify.toolsChanged()` when they change.
- The TV talks only to this server. Video goes through `/video/:camera/mse`
  (go2rtc's MSE WebSocket, piped) and `/video/:camera/mjpeg` (Frigate's MJPEG,
  piped); the view tries MSE and falls back to MJPEG. `/video` lists the
  cameras' names, for the panel's label.
- The clock is a `Clock` (`src/server/clock.ts`): `now()` plus jumps. Anything
  derived from the time as well as the display (the scheduler, `/state`)
  follows `store.clock.subscribe` as well as `store.subscribe`.
- Dev tools (`src/server/dev/`, `src/web/devtools/`; see `docs/dev-tools.md`)
  exist only with `BOXSET_DEV=1` and in Vite's dev build. They change the
  display only through `store.dispatch`, and time only through the dev clock.

## Running

- `.env` needs `BOXSET_NAME` (the display's spoken name), `BOXSET_TOKEN`
  (for MCP) and `BOXSET_SCREEN_KEY` (for the TV page), each token from
  `pnpm -s new-token`; `BOXSET_FRIGATE_URL` adds cameras. See `.env.example`.
- The TV page is `/?key=<BOXSET_SCREEN_KEY>`; the kiosk bookmarks it. The
  page sends the key as `?key=` on `/state` and `/video/*`, which refuse
  without it (EventSource and WebSocket can't send headers). The key can
  only watch the display; the MCP token can change it.
- Browsers mute YouTube's autoplay until someone taps or presses a key;
  the kiosk's Chrome takes `--autoplay-policy=no-user-gesture-required`.
- `pnpm dev` runs the server (port 4320) and Vite (port 5180, proxying
  `/state`, `/mcp` and `/video` with WebSockets) bound to all interfaces. Share the LAN and tailnet URLs, not localhost.
- MCP is at `/mcp` with `Authorization: Bearer <token>`. Try tools with
  `npx @modelcontextprotocol/inspector --cli http://<host>:4320/mcp --transport http --header "Authorization: Bearer <token>" --method tools/list`.
- State lives in `data/display.json`; delete it to start empty.
- Dev tools: `/dev?key=<key>` on the Vite server (for a phone or laptop), or
  the TV page with `&dev` or `` ` ``. Send commands, watch MCP calls, see the layout and
  move the clock forward. Vite serves `src/web`'s files by path, so a page
  route can't share a name with a folder there (`/dev` vs `devtools/`).
- The dev host is an old MacBook that reboots under load: run installs, builds,
  typechecks and tests one at a time.
- Never connect a dev boxset to a live Familiar's main assistants, or change
  live Familiar's config. Use a test Familiar.
- Frigate is live: only read from it (its config API and streams). Never
  change it or the machine it runs on. Each video panel on an open TV page
  is a live stream; close test pages when done.
- The repo is public. Keep the home network out of tracked files: addresses,
  hostnames, tailnet names and tokens belong in `.env` or the gitignored
  `.plans`.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm test` (tests cover `reduce` and
`arrange` only; keep it that way unless asked).
