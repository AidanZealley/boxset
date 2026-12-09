import { create } from 'zustand'
import type { Command } from '../../core/reduce.ts'
import type {
  ClockChange,
  CommandReply,
  DevSnapshot,
} from '../../server/dev/protocol.ts'
import { keyed } from '@/lib/key.ts'

type DevMirror = {
  /** The server's latest dev snapshot; never changed here. */
  snapshot: DevSnapshot | null
  /** `closed`: the server isn't running with `BOXSET_DEV=1`. */
  status: 'connecting' | 'open' | 'closed'
}

/**
 * The dev tools' copy of the server's call log and clock offset, mirrored
 * from `/_dev/events` like the display from `/state`. The stream is its
 * only writer.
 */
export const useDev = create<DevMirror>()(() => ({
  snapshot: null,
  status: 'connecting',
}))

export function followDev() {
  const source = new EventSource(keyed('/_dev/events'))
  source.addEventListener('dev', (event) =>
    useDev.setState({ snapshot: JSON.parse(event.data), status: 'open' }),
  )
  // EventSource retries a dropped stream itself, but gives up on a 404.
  source.addEventListener('error', () =>
    useDev.setState({
      status:
        source.readyState === EventSource.CLOSED ? 'closed' : 'connecting',
    }),
  )
  return () => source.close()
}

const post = async (path: string, body: unknown): Promise<string | null> => {
  try {
    const response = await fetch(keyed(path), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.status === 404) {
      return 'The server isn’t in dev mode (BOXSET_DEV=1).'
    }
    const text = await response.text()
    try {
      const reply = JSON.parse(text) as CommandReply
      return 'error' in reply ? reply.error : null
    } catch {
      return text
    }
  } catch (error) {
    return String(error)
  }
}

/** Sends `command` to the store; the error message, or null if it applied. */
export const send = (command: Command) => post('/_dev/command', command)

export const changeClock = (change: ClockChange) => post('/_dev/clock', change)

/** Sends `commands` in order, stopping at the first error. */
export async function sendAll(commands: readonly Command[]) {
  for (const command of commands) {
    const error = await send(command)
    if (error) {
      return error
    }
  }
  return null
}
