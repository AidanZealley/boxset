import type { CallToolResult, McpServer } from '@modelcontextprotocol/server'
import type { ToolCall } from './protocol.ts'

const LIMIT = 100

/** The last `LIMIT` tool calls, oldest first. `record` is its only writer. */
export function createCallLog(now: () => number) {
  let calls: readonly ToolCall[] = []
  let next = 1
  const listeners = new Set<() => void>()
  return {
    calls: () => calls,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    record(
      tool: string,
      args: unknown,
      outcome: { result: unknown } | { error: string },
    ) {
      const call: ToolCall = {
        id: next++,
        at: now(),
        tool,
        arguments: args,
        ...outcome,
      }
      calls = [...calls, call].slice(-LIMIT)
      for (const listener of listeners) {
        listener()
      }
    },
  }
}

export type CallLog = ReturnType<typeof createCallLog>

/** A tool's reply: its JSON parsed, or its text as the error. */
const outcome = (result: CallToolResult) => {
  const text = result.content
    .map((block) => (block.type === 'text' ? block.text : `[${block.type}]`))
    .join('\n')
  if (result.isError) {
    return { error: text }
  }
  try {
    return { result: JSON.parse(text) as unknown }
  } catch {
    return { result: text }
  }
}

type Handler = (...args: unknown[]) => CallToolResult | Promise<CallToolResult>

/**
 * Records every tool call on `server` in `log`. Runs before the tools are
 * registered, wrapping each handler as it's registered, so the MCP module
 * only has to call it.
 */
export const recordCalls = (log: CallLog) => (server: McpServer) => {
  const register = server.registerTool.bind(server) as (
    name: string,
    config: unknown,
    handler: Handler,
  ) => unknown
  server.registerTool = ((name: string, config: unknown, handler: Handler) =>
    register(name, config, async (...args) => {
      try {
        const result = await handler(...args)
        log.record(name, args[0], outcome(result))
        return result
      } catch (error) {
        log.record(name, args[0], { error: String(error) })
        throw error
      }
    })) as typeof server.registerTool
}
