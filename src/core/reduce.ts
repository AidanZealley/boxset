import { z } from 'zod'
import { timersInView } from './arrange.ts'
import {
  type Display,
  type Hint,
  MAX_PANELS,
  MAX_TIMERS,
  type OverlayShow,
  type Panel,
  Seconds,
  SLOTS,
} from './display.ts'
import { inputSchema, type PanelDefinition, toParams } from './panel.ts'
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
  /** Adds a timer, or replaces (and restarts) the one with `id`. */
  | { type: 'set-timer'; id?: string; title?: string; seconds: number }
  | { type: 'cancel-timer'; timer: string }
  /** Copies the panels into slot 1 to `SLOTS`, replacing what's there. */
  | { type: 'save'; slot: number; name?: string }
  /**
   * Shows a saved layout: its panels replace the display's, with `fill`'s
   * params (input terms, by panel id) in place of saved ones. Clears focus
   * and opens the switcher briefly.
   */
  | {
      type: 'load'
      /** A slot number, or a slot's name. */
      slot: number | string
      fill?: Record<string, unknown>
    }
  /** Opens an overlay, until dismissed or for `seconds`; `null` dismisses. */
  | { type: 'overlay'; show: OverlayShow | null; seconds?: number }
  /**
   * Ends whatever's due by now (focus and overlay `until`) and rings
   * timers that have finished. Sent by the scheduler.
   */
  | { type: 'expire' }

/** A command that can't apply, with a message for whoever sent it. */
export class CommandError extends Error {}

const ID = /^[a-z0-9][a-z0-9-]{0,39}$/

/** How long the switcher shows after a load, in ms. */
export const SWITCH_MS = 2000

