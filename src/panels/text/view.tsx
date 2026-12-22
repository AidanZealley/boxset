import { useRef } from 'react'
import { useFit } from '@/lib/use-fit.ts'
import { PanelCard, PanelLabel } from '../card.tsx'
import type { PanelView } from '../view.ts'
import type { text } from './panel.ts'

/** The note, as large as its slot allows. */
export const TextView: PanelView<typeof text> = ({ params }) => {
  const box = useRef<HTMLDivElement>(null)
  const fitted = useFit<HTMLDivElement, HTMLDivElement>(box, params.body)
  return (
    <PanelCard>
      {params.title && <PanelLabel>{params.title}</PanelLabel>}
      <div ref={box} className="flex min-h-0 flex-1 items-center">
        <div
          ref={fitted}
          className="max-w-full leading-[1.15] font-semibold tracking-tight text-balance whitespace-pre-line"
        >
          {params.body}
        </div>
      </div>
    </PanelCard>
  )
}
