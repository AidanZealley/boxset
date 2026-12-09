import type { z } from 'zod'
import type { Shape } from './display.ts'

/**
 * A panel kind's React-free half, shared by the server (tool schemas,
 * validation, layout) and the TV page. The view lives beside it in
 * `view.tsx`. Every kind can fill the whole screen, so `shapes` starts with
 * `full`.
 */
export type PanelDefinition<
  Kind extends string = string,
  Params extends z.ZodType = z.ZodType,
> = {
  kind: Kind
  /** For the Familiar: what it's for, in a sentence. */
  description: string
  shapes: readonly ['full', ...Shape[]]
  params: Params
}

export const definePanel = <
  const Kind extends string,
  Params extends z.ZodType,
>(
  definition: PanelDefinition<Kind, Params>,
) => definition
