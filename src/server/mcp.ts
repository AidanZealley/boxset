import {
  type CallToolResult,
  createMcpHandler,
  McpServer,
} from '@modelcontextprotocol/server'
import { z } from 'zod'
import { currentSlot, layout } from '../core/arrange.ts'
import {
  type Display,
  Hint,
  overlays,
  Seconds,
  SLOTS,
} from '../core/display.ts'
import {
  fromParams,
  inputSchema,
  type Option,
  type OptionList,
  type PanelDefinition,
} from '../core/panel.ts'
import { type Command, CommandError } from '../core/reduce.ts'
import { panelKinds, panels } from '../panels/index.ts'
import type { Config } from './config.ts'
import type { DisplayStore } from './store.ts'

const reply = (value: unknown): CallToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(value) }],
})

/**
 * Where each panel is, for the Familiar to talk about ("the note top left"),
 * the timers, the saved layouts and the open overlay. Params and timers are
 * in the terms the Familiar sends them, as of `now`.
 */
const describe = (display: Display, withParams: boolean, now: number) => {
  const { slots, hidden } = layout(display)
  const byId = new Map(display.panels.map((panel) => [panel.id, panel]))
  const entry = (id: string, area?: string) => {
    const { kind, params } = byId.get(id)!
    return {
      id,
      kind,
      ...(area && { area }),
      ...(withParams && {
        params: fromParams(panelKinds.get(kind)!, params, now),
      }),
    }
  }
  const current = currentSlot(display)
  return {
    focus: display.focus?.panel ?? null,
    showing: slots.map((slot) => entry(slot.panel, slot.area)),
    hidden: hidden.map((id) => entry(id)),
    timers: display.timers.map(({ id, title, endsAt }) => {
      const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000))
      return { id, ...(title && { title }), seconds, done: seconds === 0 }
    }),
    layouts: display.layouts.flatMap((saved, index) =>
      saved
        ? [
            {
              slot: index + 1,
              ...(saved.name && { name: saved.name }),
              panels: saved.panels.map(({ id, kind }) => ({ id, kind })),
              ...(current === index + 1 && { showing: true }),
            },
          ]
        : [],
    ),
    overlay: display.overlay?.show ?? null,
  }
}

/** Reads each list of options; the server wires them to sources. */
export type OptionLists = Record<OptionList, () => Promise<Option[]>>

/**
 * The kinds on offer now, each with the schema the Familiar fills in: a
 * param backed by a list becomes an enum of what's in it. A kind whose list
 * is empty isn't on offer. Built once per request, so every tool in it
 * agrees.
 */
async function offer(lists: OptionLists) {
  const read = Object.fromEntries(
    await Promise.all(
      Object.entries(lists).map(async ([name, list]) => [name, await list()]),
    ),
  ) as Record<OptionList, Option[]>
  return panels.flatMap((panel: PanelDefinition) => {
    const options = Object.entries(panel.options ?? {}).map(
      ([param, list]) => [param, read[list]] as const,
    )
    if (options.some(([, list]) => list.length === 0)) {
      return []
    }
    const schema = inputSchema(panel)
    return [
      {
        panel,
        options: Object.fromEntries(options),
        schema:
          options.length === 0
            ? schema
            : (schema as z.ZodObject).extend(
                Object.fromEntries(
                  options.map(([param, list]) => [param, choice(list)]),
                ),
              ),
      },
    ]
  })
}

/** An enum of ids, naming only the ones whose label says more. */
const choice = (list: Option[]) => {
  const schema = z.enum(
    list.map((option) => option.id) as [string, ...string[]],
  )
  const named = list.filter((option) => option.label !== option.id)
  return named.length === 0
    ? schema
    : schema.describe(
        named.map((option) => `${option.id}: ${option.label}`).join('; '),
      )
}

/**
 * The display's MCP server, built afresh for every request: it's stateless,
 * so server restarts are invisible to clients. Tools only read the store or
 * send it commands. Kinds and their params come from the panel registry,
 * so adding a panel changes no tool; options come from `lists`, read once
 * per request.
 */
