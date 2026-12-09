import { createStore } from 'zustand/vanilla'
import type { Display } from '../core/display.ts'
import { type Command, reduce } from '../core/reduce.ts'

/**
 * The display's one writer. `dispatch` applies a command with the pure
 * reducer and returns the new display, or throws its `CommandError`;
 * subscribers (persistence, the TV streams, the scheduler) see every change
 * in order. Zustand's `setState` stays inside, so nothing else can write.
 *
 * `now` is the one clock: `dispatch` and everything that reads the time
 * (the scheduler, snapshots, `get_display`) use `store.now`, so a test or a
 * dev overlay can swap it.
 */
export function createDisplayStore(
  initial: Display,
  now: () => number = Date.now,
) {
  const store = createStore<Display>()(() => initial)
  return {
    now,
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(command: Command) {
      store.setState(reduce(store.getState(), command, now()), true)
      return store.getState()
    },
  }
}

export type DisplayStore = ReturnType<typeof createDisplayStore>
