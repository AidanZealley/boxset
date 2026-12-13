import { z } from 'zod'

/**
 * Where a panel sits on the screen, on a 2×2 grid. The same names describe
 * a hint ("top right") and a slot in a layout, so a hint is met by landing
 * in the slot it names.
 */
export const areas = [
  'full',
  'left',
  'right',
  'top',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const
export type Area = (typeof areas)[number]

/** A slot's proportions; a panel kind lists the ones it can fill. */
export type Shape = 'full' | 'tall' | 'wide' | 'quarter'

/** Where a panel was asked for. Advice for `arrange`, never a position. */
export const Hint = z.object({
  area: z.enum(areas).optional(),
  size: z.enum(['big', 'small']).optional(),
})
export type Hint = z.infer<typeof Hint>

export const Panel = z.object({
  id: z.string(),
  kind: z.string(),
  params: z.unknown(),
  hint: Hint.nullable(),
})
export type Panel = z.infer<typeof Panel>

/** What you chose to see full screen. `until: null` stays until cleared. */
export const Focus = z.object({
  panel: z.string(),
  until: z.number().nullable(),
})
export type Focus = z.infer<typeof Focus>

/**
 * A countdown, kept as its end time. Timers aren't panels: they outlive
 * any layout, show in the status bar, and in a `timers` panel or overlay.
 * `rung` records that its finish was announced (by `expire`), as `endsAt`
 * stays in the past once it's done; whether it's done is derived from
 * `endsAt` and the clock.
 */
export const Timer = z.object({
  id: z.string(),
  title: z.string().optional(),
  /** Its whole length, for the ring. */
  seconds: z.number(),
  endsAt: z.number(),
  rung: z.boolean(),
})
export type Timer = z.infer<typeof Timer>

/** A saved layout: a copy of `panels`, as layout is derived from them. */
export const Saved = z.object({
  panels: z.array(Panel),
  name: z.string().optional(),
})
export type Saved = z.infer<typeof Saved>

/** What can open over the screen, one at a time. */
export const overlays = ['timers', 'layouts'] as const
export type OverlayShow = (typeof overlays)[number]

/** An open overlay; `until: null` stays until dismissed. */
export const Overlay = z.object({
  show: z.enum(overlays),
  until: z.number().nullable(),
})
export type Overlay = z.infer<typeof Overlay>

/** How many layout slots there are, numbered from 1. */
export const SLOTS = 4

/** The most timers at once. */
export const MAX_TIMERS = 4

/**
 * The whole display: the only state there is. Layout and visibility are
 * derived from it by `arrange`. Fields added after the first release
 * default, so older state files still load.
 */
export const Display = z.object({
  /** Newest last. */
  panels: z.array(Panel),
  focus: Focus.nullable(),
  /** Oldest first. */
  timers: z.array(Timer).max(MAX_TIMERS).default([]),
  /** Slot n is index n - 1. */
  layouts: z
    .array(Saved.nullable())
    .length(SLOTS)
    .default(() => Array.from({ length: SLOTS }, () => null)),
  overlay: Overlay.nullable().default(null),
  version: z.number().int(),
})
export type Display = z.infer<typeof Display>

export const emptyDisplay: Display = {
  panels: [],
  focus: null,
  timers: [],
  layouts: Array.from({ length: SLOTS }, () => null),
  overlay: null,
  version: 0,
}

/** The most panels kept; showing another drops the oldest. */
export const MAX_PANELS = 8

/** A length of time the Familiar asks for: up to a day. */
export const Seconds = z.number().int().min(1).max(86_400)

/** What the TV is sent: the display and the server's time, for clock drift. */
export type Snapshot = { display: Display; now: number }
