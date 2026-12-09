import type { z } from 'zod'
import type { Shape } from './display.ts'

/** One of the choices a source offers for a param, e.g. a camera. */
export type Option = { id: string; label: string }

/**
 * The lists of options sources provide, by name. The server reads them at
 * request time; the display keeps no copy.
 */
export type OptionList = 'cameras'

/**
 * A panel kind's React-free half, shared by the server (tool schemas,
 * validation, layout) and the TV page. The view lives beside it in
 * `view.tsx`. Every kind can fill the whole screen, so `shapes` starts with
 * `full`.
 */
export type PanelDefinition<
  Kind extends string = string,
  Params extends z.ZodType = z.ZodType,
  Input extends z.ZodType = Params,
> = {
  kind: Kind
  /** For the Familiar: what it's for, in a sentence. */
  description: string
  shapes: readonly ['full', ...Shape[]]
  /** What's kept, and what the view gets. */
  params: Params
  /**
   * Params whose values come from a source, e.g. `{ camera: 'cameras' }`.
   * The tools offer them as an enum of what exists now, and don't offer the
   * kind while a list is empty. Kept params only need the param's type, as
   * a choice can disappear later.
   */
  options?: Readonly<Record<string, OptionList>>
  /**
   * What the Familiar sends, when that isn't what's kept: a timer's length
   * rather than its end time. The reducer converts it with the store's
   * clock, and `get_display` converts back, so the Familiar only ever sees
   * the input's terms. Without it, the Familiar sends params.
   */
  input?: {
    schema: Input
    toParams(input: z.infer<Input>, now: number): z.infer<Params>
    fromParams(params: z.infer<Params>, now: number): z.infer<Input>
  }
}

export const definePanel = <
  const Kind extends string,
  Params extends z.ZodType,
  Input extends z.ZodType = Params,
>(
  definition: PanelDefinition<Kind, Params, Input>,
) => definition

/** The schema the Familiar's params are checked against. */
export const inputSchema = (definition: PanelDefinition) =>
  definition.input?.schema ?? definition.params

/** Checked input → params to keep. */
export const toParams = (
  definition: PanelDefinition,
  input: unknown,
  now: number,
) => (definition.input ? definition.input.toParams(input, now) : input)

/** Kept params → what the Familiar would send for them now. */
export const fromParams = (
  definition: PanelDefinition,
  params: unknown,
  now: number,
) => (definition.input ? definition.input.fromParams(params, now) : params)
