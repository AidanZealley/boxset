import { useRef } from 'react'
import { useFit } from '@/lib/use-fit.ts'
import type { PanelView } from '../view.ts'
import type { text } from './panel.ts'

/** The note, as large as its slot allows. */
export const TextView: PanelView<typeof text> = ({ params }) => {
  const box = useRef<HTMLDivElement>(null)
  const fitted = useFit<HTMLDivElement, HTMLDivElement>(box, params)
  return (
    <div className="size-full p-[6cqmin]">
      <div ref={box} className="flex size-full items-center justify-center">
        <div ref={fitted} className="max-w-full text-center leading-tight">
          {params.title && (
            <div className="mb-[0.4em] text-[0.5em] font-medium tracking-wide text-muted-foreground uppercase">
              {params.title}
            </div>
          )}
          <div className="font-semibold text-balance whitespace-pre-line">
            {params.body}
          </div>
        </div>
      </div>
    </div>
  )
}
