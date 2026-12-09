import { resolve } from 'node:path'
import { z } from 'zod'

const required = (name: string, example: string) => {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Set ${name} in .env, e.g. ${name}=${example}`)
  }
  return value
}

const Labels = z.record(z.string(), z.string())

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
  /** Frigate, for cameras; without it there's no video panel. */
  frigate: {
    url: string
    /** Camera id → what people call it, where the id is unclear. */
    labels: Record<string, string>
  } | null
  /** `BOXSET_DEV=1` (`pnpm dev`): the dev tools' clock, call log and routes. */
  dev: boolean
}

export function loadConfig(): Config {
  const frigate = process.env.BOXSET_FRIGATE_URL?.trim()
  return {
    name: required('BOXSET_NAME', '"kitchen TV"'),
    token: required('BOXSET_TOKEN', '$(pnpm -s new-token)'),
    screenKey: required('BOXSET_SCREEN_KEY', '$(pnpm -s new-token)'),
    port: Number(process.env.PORT ?? 4320),
    stateFile: resolve(process.env.BOXSET_STATE ?? 'data/display.json'),
    frigate: frigate
      ? {
          url: frigate.replace(/\/+$/, ''),
          labels: Labels.parse(
            JSON.parse(process.env.BOXSET_CAMERA_LABELS?.trim() || '{}'),
          ),
        }
      : null,
    dev: process.env.BOXSET_DEV === '1',
  }
}
