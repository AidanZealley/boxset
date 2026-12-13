import type { Shape, Timer } from '../../core/display.ts'
import { useDisplay, useNow } from '@/lib/display.ts'
import { cn } from '@/lib/utils'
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

/** Columns for `count` timers in a slot of `shape`. */
const columns = (count: number, shape: Shape) =>
  shape === 'tall' ? 1 : shape === 'wide' || count <= 3 ? count : 2

/**
 * All the timers on one card, side by side or stacked to suit `shape`,
 * with hairlines between them. Shared with the timers overlay, which
 * gives it the card.
 */
export function TimerGrid({
  timers,
  shape,
  className,
}: {
  timers: readonly Timer[]
  shape: Shape
  className?: string
}) {
  return (
    <div
      className={cn('grid size-full gap-px bg-border', className)}
      style={{
        gridTemplateColumns: `repeat(${columns(timers.length, shape)}, minmax(0, 1fr))`,
      }}
    >
      {timers.map((timer) => (
        <TimerCell key={timer.id} timer={timer} />
      ))}
    </div>
  )
}

/** One timer: what's left, as large as fits. Done, it says so, gently pulsing. */
function TimerCell({ timer }: { timer: Timer }) {
  const { done, text, progress } = useLeft(timer)
  return (
    <div className="@container-[size] flex min-h-0 flex-col items-center justify-center gap-[4cqh] bg-card p-[6cqmin]">
      {timer.title && (
        <div className="max-w-full truncate text-[min(9cqh,6cqw)] font-medium tracking-wide uppercase opacity-70">
          {timer.title}
        </div>
      )}
      <div
        className={cn(
          'leading-none font-semibold tabular-nums',
          done && 'animate-pulse',
        )}
        style={{
          fontSize: `min(${timer.title ? 40 : 50}cqh, ${150 / text.length}cqw)`,
        }}
      >
        {text}
      </div>
      <div className="h-[max(6px,2cqh)] w-4/5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300 ease-linear"
          style={{ width: `${Math.min(1, progress) * 100}%` }}
        />
      </div>
    </div>
  )
}

const none: readonly Timer[] = []

/** The display's timers, wherever the layout puts this panel. */
export const TimersView: PanelView<typeof timers> = ({ shape }) => {
  const list = useDisplay((state) => state.display?.timers ?? none)
  if (list.length === 0) {
    return (
      <div className="flex size-full items-center justify-center text-[min(8cqh,5cqw)] text-muted-foreground">
        No timers
      </div>
    )
  }
  return <TimerGrid timers={list} shape={shape} />
}
