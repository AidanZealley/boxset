import { CheckIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { PanelCard, PanelLabel } from '../card.tsx'
import type { PanelView } from '../view.ts'
import type { steps } from './panel.ts'

/** The method, with the current step lit and kept in view. */
export const StepsView: PanelView<typeof steps> = ({ params }) => {
  const { title, steps, current } = params
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const box = list.current!
    const line = box.children[(current ?? 1) - 1] as HTMLElement | undefined
    if (line) {
      box.scrollTo({
        top: line.offsetTop - (box.clientHeight - line.offsetHeight) / 2,
        behavior: 'smooth',
      })
    }
  }, [current])
  return (
    <PanelCard className="gap-3 px-0 pb-2">
      {(title || current) && (
        <div className="flex justify-between gap-4 px-5">
          <PanelLabel>{title}</PanelLabel>
          {current && (
            <PanelLabel className="shrink-0 tabular-nums">
              {Math.min(current, steps.length)} of {steps.length}
            </PanelLabel>
          )}
        </div>
      )}
      <ol
        ref={list}
        className="relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden px-2"
      >
        {steps.map((step, index) => {
          const number = index + 1
          const state =
            current === undefined || number > current
              ? 'todo'
              : number === current
                ? 'now'
                : 'done'
          return (
            <li
              key={index}
              className={cn(
                'flex shrink-0 gap-4 rounded-lg px-3 py-3 text-2xl leading-9 transition-colors',
                state === 'done' && 'text-muted-foreground',
                state === 'now' &&
                  'bg-muted py-4 text-3xl leading-10 font-medium',
              )}
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-full border border-foreground/25 text-lg font-semibold tabular-nums',
                  state === 'now' &&
                    'border-primary bg-primary text-primary-foreground',
                  state === 'done' && 'border-transparent bg-muted',
                )}
              >
                {state === 'done' ? <CheckIcon className="size-5" /> : number}
              </span>
              <span className="min-w-0 text-pretty wrap-break-word">
                {step}
              </span>
            </li>
          )
        })}
      </ol>
    </PanelCard>
  )
}
