import { resolve } from 'node:path'

const required = (name: string, example: string) => {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Set ${name} in .env, e.g. ${name}=${example}`)
  }
  return value
}

export type Config = {
  /** What people call this display, used in the tool descriptions. */
  name: string
  /** The bearer token MCP clients send. */
  token: string
  /** What the TV page sends to watch the display (`/?key=…`). */
  screenKey: string
  port: number
  /** Where the display's state is kept between runs. */
  stateFile: string
}

export const loadConfig = (): Config => ({
  name: required('BOXSET_NAME', '"kitchen TV"'),
  token: required('BOXSET_TOKEN', '$(pnpm -s new-token)'),
  screenKey: required('BOXSET_SCREEN_KEY', '$(pnpm -s new-token)'),
  port: Number(process.env.PORT ?? 4320),
  stateFile: resolve(process.env.BOXSET_STATE ?? 'data/display.json'),
})
