import type { ComponentProps, ReactNode } from 'react'
import { Card } from '@/components/ui/card.tsx'
import { cn } from '@/lib/utils'

/**
 * What panels are made of: a card filling its slot, with no header. Content
 * gets the room; a title is one quiet `PanelLabel` at the top left.
 */
export const PanelCard = ({
  className,
  ...props
}: ComponentProps<typeof Card>) => (
  <Card className={cn('size-full gap-2 px-5 py-4', className)} {...props} />
)

export const PanelLabel = ({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) => (
  <span
    className={cn(
      'truncate text-lg leading-6 text-muted-foreground',
      className,
    )}
  >
    {children}
  </span>
)

/** Something a video panel says over its picture, small and see-through. */
export const PanelChip = ({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) => (
  <span
    className={cn(
      'absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-md bg-black/45 px-2.5 py-1 text-base text-white backdrop-blur-md',
      className,
    )}
  >
    {children}
  </span>
)
