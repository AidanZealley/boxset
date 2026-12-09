/**
 * Real time plus an offset that only the dev tools change: `advance` moves
 * it forward, `reset` back to real time. Each change is a jump, so
 * subscribers (the scheduler, the TV streams) catch up at once.
 */
export function createDevClock() {
  let offset = 0
  const listeners = new Set<() => void>()
  const jump = (next: number) => {
    offset = next
    for (const listener of listeners) {
      listener()
    }
  }
  return {
    now: () => Date.now() + offset,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** How far ahead of real time, in ms. */
    offset: () => offset,
    advance: (ms: number) => jump(offset + ms),
    reset: () => jump(0),
  }
}

export type DevClock = ReturnType<typeof createDevClock>
