import type { ReactNode } from 'react'
import type { z } from 'zod'
import type { Shape } from '../core/display.ts'
import type { PanelDefinition } from '../core/panel.ts'

/** A kind's view: its params, checked by the server, and its slot's shape. */
export type PanelView<Definition extends PanelDefinition> = (props: {
  params: z.infer<Definition['params']>
  shape: Shape
}) => ReactNode
