/**
 * The server's time. `subscribe` reports jumps, when the time changes other
 * than by passing (the dev clock's fast-forward), so whatever derives from
 * the time as well as the display (the scheduler, the TV streams) can catch
 * up. The system clock never jumps.
 */
export type Clock = {
  now(): number
  subscribe(onJump: () => void): () => void
}

export const systemClock: Clock = {
  now: Date.now,
  subscribe: () => () => {},
}