async function displayServer(
  store: DisplayStore,
  name: string,
  lists: OptionLists,
  instrument?: (server: McpServer) => void,
) {
  const offered = await offer(lists)
  const kinds = offered.map(({ panel }) => panel.kind) as [string, ...string[]]
  const server = new McpServer({ name: 'boxset', version: '0.1.0' })
  // The dev tools' call log, before the tools are registered.
  instrument?.(server)

  const change = (command: Command): CallToolResult => {
    try {
      return reply(describe(store.dispatch(command), false, store.now()))
    } catch (error) {
      if (error instanceof CommandError) {
        return {
          content: [{ type: 'text', text: error.message }],
          isError: true,
        }
      }
      throw error
    }
  }

  server.registerTool(
    'get_display',
    {
      description: `What's on the ${name}: each panel, its area on screen and its params; hidden panels are out of view but can come back.`,
      inputSchema: z.object({}),
    },
    () => reply(describe(store.getState(), true, store.now())),
  )

  server.registerTool(
    'list_panels',
    {
      description: `The kinds of panel the ${name} can show, with their params.`,
      inputSchema: z.object({ kind: z.enum(kinds).optional() }),
    },
    ({ kind }) =>
      reply(
        offered
          .filter(({ panel }) => !kind || panel.kind === kind)
          .map(({ panel, schema, options }) => ({
            kind: panel.kind,
            description: panel.description,
            params: z.toJSONSchema(schema),
            ...(Object.keys(options).length > 0 && { options }),
          })),
      ),
  )

  server.registerTool(
    'show_panel',
    {
      description: [
        `Shows a panel on the ${name}, or replaces the one with \`id\`. The display lays panels out itself; \`hint\` says where you'd like it. Kinds:`,
        ...offered.map(({ panel }) => `- ${panel.kind}: ${panel.description}`),
      ].join('\n'),
      inputSchema: z.object({
        id: z
          .string()
          .optional()
          .describe('To replace a panel, or to name a new one.'),
        kind: z.enum(kinds),
        params: z.union(
          offered.map(({ panel, schema }) =>
            schema.describe(`For ${panel.kind}`),
          ),
        ),
        hint: Hint.optional(),
      }),
    },
    ({ id, kind, params, hint }) =>
      change({
        type: 'show',
        kind,
        params,
        ...(id !== undefined && { id }),
        ...(hint !== undefined && { hint }),
      }),
  )

  server.registerTool(
    'remove_panel',
    {
      description: `Takes a panel off the ${name}.`,
      inputSchema: z.object({ panel: z.string().describe('Its id.') }),
    },
    ({ panel }) => change({ type: 'remove', panel }),
  )

  server.registerTool(
    'focus',
    {
      description: `Shows one panel full screen on the ${name}, until cleared, another panel is shown, or \`seconds\` pass.`,
      inputSchema: z.object({
        panel: z.string().optional().describe('Its id; leave out to clear.'),
        seconds: Seconds.optional(),
      }),
    },
    ({ panel, seconds }) =>
      change({
        type: 'focus',
        panel: panel ?? null,
        ...(seconds !== undefined && { seconds }),
      }),
  )

  server.registerTool(
    'set_timer',
    {
      description: `Starts a countdown in the ${name}'s status bar (at most 4), or restarts the one with \`id\`. A finished one opens over the screen unless a timers panel is showing, until cancelled or the overlay is dismissed.`,
      inputSchema: z.object({
        id: z
          .string()
          .optional()
          .describe('To restart a timer, or to name a new one.'),
        title: z.string().optional(),
        seconds: Seconds,
      }),
    },
    ({ id, title, seconds }) =>
      change({
        type: 'set-timer',
        seconds,
        ...(id !== undefined && { id }),
        ...(title !== undefined && { title }),
      }),
  )

  server.registerTool(
    'cancel_timer',
    {
      description: `Stops a timer on the ${name}, done or not.`,
      inputSchema: z.object({ timer: z.string().describe('Its id.') }),
    },
    ({ timer }) => change({ type: 'cancel-timer', timer }),
  )

  server.registerTool(
    'save_layout',
    {
      description: `Saves the ${name}'s panels to a slot (1-${SLOTS}), replacing what's there. Timers aren't saved; a timers panel keeps their place.`,
      inputSchema: z.object({
        slot: z.number().int().min(1).max(SLOTS),
        name: z.string().optional().describe('To load it by name later.'),
      }),
    },
    ({ slot, name }) =>
      change({ type: 'save', slot, ...(name !== undefined && { name }) }),
  )

  server.registerTool(
    'load_layout',
    {
      description: `Shows a saved layout on the ${name}, in place of its panels. \`fill\` gives some of its panels new params, by id (see get_display's layouts), as show_panel takes them.`,
      inputSchema: z.object({
        slot: z
          .union([z.number().int().min(1).max(SLOTS), z.string()])
          .describe('Its number, or its name.'),
        fill: z.record(z.string(), z.unknown()).optional(),
      }),
    },
    ({ slot, fill }) =>
      change({ type: 'load', slot, ...(fill !== undefined && { fill }) }),
  )

  server.registerTool(
    'show_overlay',
    {
      description: `Shows the timers, or the saved layouts, over the ${name}'s screen until dismissed or \`seconds\` pass. Leave out \`show\` to dismiss.`,
      inputSchema: z.object({
        show: z.enum(overlays).optional(),
        seconds: Seconds.optional(),
      }),
    },
    ({ show, seconds }) =>
      change({
        type: 'overlay',
        show: show ?? null,
        ...(seconds !== undefined && { seconds }),
      }),
  )

  return server
}

export const mcpHandler = (
  store: DisplayStore,
  config: Config,
  lists: OptionLists,
  instrument?: (server: McpServer) => void,
) =>
  createMcpHandler(() => displayServer(store, config.name, lists, instrument), {
    onerror: (error) => console.error('mcp:', error),
  })
