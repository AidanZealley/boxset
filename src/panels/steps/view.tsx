import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import type { PanelView } from '../view.ts'
import type { steps } from './panel.ts'

/** The method, with the current step lit and kept in view. */
export const StepsView: PanelView<typeof steps> = ({ params }) => {
  const currentStep = params.current
  const current = useRef<HTMLLIElement>(null)
  useEffect(() => {
    current.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [currentStep])
  return (
    <div className="flex size-full flex-col gap-[3cqh] p-[4cqmin] text-[max(18px,min(5.5cqh,3.6cqw))]">
      {params.title && (
        <h2 className="text-[0.75em] font-medium tracking-wide text-muted-foreground uppercase">
          {params.title}
        </h2>
      )}
      <ol className="flex min-h-0 flex-1 flex-col gap-[0.4em] overflow-hidden">
        {params.steps.map((step, index) => {
          const number = index + 1
          const state =
            currentStep === undefined || number > currentStep
              ? 'todo'
              : number === currentStep
                ? 'now'
                : 'done'
          return (
            <li
              key={index}
              ref={state === 'now' ? current : undefined}
              className={cn(
                'flex gap-[0.6em] rounded-lg px-[0.5em] py-[0.3em] leading-snug transition-colors',
                state === 'now' && 'bg-primary text-primary-foreground',
                state === 'done' && 'text-muted-foreground',
              )}
            >
              <span className="w-[1.4em] shrink-0 text-right font-semibold tabular-nums">
                {number}
              </span>
              <span>{step}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
