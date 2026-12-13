import {
  CctvIcon,
  CirclePlayIcon,
  ListOrderedIcon,
  type LucideIcon,
  TimerIcon,
  TypeIcon,
} from 'lucide-react'
import type { panels } from './index.ts'
import { StepsView } from './steps/view.tsx'
import { TextView } from './text/view.tsx'
import { TimersView } from './timers/view.tsx'
import { VideoView } from './video/view.tsx'
import { YoutubeView } from './youtube/view.tsx'
import type { PanelView } from './view.ts'

type Definition = (typeof panels)[number]
type Kind = Definition['kind']

/** Each kind's view, for the TV page only. A kind without one won't compile. */
export const views: {
  [K in Kind]: PanelView<Extract<Definition, { kind: K }>>
} = {
  text: TextView,
  steps: StepsView,
  timers: TimersView,
  video: VideoView,
  youtube: YoutubeView,
}

/** Each kind's icon, for the layout switcher's previews. */
export const icons: Record<Kind, LucideIcon> = {
  text: TypeIcon,
  steps: ListOrderedIcon,
  timers: TimerIcon,
  video: CctvIcon,
  youtube: CirclePlayIcon,
}
