import { type ReactNode, useEffect, useState } from 'react'
import {
  arrange,
  currentSlot,
  gridOf,
  layout,
  shapeOf,
  timersInView,
} from '../core/arrange.ts'
import type { Display, Panel, Timer } from '../core/display.ts'
import {
  soonestFirst,
  TimerGrid,
  TimerLine,
  useLeft,
} from '../panels/timers/view.tsx'
import type { PanelView } from '../panels/view.ts'
import { icons, views } from '../panels/views.ts'
import { Badge } from '@/components/ui/badge.tsx'
import { Card, CardContent, CardFooter } from '@/components/ui/card.tsx'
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
    <main
      data-screen
      className="flex h-dvh w-dvw flex-col overflow-hidden text-base"
    >
      <StatusBar display={display} />
      <div className="relative min-h-0 flex-1">
        {display && <Panels display={display} />}
        {display?.overlay?.show === 'timers' && (
          <TimersOverlay timers={display.timers} />
        )}
        {display?.overlay?.show === 'layouts' && <Switcher display={display} />}
      </div>
      {!connected && (
        <Badge
          variant="secondary"
          className="absolute right-6 bottom-6 z-20 h-8 px-3 text-base"
        >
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
    <div className="grid size-full grid-cols-2 grid-rows-2 gap-4 px-4 pb-4">
      {slots.length === 0 && <Clock />}
      {slots.map(({ area, panel: id }) => {
        const panel = byId.get(id)!
        // Params passed their kind's schema on the server.
        const View = views[panel.kind as keyof typeof views] as PanelView<never>
        const grid = gridOf(area)
        return (
          <section
            key={id}
            className="min-h-0 min-w-0 animate-in duration-300 fade-in"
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

/** The time as people here write it, less any AM or PM, like a wall clock. */
const wallTime = (date: Date) =>
  new Intl.DateTimeFormat([], { hour: '2-digit', minute: '2-digit' })
    .formatToParts(date)
    .filter(({ type }) => type !== 'dayPeriod')
    .map(({ value }) => value)
    .join('')
    .trim()

const longDate = (date: Date) =>
  date.toLocaleDateString([], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

/**
 * Across the top: the timers, soonest first, then the date and time. Each
 * steps aside when the screen already shows it large.
 */
function StatusBar({ display }: { display: Display | null }) {
  const now = new Date(useNow())
  const showTimers =
    display && !timersInView(display) && display.overlay?.show !== 'timers'
  const showClock = display && layout(display).slots.length > 0
  return (
    <header className="flex h-20 shrink-0 items-center gap-8 px-5">
      <ul className="flex min-w-0 flex-1 gap-7">
        {showTimers &&
          soonestFirst(display.timers).map((timer) => (
            <BarTimer key={timer.id} timer={timer} />
          ))}
      </ul>
      {showClock && (
        <div className="flex items-baseline gap-4 whitespace-nowrap">
          <span className="text-xl text-muted-foreground">{longDate(now)}</span>
          <span className="text-4xl font-semibold tracking-tight tabular-nums">
            {wallTime(now)}
          </span>
        </div>
      )}
    </header>
  )
}

/** A timer in the bar: its name over what's left, on its line. */
function BarTimer({ timer }: { timer: Timer }) {
  const { done, text, progress } = useLeft(timer, 1000)
  return (
    <li className="flex min-w-28 flex-col justify-end">
      {timer.title && (
        <span className="max-w-36 truncate text-base leading-5 text-muted-foreground">
          {timer.title}
        </span>
      )}
      <span className="text-2xl leading-7 font-semibold tracking-tight tabular-nums">
        {text}
      </span>
      {/* Thicker once done, in the same space. */}
      <TimerLine
        done={done}
        progress={progress}
        className={done ? 'mt-1 h-1' : 'mt-1.5 h-0.5'}
      />
    </li>
  )
}

/** Over everything below the bar, with the layout dimmed behind. */
function Backdrop({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-10 flex animate-in items-center justify-center bg-background/95 p-10 backdrop-blur-md duration-200 fade-in">
      {children}
    </div>
  )
}

function TimersOverlay({ timers }: { timers: readonly Timer[] }) {
  return (
    <Backdrop>
      <TimerGrid timers={timers} shape="full" />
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
      <ol className="grid w-full grid-cols-4 gap-4">
        {display.layouts.map((saved, index) => {
          const slot = index + 1
          return (
            <li key={slot}>
              <Card
                className={cn(
                  'transition-shadow duration-300',
                  lit === slot && 'ring-3 ring-primary',
                )}
              >
                <CardContent>
                  <Preview panels={saved?.panels ?? null} />
                </CardContent>
                <CardFooter className="gap-3 text-xl">
                  <span className="text-muted-foreground tabular-nums">
                    {slot}
                  </span>
                  <span
                    className={cn(
                      'truncate font-medium',
                      !saved && 'text-muted-foreground',
                    )}
                  >
                    {saved ? (saved.name ?? 'Unnamed') : 'Empty'}
                  </span>
                </CardFooter>
              </Card>
            </li>
          )
        })}
      </ol>
    </Backdrop>
  )
}

/** A saved layout in miniature: each panel's icon where it sits. */
function Preview({ panels }: { panels: readonly Panel[] | null }) {
  if (!panels) {
    return (
      <div className="aspect-video rounded-md border border-dashed border-foreground/25" />
    )
  }
  const kinds = new Map(panels.map((panel) => [panel.id, panel.kind]))
  return (
    <div className="grid aspect-video grid-cols-2 grid-rows-2 gap-1.5">
      {arrange(panels).slots.map(({ area, panel }) => {
        const Icon = icons[kinds.get(panel) as keyof typeof icons]
        const grid = gridOf(area)
        return (
          <div
            key={panel}
            className="grid place-items-center rounded-md bg-muted text-muted-foreground"
            style={{
              gridColumn: `${grid.column} / span ${grid.columns}`,
              gridRow: `${grid.row} / span ${grid.rows}`,
            }}
          >
            {Icon && <Icon className="size-6" />}
          </div>
        )
      })}
    </div>
  )
}

/** What an empty display shows. */
function Clock() {
  const now = new Date(useNow())
  return (
    <div className="col-span-2 row-span-2 flex flex-col items-center justify-center gap-6 pb-20">
      <div className="text-[14rem] leading-none font-semibold tracking-tighter tabular-nums">
        {wallTime(now)}
      </div>
      <div className="text-4xl text-muted-foreground">{longDate(now)}</div>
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
