import { z } from 'zod'
import {
  type Display,
  type Hint,
  MAX_PANELS,
  type Panel,
  Seconds,
} from './display.ts'
import { inputSchema, toParams } from './panel.ts'
import { panelKinds } from '../panels/index.ts'

/** Every change to the display. The store applies them, one at a time. */
export type Command =
  /** Adds a panel, or replaces the one with `id` (and brings it to the front). */
  | {
      type: 'show'
      id?: string
      kind: string
      params: unknown
      /** Left out on a replace, the panel keeps its hint. */
      hint?: Hint
    }
  | { type: 'remove'; panel: string }
  /** Full screen until cleared, or for `seconds`; `null` clears. */
  | { type: 'focus'; panel: string | null; seconds?: number }
  /** Ends whatever's due by now (focus `until`). Sent by the scheduler. */
  | { type: 'expire' }

/** A command that can't apply, with a message for whoever sent it. */
export class CommandError extends Error {}

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/

/** `kind-n`, with the smallest `n` not in use. */
const nextId = (panels: readonly Panel[], kind: string) => {
  const ids = new Set(panels.map((panel) => panel.id))
  let n = 1
  while (ids.has(`${kind}-${n}`)) {
    n++
  }
  return `${kind}-${n}`
}

const find = (display: Display, id: string) => {
  if (!display.panels.some((panel) => panel.id === id)) {
    throw new CommandError(`There's no panel "${id}".`)
  }
  return id
}

/**
 * Applies `command` to `display`, returning the next display or throwing a
 * `CommandError`. Pure: everything it needs is in its arguments, so the
 * store is its only caller and tests need nothing else. `now` is the
 * store's clock, read once per command.
 *
 * Holds the invariants: focus names an existing panel, ids are unique,
 * params pass their kind's schema, nothing is left due by `now` after an
 * `expire`, and `version` goes up on every change. A command that changes
 * nothing returns `display` itself, so the store has nothing to send.
 */
export function reduce(
  display: Display,
  command: Command,
  now: number,
): Display {
  const next = apply(display, command, now)
  return next === display ? display : { ...next, version: display.version + 1 }
}

/**
 * When something next falls due, for the scheduler to send `expire` then;
 * null if nothing will. Kept beside `expire` so the two agree.
 */
export const nextDeadline = (display: Display): number | null =>
  display.focus?.until ?? null

function apply(display: Display, command: Command, now: number): Display {
  switch (command.type) {
    case 'show': {
      const definition = panelKinds.get(command.kind)
      if (!definition) {
        throw new CommandError(
          `There's no panel kind "${command.kind}". Kinds: ${[...panelKinds.keys()].join(', ')}.`,
        )
      }
      const input = inputSchema(definition).safeParse(command.params)
      if (!input.success) {
        throw new CommandError(
          `Those params don't suit a ${command.kind} panel: ${z.prettifyError(input.error)}`,
        )
      }
      if (command.id !== undefined && !ID.test(command.id)) {
        throw new CommandError(
          `Ids are lowercase letters, digits and hyphens, up to 40 long; "${command.id}" isn't.`,
        )
      }
      const previous = display.panels.find((panel) => panel.id === command.id)
      const panel: Panel = {
        id: command.id ?? nextId(display.panels, command.kind),
        kind: command.kind,
        params: toParams(definition, input.data, now),
        hint:
          command.hint === undefined
            ? (previous?.hint ?? null)
            : Object.keys(command.hint).length > 0
              ? command.hint
              : null,
      }
      const panels = [
        ...display.panels.filter((p) => p.id !== panel.id),
        panel,
      ].slice(-MAX_PANELS)
      // Something new shouldn't open behind a focused panel; updating the
      // focused one (the next recipe step) keeps it.
      const focus = display.focus?.panel === panel.id ? display.focus : null
      return { ...display, panels, focus }
    }
    case 'remove': {
      const id = find(display, command.panel)
      const panels = display.panels.filter((panel) => panel.id !== id)
      return { ...display, panels, focus: keepFocus(display.focus, panels) }
    }
    case 'focus': {
      if (command.panel === null) {
        return { ...display, focus: null }
      }
      const panel = find(display, command.panel)
      if (command.seconds === undefined) {
        return { ...display, focus: { panel, until: null } }
      }
      const seconds = Seconds.safeParse(command.seconds)
      if (!seconds.success) {
        throw new CommandError(
          `Focus lasts from 1 second to a day; ${command.seconds} isn't.`,
        )
      }
      return {
        ...display,
        focus: { panel, until: now + seconds.data * 1000 },
      }
    }
    case 'expire': {
      const until = display.focus?.until
      return until != null && until <= now
        ? { ...display, focus: null }
        : display
    }
  }
}

/** Focus, unless its panel is gone. */
const keepFocus = (focus: Display['focus'], panels: readonly Panel[]) =>
  focus && panels.some((panel) => panel.id === focus.panel) ? focus : null
