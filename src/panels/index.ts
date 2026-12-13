import type { PanelDefinition } from '../core/panel.ts'
import { steps } from './steps/panel.ts'
import { text } from './text/panel.ts'
import { timers } from './timers/panel.ts'
import { video } from './video/panel.ts'
import { youtube } from './youtube/panel.ts'

/** Every panel kind. Adding one here adds it to the tools and the TV. */
export const panels = [
  text,
  steps,
  timers,
  video,
  youtube,
] as const satisfies readonly PanelDefinition[]

export const panelKinds: ReadonlyMap<string, PanelDefinition> = new Map(
  panels.map((panel) => [panel.kind, panel]),
)
