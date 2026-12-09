import { nextDeadline } from '../core/reduce.ts'
import type { DisplayStore } from './store.ts'

/** Node fires longer delays at once. */
const LONGEST = 2 ** 31 - 1

/**
 * Sends `expire` when something falls due. A reconcile loop: the one
 * timeout is derived from the display (`nextDeadline`), re-armed after
 * every change, every clock jump and after it fires. Firing early, late or
 * after the deadline moved is harmless, as `expire` checks the clock itself
 * and a no-op `expire` changes nothing.
 */
export function startScheduler(store: DisplayStore) {
  let timeout: NodeJS.Timeout | undefined
  const reconcile = () => {
    clearTimeout(timeout)
    timeout = undefined
    const deadline = nextDeadline(store.getState())
    if (deadline === null) {
      return
    }
    const delay = Math.min(Math.max(deadline - store.now(), 0), LONGEST)
    timeout = setTimeout(() => {
      store.dispatch({ type: 'expire' })
      // A no-op expire doesn't notify subscribers, so re-arm here too.
      reconcile()
    }, delay)
  }
  store.subscribe(reconcile)
  store.clock.subscribe(reconcile)
  reconcile()
}
