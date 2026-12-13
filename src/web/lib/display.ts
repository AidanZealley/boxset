import { useEffect, useState } from 'react'
import { create } from 'zustand'
import type { Display, Snapshot } from '../../core/display.ts'
import { keyed } from './key.ts'

type Mirror = {
  /** The server's latest snapshot; never changed here. Null until the first. */
  display: Display | null
  /**
   * The snapshot before it, for transitions between the two (the layout
   * switcher moving its highlight). Presentation only.
   */
  previous: Display | null
  connected: boolean
  /** Server time minus this TV's, from the latest snapshot. */
  offset: number
}

/**
 * The TV's copy of the display, mirrored from the server's stream. The
 * stream below is its only writer.
 */
export const useDisplay = create<Mirror>()(() => ({
  display: null,
  previous: null,
  connected: false,
  offset: 0,
}))

/** Follows `/state`; EventSource reconnects by itself after a drop. */
export function followDisplay() {
  const source = new EventSource(keyed('/state'))
  source.addEventListener('snapshot', (event) => {
    const { display, now }: Snapshot = JSON.parse(event.data)
    useDisplay.setState((state) => ({
      display,
      // A re-sent snapshot (reconnect, clock jump) isn't a change.
      previous:
        state.display?.version === display.version
          ? state.previous
          : state.display,
      offset: now - Date.now(),
      connected: true,
    }))
  })
  source.addEventListener('error', () =>
    useDisplay.setState({ connected: false }),
  )
  return () => source.close()
}

/** The server's time, as near as the TV can tell, every `interval` ms. */
export function useNow(interval = 1000) {
  const offset = useDisplay((state) => state.offset)
  const [local, setLocal] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setLocal(Date.now()), interval)
    return () => clearInterval(timer)
  }, [interval])
  return local + offset
}
