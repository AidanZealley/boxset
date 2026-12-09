import { create } from 'zustand'
import type { Display } from '../../core/display.ts'

type Mirror = {
  /** The server's latest snapshot; never changed here. Null until the first. */
  display: Display | null
  connected: boolean
}

/**
 * The TV's copy of the display, mirrored from the server's stream. The
 * stream below is its only writer.
 */
export const useDisplay = create<Mirror>()(() => ({
  display: null,
  connected: false,
}))

/** Follows `/state`; EventSource reconnects by itself after a drop. */
export function followDisplay() {
  const source = new EventSource('/state')
  source.addEventListener('snapshot', (event) =>
    useDisplay.setState({ display: JSON.parse(event.data), connected: true }),
  )
  source.addEventListener('error', () =>
    useDisplay.setState({ connected: false }),
  )
  return () => source.close()
}
