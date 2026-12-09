import { Badge } from '@/components/ui/badge.tsx'
import { time } from './format.ts'
import { useDev } from './server.ts'

/** The latest MCP tool calls, newest first. */
export function CallLog() {
  const calls = useDev((state) => state.snapshot?.calls) ?? []
  if (calls.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No tool calls yet. They appear here as a Familiar (or curl) makes them.
      </p>
    )
  }
  return (
    <ol className="flex flex-col gap-2">
      {calls.toReversed().map((call) => (
        <li key={call.id} className="rounded-lg border p-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground tabular-nums">
              {time(call.at)}
            </span>
            <Badge variant={'error' in call ? 'destructive' : 'secondary'}>
              {call.tool}
            </Badge>
          </div>
          <Json label="arguments" value={call.arguments} />
          {'error' in call ? (
            <p className="mt-1 whitespace-pre-wrap text-destructive">
              {call.error}
            </p>
          ) : (
            <Json label="result" value={call.result} />
          )}
        </li>
      ))}
    </ol>
  )
}

function Json({ label, value }: { label: string; value: unknown }) {
  return (
    <details className="mt-1">
      <summary className="cursor-pointer truncate text-muted-foreground">
        {label}: <code>{JSON.stringify(value)}</code>
      </summary>
      <pre className="mt-1 overflow-x-auto rounded bg-muted p-2">
        {JSON.stringify(value, null, 2)}
      </pre>
    </details>
  )
}
