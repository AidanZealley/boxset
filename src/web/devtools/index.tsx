import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { useDisplay } from '@/lib/display.ts'
import { keyed } from '@/lib/key.ts'
import { DisplaySummary, SlotLabels } from './layout.tsx'
import { followDev } from './server.ts'
import { DevTools } from './tools.tsx'

/**
 * The dev tools, loaded only by Vite's dev build. `page`: on their own
 * (`/dev`, for a laptop or phone driving the TV). Otherwise an overlay on
 * the TV page, opened with `?dev` or `` ` ``.
 */
export default function Dev({ page = false }: { page?: boolean }) {
  useEffect(followDev, [])
  return page ? <DevPage /> : <DevOverlay />
}

function DevPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 p-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-lg font-semibold">boxset dev tools</h1>
        <a
          className="text-sm text-muted-foreground underline"
          href={`${keyed('/')}&dev`}
        >
          TV page
        </a>
      </header>
      <DevTools />
    </main>
  )
}

/** `open`: labels and tools; `labels`: just the labels; `closed`: nothing. */
type Overlay = 'open' | 'labels' | 'closed'

function DevOverlay() {
  const [overlay, setOverlay] = useState<Overlay>(() =>
    new URLSearchParams(location.search).has('dev') ? 'open' : 'closed',
  )
  const display = useDisplay((state) => state.display)

  useEffect(() => {
    const toggle = (event: KeyboardEvent) => {
      if (event.key === '`') {
        setOverlay((value) => (value === 'closed' ? 'open' : 'closed'))
      }
    }
    window.addEventListener('keydown', toggle)
    return () => window.removeEventListener('keydown', toggle)
  }, [])

  if (overlay === 'closed') {
    return null
  }
  return (
    <>
      {display && (
        <>
          <SlotLabels
            display={display}
            className="pointer-events-none fixed inset-x-0 top-20 bottom-0 z-40 pt-0"
          />
          <div className="fixed bottom-4 left-4 z-40 rounded-lg bg-background/90 p-2">
            <DisplaySummary display={display} />
          </div>
        </>
      )}
      {overlay === 'open' ? (
        <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col gap-3 overflow-y-auto border-l bg-popover p-4 text-popover-foreground shadow-lg">
          <header className="flex items-center justify-between">
            <h2 className="font-medium">Dev tools</h2>
            <span className="flex gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOverlay('labels')}
              >
                Hide
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOverlay('closed')}
              >
                Close
              </Button>
            </span>
          </header>
          <DevTools />
        </aside>
      ) : (
        <Button
          className="fixed right-4 bottom-4 z-50"
          size="sm"
          onClick={() => setOverlay('open')}
        >
          Dev tools
        </Button>
      )}
    </>
  )
}
