import { currentSlot, gridOf, layout } from '../../core/arrange.ts'
import type { Display, Hint } from '../../core/display.ts'
import { Badge } from '@/components/ui/badge.tsx'
import { Button } from '@/components/ui/button.tsx'
import { useDisplay, useNow } from '@/lib/display.ts'
import { cn } from '@/lib/utils'
import { duration } from './format.ts'
import { send } from './server.ts'

export const hintText = (hint: Hint | null) =>
  hint ? [hint.area, hint.size].filter(Boolean).join(', ') || '{}' : 'no hint'

/**
 * Labels for each slot, laid on the same 2×2 grid as the screen: area,
 * panel id, kind and hint. `className` places the grid.
 */
export function SlotLabels({
  display,
  className,
}: {
  display: Display
  className?: string
}) {
  const { slots } = layout(display)
  const byId = new Map(display.panels.map((panel) => [panel.id, panel]))
  return (
    <div className={cn('grid grid-cols-2 grid-rows-2 gap-4 p-4', className)}>
      {slots.map(({ area, panel: id }) => {
        const panel = byId.get(id)!
        const grid = gridOf(area)
        return (
          <div
            key={id}
            className="flex flex-col items-start gap-1 rounded-xl p-2 ring-2 ring-sky-400/80 ring-inset"
            style={{
              gridColumn: `${grid.column} / span ${grid.columns}`,
              gridRow: `${grid.row} / span ${grid.rows}`,
            }}
          >
            <Badge className="bg-sky-500 text-white">{area}</Badge>
            <Badge variant="secondary" className="font-mono">
              {id} · {panel.kind}
            </Badge>
            <Badge variant="outline" className="bg-background/80">
              hint: {hintText(panel.hint)}
            </Badge>
          </div>
        )
      })}
    </div>
  )
}

/** The display's state, for seeing why the layout is what it is. */
export function DisplaySummary({ display }: { display: Display }) {
  const now = useNow(500)
  const { hidden } = layout(display)
  const { focus, overlay } = display
  const current = currentSlot(display)
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
      <dt className="text-muted-foreground">version</dt>
      <dd className="tabular-nums">{display.version}</dd>
      <dt className="text-muted-foreground">focus</dt>
      <dd>
        {focus
          ? `${focus.panel}, ${focus.until === null ? 'until cleared' : `ends in ${duration(focus.until - now)}`}`
          : 'none'}
      </dd>
      <dt className="text-muted-foreground">hidden</dt>
      <dd>{hidden.length ? hidden.join(', ') : 'none'}</dd>
      <dt className="text-muted-foreground">timers</dt>
      <dd>
        {display.timers.length
          ? display.timers
              .map(
                (timer) =>
                  `${timer.id} ${timer.endsAt > now ? duration(timer.endsAt - now) : timer.rung ? 'rung' : 'done'}`,
              )
              .join(', ')
          : 'none'}
      </dd>
      <dt className="text-muted-foreground">overlay</dt>
      <dd>
        {overlay
          ? `${overlay.show}, ${overlay.until === null ? 'until dismissed' : `ends in ${duration(overlay.until - now)}`}`
          : 'none'}
      </dd>
      <dt className="text-muted-foreground">layouts</dt>
      <dd>
        {display.layouts
          .map((saved, index) =>
            saved
              ? `${index + 1}${saved.name ? ` ${saved.name}` : ''}${current === index + 1 ? ' (showing)' : ''}`
              : `${index + 1} empty`,
          )
          .join(', ')}
      </dd>
    </dl>
  )
}

/** A map of the screen, the summary and each panel with quick actions. */
export function LayoutDebug() {
  const display = useDisplay((state) => state.display)
  if (!display) {
    return <p className="text-sm text-muted-foreground">Connecting…</p>
  }
  const shown = new Set(layout(display).slots.map((slot) => slot.panel))
  return (
    <div className="flex flex-col gap-4">
      <SlotLabels
        display={display}
        className="aspect-video rounded-xl bg-muted text-xs"
      />
      <DisplaySummary display={display} />
      <ul className="flex flex-col gap-2">
        {display.panels.toReversed().map((panel) => (
          <li
            key={panel.id}
            className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-xs"
          >
            <span className="font-mono">{panel.id}</span>
            <span className="text-muted-foreground">
              {panel.kind}, {hintText(panel.hint)}
              {!shown.has(panel.id) && ', hidden'}
            </span>
            <span className="ml-auto flex gap-1">
              <Button
                size="xs"
                variant="outline"
                onClick={() => void send({ type: 'focus', panel: panel.id })}
              >
                Focus
              </Button>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void send({ type: 'remove', panel: panel.id })}
              >
                Remove
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
