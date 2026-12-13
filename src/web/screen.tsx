import { type ReactNode, useEffect, useState } from 'react'
import {
  arrange,
  currentSlot,
  gridOf,
  layout,
  shapeOf,
} from '../core/arrange.ts'
import type { Display, Panel, Timer } from '../core/display.ts'
import { TimerGrid, useLeft } from '../panels/timers/view.tsx'
import type { PanelView } from '../panels/view.ts'
import { icons, views } from '../panels/views.ts'
import { Badge } from '@/components/ui/badge.tsx'
import { useDisplay, useNow } from '@/lib/display.ts'
import { cn } from '@/lib/utils'

/**
 * The whole screen: the status bar, the display's panels where `layout`
 * puts them, and the open overlay over them.
 */
export function Screen() {
  const display = useDisplay((state) => state.display)
  const connected = useDisplay((state) => state.connected)

  return (
    <main className="flex h-dvh w-dvw flex-col overflow-hidden">
      <StatusBar timers={display?.timers ?? []} />
      <div className="relative min-h-0 flex-1">
        {display && <Panels display={display} />}
        {display?.overlay?.show === 'timers' && (
          <TimersOverlay timers={display.timers} />
        )}
        {display?.overlay?.show === 'layouts' && <Switcher display={display} />}
      </div>
      {!connected && (
        <Badge variant="secondary" className="absolute right-4 bottom-4">
          Reconnecting…
        </Badge>
      )}
    </main>
  )
}

function Panels({ display }: { display: Display }) {
  const { slots } = layout(display)
  const byId = new Map(display.panels.map((panel) => [panel.id, panel]))
  return (
    <div className="grid size-full grid-cols-2 grid-rows-2 gap-2 px-2 pb-2">
      {slots.length === 0 && <Clock />}
      {slots.map(({ area, panel: id }) => {
        const panel = byId.get(id)!
        // Params passed their kind's schema on the server.
        const View = views[panel.kind as keyof typeof views] as PanelView<never>
        const grid = gridOf(area)
        return (
          <section
            key={id}
            className="@container-[size] animate-in overflow-hidden rounded-xl bg-card text-card-foreground duration-300 fade-in"
            style={{
              gridColumn: `${grid.column} / span ${grid.columns}`,
              gridRow: `${grid.row} / span ${grid.rows}`,
            }}
          >
            {View && (
              <View params={panel.params as never} shape={shapeOf(area)} />
            )}
          </section>
        )
      })}
    </div>
  )
}

/** The thin bar across the top: a ring for each timer, then the date and time. */
function StatusBar({ timers }: { timers: readonly Timer[] }) {
  const now = new Date(useNow())
  return (
    <header className="flex h-[6vh] shrink-0 items-center gap-[2vw] px-[1.5vw] text-[2.6vh]">
      <ul className="flex items-center gap-[1.5vw]">
        {timers.map((timer) => (
          <TimerRing key={timer.id} timer={timer} />
        ))}
      </ul>
      <span className="ml-auto text-muted-foreground">
        {now.toLocaleDateString([], {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        })}
      </span>
      <span className="font-semibold tabular-nums">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    </header>
  )
}

function TimerRing({ timer }: { timer: Timer }) {
  const { done, text, progress } = useLeft(timer, 1000)
  const r = 15
  const length = 2 * Math.PI * r
  return (
    <li className="flex items-center gap-[0.5vw] rounded-full bg-muted py-[0.5vh] pr-[0.9vw] pl-[0.5vw]">
      {/* Done, the full ring pulses; nothing else changes. */}
      <svg
        viewBox="0 0 36 36"
        className={cn('size-[3vh] -rotate-90', done && 'animate-pulse')}
      >
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="4"
          className="stroke-foreground/15"
        />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          className="stroke-current transition-[stroke-dashoffset] duration-1000 ease-linear"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(1, progress))}
        />
      </svg>
      {timer.title && (
        <span className="max-w-[12vw] truncate opacity-70">{timer.title}</span>
      )}
      {!done && <span className="font-medium tabular-nums">{text}</span>}
    </li>
  )
}

