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
 * The whole display: the only state there is. Layout and visibility are
 * derived from it by `arrange`.
 */
export const Display = z.object({
  /** Newest last. */
  panels: z.array(Panel),
  focus: Focus.nullable(),
  version: z.number().int(),
})
export type Display = z.infer<typeof Display>

export const emptyDisplay: Display = { panels: [], focus: null, version: 0 }

/** The most panels kept; showing another drops the oldest. */
export const MAX_PANELS = 8

/** A length of time the Familiar asks for: up to a day. */
export const Seconds = z.number().int().min(1).max(86_400)

/** What the TV is sent: the display and the server's time, for clock drift. */
export type Snapshot = { display: Display; now: number }
