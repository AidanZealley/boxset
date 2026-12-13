import { useState } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { useDisplay, useNow } from '@/lib/display.ts'
import { duration, time } from './format.ts'
import { playScene, scenes } from './scenes.ts'
import { changeClock, sendAll, useDev } from './server.ts'

const jumps = [
  ['+10s', 10_000],
  ['+1m', 60_000],
  ['+5m', 300_000],
  ['+1h', 3_600_000],
] as const

/** Moves the server's clock forward, and sets up scenes. */
export function ClockControl() {
  const offset = useDev((state) => state.snapshot?.offset ?? 0)
  const display = useDisplay((state) => state.display)
  const now = useNow(500)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: Promise<string | null>) => setError(await action)

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-baseline gap-3">
          <span className="text-2xl font-semibold tabular-nums">
            {time(now)}
          </span>
          <span className="text-sm text-muted-foreground">
            server time, {offset ? `${duration(offset)} ahead` : 'real time'}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {jumps.map(([label, ms]) => (
            <Button
              key={label}
              variant="outline"
              onClick={() => void run(changeClock({ advance: ms }))}
            >
              {label}
            </Button>
          ))}
          <Button
            variant="ghost"
            disabled={offset === 0}
            onClick={() => void run(changeClock({ reset: true }))}
          >
            Reset
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Timers, focus and overlays follow the jump at once. Reset moves time
          back, so a done timer counts down again, but one that has rung won't
          ring twice. The offset isn’t saved; a restart resets it.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium">Scenes</h3>
        <div className="flex flex-wrap gap-2">
          {scenes.map((scene) => (
            <Button
              key={scene.name}
              variant="secondary"
              onClick={() => void run(sendAll(playScene(display, scene)))}
            >
              {scene.name}
            </Button>
          ))}
          <Button
            variant="ghost"
            onClick={() =>
              void run(sendAll(playScene(display, { name: '', commands: [] })))
            }
          >
            Clear
          </Button>
        </div>
      </section>

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
