import { useNow } from '@/lib/display.ts'
import { cn } from '@/lib/utils'
import type { PanelView } from '../view.ts'
import type { timer } from './panel.ts'

/** `m:ss`, or `h:mm:ss` from an hour. */
const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/** What's left, as large as fits; flashing once it's done. */
export const TimerView: PanelView<typeof timer> = ({ params }) => {
  const now = useNow(250)
  const left = Math.max(0, params.endsAt - now)
  const done = left === 0
  const text = done ? 'Done' : clock(Math.ceil(left / 1000))
  return (
    <div
      className={cn(
        'flex size-full flex-col items-center justify-center gap-[4cqh] p-[6cqmin]',
        done && 'animate-flash',
      )}
    >
      {params.title && (
        <div className="max-w-full truncate text-[min(9cqh,6cqw)] font-medium tracking-wide uppercase opacity-70">
          {params.title}
        </div>
      )}
      <div
        className="leading-none font-semibold tabular-nums"
        style={{
          fontSize: `min(${params.title ? 40 : 50}cqh, ${150 / text.length}cqw)`,
        }}
      >
        {text}
      </div>
      {!done && (
        <div className="h-[max(6px,2cqh)] w-4/5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-linear"
            style={{ width: `${(1 - left / (params.seconds * 1000)) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
