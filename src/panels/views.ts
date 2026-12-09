import type { panels } from './index.ts'
import { StepsView } from './steps/view.tsx'
import { TextView } from './text/view.tsx'
import { TimerView } from './timer/view.tsx'
import { VideoView } from './video/view.tsx'
import { YoutubeView } from './youtube/view.tsx'
import type { PanelView } from './view.ts'

type Definition = (typeof panels)[number]

/** Each kind's view, for the TV page only. A kind without one won't compile. */
export const views: {
  [Kind in Definition['kind']]: PanelView<Extract<Definition, { kind: Kind }>>
} = {
  text: TextView,
  steps: StepsView,
  timer: TimerView,
  video: VideoView,
  youtube: YoutubeView,
}
