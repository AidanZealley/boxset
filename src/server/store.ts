import { createStore } from 'zustand/vanilla'
import type { Display } from '../core/display.ts'
import { type Command, reduce } from '../core/reduce.ts'
import { type Clock, systemClock } from './clock.ts'

/**
 * The display's one writer. `dispatch` applies a command with the pure
 * reducer and returns the new display, or throws its `CommandError`;
 * subscribers (persistence, the TV streams, the scheduler) see every change
 * in order. Zustand's `setState` stays inside, so nothing else can write.
 *
 * `clock` is the one clock: `dispatch` and everything that reads the time
 * (the scheduler, snapshots, `get_display`) use `store.now`, and those that
 * derive from it also follow `store.clock`'s jumps, so the dev clock can
 * move time forward.
 */
export function createDisplayStore(
  initial: Display,
  clock: Clock = systemClock,
) {
  const store = createStore<Display>()(() => initial)
  const now = clock.now
  return {
    now,
    clock,
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(command: Command) {
      store.setState(reduce(store.getState(), command, now()), true)
      return store.getState()
    },
  }
}

export type DisplayStore = ReturnType<typeof createDisplayStore>