/** Over everything below the bar, with the layout dimmed behind. */
function Backdrop({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex animate-in items-center justify-center bg-background/85 p-[4vmin] backdrop-blur-md duration-200 fade-in">
      {children}
    </div>
  )
}

function TimersOverlay({ timers }: { timers: readonly Timer[] }) {
  return (
    <Backdrop>
      <div className="@container-[size] size-full max-h-[70vh] max-w-[80vw] overflow-hidden rounded-xl">
        <TimerGrid timers={timers} shape="full" />
      </div>
    </Backdrop>
  )
}

/** How long the highlight stays on the old slot before moving, in ms. */
const MOVE_MS = 500

/**
 * The saved layouts side by side, the showing one lit. Opened by a load,
 * the light starts on the slot the previous snapshot matched and moves to
 * the loaded one.
 */
function Switcher({ display }: { display: Display }) {
  const previous = useDisplay((state) => state.previous)
  const target = currentSlot(display)
  const [lit, setLit] = useState(() =>
    previous ? currentSlot(previous) : target,
  )
  useEffect(() => {
    const timeout = setTimeout(() => setLit(target), MOVE_MS)
    return () => clearTimeout(timeout)
  }, [target])

  return (
    <Backdrop>
      <ol className="grid w-full grid-cols-4 gap-[2vw]">
        {display.layouts.map((saved, index) => {
          const slot = index + 1
          return (
            <li
              key={slot}
              className={cn(
                'flex flex-col gap-[1vh] rounded-2xl bg-card p-[1vw] text-card-foreground ring-foreground/70 transition-all duration-300 [&>*]:transition-opacity [&>*]:duration-300',
                lit === slot ? 'scale-105 ring-2' : '[&>*]:opacity-50',
              )}
            >
              <div className="flex items-baseline gap-[0.6vw] text-[2.4vh]">
                <span className="font-semibold tabular-nums">{slot}</span>
                <span className="truncate opacity-80">{saved?.name}</span>
              </div>
              {saved ? (
                <Preview panels={saved.panels} />
              ) : (
                <div className="flex aspect-video items-center justify-center rounded-lg border-2 border-dashed border-current/20 text-[2vh] opacity-60">
                  Empty
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </Backdrop>
  )
}

/** A saved layout in miniature: each panel's icon and title where it sits. */
function Preview({ panels }: { panels: readonly Panel[] }) {
  const byId = new Map(panels.map((panel) => [panel.id, panel]))
  return (
    <div className="grid aspect-video grid-cols-2 grid-rows-2 gap-[0.4vw]">
      {arrange(panels).slots.map(({ area, panel: id }) => {
        const panel = byId.get(id)!
        const Icon = icons[panel.kind as keyof typeof icons]
        const grid = gridOf(area)
        return (
          <div
            key={id}
            className="flex min-w-0 flex-col items-center justify-center gap-[0.5vh] rounded-md bg-current/10 p-[0.4vw] text-[1.6vh]"
            style={{
              gridColumn: `${grid.column} / span ${grid.columns}`,
              gridRow: `${grid.row} / span ${grid.rows}`,
            }}
          >
            {Icon && <Icon className="size-[3vh] opacity-80" />}
            <span className="max-w-full truncate opacity-80">
              {label(panel)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** A short name for a panel: its title, camera, video or text, else its kind. */
function label(panel: Panel) {
  const params = panel.params as Record<string, unknown>
  for (const key of ['title', 'camera', 'video', 'body']) {
    if (typeof params[key] === 'string') {
      return params[key]
    }
  }
  return panel.kind
}

/** What an empty display shows. */
function Clock() {
  const now = new Date(useNow())
  return (
    <div className="col-span-2 row-span-2 flex flex-col items-center justify-center gap-[2vh]">
      <div className="text-[22vh] leading-none font-semibold tabular-nums">
        {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
      <div className="text-[4vh] text-muted-foreground">
        {now.toLocaleDateString([], {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}
      </div>
    </div>
  )
}

/** What a page opened without its key shows. */
export function NoKey() {
  return (
    <main className="flex h-dvh items-center justify-center p-8 text-center text-[4vh] text-muted-foreground">
      Open this screen with its key: /?key=…
    </main>
  )
}
