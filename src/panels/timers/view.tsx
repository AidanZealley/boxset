import type { Shape, Timer } from '../../core/display.ts'
import { useDisplay, useNow } from '@/lib/display.ts'
import { cn } from '@/lib/utils'
import { PanelCard, PanelLabel } from '../card.tsx'
import type { PanelView } from '../view.ts'
import type { timers } from './panel.ts'

/** `m:ss`, or `h:mm:ss` from an hour. */
export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** What's left of `timer` now, from its end time and the server's clock. */
export function useLeft(timer: Timer, interval = 250) {
  const now = useNow(interval)
  const left = Math.max(0, timer.endsAt - now)
  return {
    done: left === 0,
    text: left === 0 ? 'Done' : clock(Math.ceil(left / 1000)),
    /** From 0 (just set) to 1 (done). */
    progress: 1 - left / (timer.seconds * 1000),
  }
}

/**
 * Soonest first, so finished ones lead. By end time rather than time left,
 * so the order changes only when a timer is set, never while they count.
 */
export const soonestFirst = (timers: readonly Timer[]) =>
  timers.toSorted((a, b) => a.endsAt - b.endsAt)

/** The line under a timer: it fills, then turns green and blinks when done. */
export const TimerLine = ({
  done,
  progress,
  className,
}: {
  done: boolean
  progress: number
  className?: string
}) => (
  <span
    aria-hidden
    className={cn(
      'block shrink-0 overflow-hidden rounded-full',
      done
        ? 'bg-emerald-500 motion-safe:animate-double-blink'
        : 'bg-foreground/15',
      className,
    )}
  >
    {!done && (
      <span
        className="block h-full bg-foreground transition-[width] duration-300 ease-linear"
        style={{ width: `${Math.max(0, progress) * 100}%` }}
      />
    )}
  </span>
)

/** Columns for `count` timers in a slot of `shape`. */
const columns = (count: number, shape: Shape) =>
  shape === 'tall' ? 1 : shape === 'wide' || count <= 3 ? count : 2

/**
 * A card for each timer, side by side or stacked to suit `shape`. Shared
 * with the timers overlay.
 */
export function TimerGrid({
  timers,
  shape,
}: {
  timers: readonly Timer[]
  shape: Shape
}) {
  // Room for the longest any of them gets, so their times are all one size.
  const room = timers.some((timer) => timer.seconds >= 3600) ? 7 : 5
  return (
    <div
      className="grid size-full auto-rows-fr gap-4"
      style={{
        gridTemplateColumns: `repeat(${columns(timers.length, shape)}, minmax(0, 1fr))`,
      }}
    >
      {soonestFirst(timers).map((timer) => (
        <TimerCard key={timer.id} timer={timer} room={room} />
      ))}
    </div>
  )
}

function TimerCard({ timer, room }: { timer: Timer; room: number }) {
  const { done, text, progress } = useLeft(timer)
  return (
    <PanelCard>
      {timer.title && <PanelLabel>{timer.title}</PanelLabel>}
      <div className="@container-[size] flex min-h-0 flex-1 items-center">
        <span
          className="leading-none font-semibold tracking-tight tabular-nums"
          style={{ fontSize: `min(85cqh, ${165 / room}cqw, 9rem)` }}
        >
          {text}
        </span>
      </div>
      <TimerLine done={done} progress={progress} className="h-1.5" />
    </PanelCard>
  )
}

const none: readonly Timer[] = []

/** The display's timers, wherever the layout puts this panel. */
export const TimersView: PanelView<typeof timers> = ({ shape }) => {
  const list = useDisplay((state) => state.display?.timers ?? none)
  if (list.length === 0) {
    return (
      <PanelCard className="items-center justify-center">
        <PanelLabel>No timers</PanelLabel>
      </PanelCard>
    )
  }
  return <TimerGrid timers={list} shape={shape} />
}
