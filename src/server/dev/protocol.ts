/** What the dev routes send and take; types only, so the page can import them. */

/** One MCP tool call, as the dev tools show it. */
export type ToolCall = {
  id: number
  /** Server time, from the store's clock. */
  at: number
  tool: string
  arguments: unknown
} & ({ result: unknown } | { error: string })

/** What `/_dev/events` sends: everything the dev tools show besides the display. */
export type DevSnapshot = {
  /** How far the server's clock is ahead of real time, in ms. */
  offset: number
  /** The latest MCP tool calls, oldest first. */
  calls: readonly ToolCall[]
}

/** `POST /_dev/clock`. */
export type ClockChange = { advance: number } | { reset: true }

/** `POST /_dev/command`'s reply. */
export type CommandReply = { display: unknown } | { error: string }
