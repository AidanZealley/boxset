import { createStore } from 'zustand/vanilla'
import type { Display } from '../core/display.ts'
import { type Command, reduce } from '../core/reduce.ts'

/**
 * The display's one writer. `dispatch` applies a command with the pure
 * reducer and returns the new display, or throws its `CommandError`;
 * subscribers (persistence, the TV streams) see every change in order.
 * Zustand's `setState` stays inside, so nothing else can write.
 */
export function createDisplayStore(initial: Display) {
  const store = createStore<Display>()(() => initial)
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    dispatch(command: Command) {
      store.setState(reduce(store.getState(), command, Date.now()), true)
      return store.getState()
    },
  }
}

export type DisplayStore = ReturnType<typeof createDisplayStore>