/** `kind-n`, with the smallest `n` not in use. */
const nextId = (items: readonly { id: string }[], kind: string) => {
  const ids = new Set(items.map((item) => item.id))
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
 * params pass their kind's schema (saved ones too), at most `MAX_TIMERS`
 * timers, a timers overlay only while there are timers, slot names are
 * unique, nothing is left due by `now` after an `expire`, and `version`
 * goes up on every change. A command that changes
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
export function nextDeadline(display: Display): number | null {
  const deadlines = [
    display.focus?.until,
    display.overlay?.until,
    ...display.timers.filter((timer) => !timer.rung).map((t) => t.endsAt),
  ].filter((deadline) => deadline != null)
  return deadlines.length > 0 ? Math.min(...deadlines) : null
}

/** A Familiar's params for `definition`, checked and converted to kept params. */
function paramsFor(definition: PanelDefinition, params: unknown, now: number) {
  const input = inputSchema(definition).safeParse(params)
  if (!input.success) {
    throw new CommandError(
      `Those params don't suit a ${definition.kind} panel: ${z.prettifyError(input.error)}`,
    )
  }
  return toParams(definition, input.data, now)
}

const checkId = (id: string | undefined) => {
  if (id !== undefined && !ID.test(id)) {
    throw new CommandError(
      `Ids are lowercase letters, digits and hyphens, up to 40 long; "${id}" isn't.`,
    )
  }
}

/** A slot number from 1, or the slot with that name. */
function slotIndex(display: Display, slot: number | string) {
  if (typeof slot === 'number') {
    if (!Number.isInteger(slot) || slot < 1 || slot > SLOTS) {
      throw new CommandError(`Slots are 1 to ${SLOTS}; ${slot} isn't.`)
    }
    return slot - 1
  }
  const name = slot.trim().toLowerCase()
  const index = display.layouts.findIndex(
    (saved) => saved?.name?.toLowerCase() === name,
  )
  if (index === -1) {
    throw new CommandError(`No saved layout is called "${slot}".`)
  }
  return index
}

const seconds = (value: number, what: string) => {
  const parsed = Seconds.safeParse(value)
  if (!parsed.success) {
    throw new CommandError(
      `${what} lasts from 1 second to a day; ${value} isn't.`,
    )
  }
  return parsed.data
}

function apply(display: Display, command: Command, now: number): Display {
  switch (command.type) {
    case 'show': {
      const definition = panelKinds.get(command.kind)
      if (!definition) {
        throw new CommandError(
          `There's no panel kind "${command.kind}". Kinds: ${[...panelKinds.keys()].join(', ')}.`,
        )
      }
      const params = paramsFor(definition, command.params, now)
      checkId(command.id)
      const previous = display.panels.find((panel) => panel.id === command.id)
      const panel: Panel = {
        id: command.id ?? nextId(display.panels, command.kind),
        kind: command.kind,
        params,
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
      const until = now + seconds(command.seconds, 'Focus') * 1000
      return { ...display, focus: { panel, until } }
    }
    case 'set-timer': {
      checkId(command.id)
      const length = seconds(command.seconds, 'A timer')
      const exists = display.timers.some((timer) => timer.id === command.id)
      if (!exists && display.timers.length >= MAX_TIMERS) {
        throw new CommandError(
          `${MAX_TIMERS} timers are running; cancel one first.`,
        )
      }
      const timer = {
        id: command.id ?? nextId(display.timers, 'timer'),
        ...(command.title !== undefined && { title: command.title }),
        seconds: length,
        endsAt: now + length * 1000,
        rung: false,
      }
      const timers = exists
        ? display.timers.map((t) => (t.id === timer.id ? timer : t))
        : [...display.timers, timer]
      return { ...display, timers }
    }
    case 'cancel-timer': {
      if (!display.timers.some((timer) => timer.id === command.timer)) {
        throw new CommandError(`There's no timer "${command.timer}".`)
      }
      const timers = display.timers.filter((t) => t.id !== command.timer)
      const overlay =
        timers.length === 0 && display.overlay?.show === 'timers'
          ? null
          : display.overlay
      return { ...display, timers, overlay }
    }
    case 'save': {
      const index = slotIndex(display, command.slot)
      if (display.panels.length === 0) {
        throw new CommandError('Nothing is showing to save.')
      }
      const name = command.name?.trim()
      if (name !== undefined) {
        if (name.length === 0 || name.length > 40) {
          throw new CommandError('Names are 1 to 40 characters.')
        }
        const taken = display.layouts.findIndex(
          (saved) => saved?.name?.toLowerCase() === name.toLowerCase(),
        )
        if (taken !== -1 && taken !== index) {
          throw new CommandError(
            `Slot ${taken + 1} is already called "${name}".`,
          )
        }
      }
      const layouts = display.layouts.with(index, {
        panels: display.panels,
        ...(name && { name }),
      })
      return { ...display, layouts }
    }
    case 'load': {
      const index = slotIndex(display, command.slot)
      const saved = display.layouts[index]
      if (!saved) {
        throw new CommandError(`Slot ${index + 1} is empty.`)
      }
      const fill = command.fill ?? {}
      for (const id of Object.keys(fill)) {
        if (!saved.panels.some((panel) => panel.id === id)) {
          throw new CommandError(
            `Slot ${index + 1} has no panel "${id}"; it has ${saved.panels.map((p) => p.id).join(', ')}.`,
          )
        }
      }
      const panels = saved.panels.map((panel) =>
        panel.id in fill
          ? {
              ...panel,
              params: paramsFor(
                panelKinds.get(panel.kind)!,
                fill[panel.id],
                now,
              ),
            }
          : panel,
      )
      return {
        ...display,
        panels,
        focus: null,
        overlay: { show: 'layouts', until: now + SWITCH_MS },
      }
    }
    case 'overlay': {
      if (command.show === null) {
        return { ...display, overlay: null }
      }
      if (command.show === 'timers' && display.timers.length === 0) {
        throw new CommandError('There are no timers to show.')
      }
      if (
        command.show === 'layouts' &&
        display.layouts.every((saved) => saved === null)
      ) {
        throw new CommandError('No layouts are saved yet.')
      }
      const until =
        command.seconds === undefined
          ? null
          : now + seconds(command.seconds, 'An overlay') * 1000
      return { ...display, overlay: { show: command.show, until } }
    }
    case 'expire':
      return expire(display, now)
  }
}

/** Clears focus and overlays that are due, then rings finished timers. */
function expire(display: Display, now: number): Display {
  let next = display
  if (next.focus?.until != null && next.focus.until <= now) {
    next = { ...next, focus: null }
  }
  if (next.overlay?.until != null && next.overlay.until <= now) {
    next = { ...next, overlay: null }
  }
  if (next.timers.some((timer) => !timer.rung && timer.endsAt <= now)) {
    next = {
      ...next,
      timers: next.timers.map((timer) =>
        !timer.rung && timer.endsAt <= now ? { ...timer, rung: true } : timer,
      ),
      // A finished timer comes into view if no timers panel shows it.
      overlay: timersInView(next)
        ? next.overlay
        : { show: 'timers', until: null },
    }
  }
  return next
}

/** Focus, unless its panel is gone. */
const keepFocus = (focus: Display['focus'], panels: readonly Panel[]) =>
  focus && panels.some((panel) => panel.id === focus.panel) ? focus : null
