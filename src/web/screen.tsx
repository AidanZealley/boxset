import { gridOf, layout, shapeOf } from '../core/arrange.ts'
import type { PanelView } from '../panels/view.ts'
import { views } from '../panels/views.ts'
import { Badge } from '@/components/ui/badge.tsx'
import { useDisplay, useNow } from '@/lib/display.ts'

/** The whole screen: the display's panels where `layout` puts them. */
export function Screen() {
  const display = useDisplay((state) => state.display)
  const connected = useDisplay((state) => state.connected)
  const { slots } = display ? layout(display) : { slots: [] }
  const byId = new Map(display?.panels.map((panel) => [panel.id, panel]))

  return (
    <main className="relative grid h-dvh w-dvw grid-cols-2 grid-rows-2 gap-2 overflow-hidden p-2">
      {slots.length === 0 && display && <Clock />}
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
      {!connected && (
        <Badge variant="secondary" className="absolute right-4 bottom-4">
          Reconnecting…
        </Badge>
      )}
    </main>
  )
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
