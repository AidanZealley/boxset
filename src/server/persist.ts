import {
  closeSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeSync,
} from 'node:fs'
import { dirname } from 'node:path'

import { Display, emptyDisplay } from '../core/display.ts'
import { panelKinds } from '../panels/index.ts'

/** The saved display, or an empty one on first run. Throws if it's unreadable. */
export function loadDisplay(file: string): Display {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return emptyDisplay
    }
    throw error
  }
  const display = Display.parse(JSON.parse(text))
  const saved = display.layouts.flatMap((slot, index) =>
    (slot?.panels ?? []).map(
      (panel) => [`slot ${index + 1}'s`, panel] as const,
    ),
  )
  for (const [where, panel] of [
    ...display.panels.map((panel) => ['', panel] as const),
    ...saved,
  ]) {
    const kind = panelKinds.get(panel.kind)
    if (!kind?.params.safeParse(panel.params).success) {
      throw new Error(
        `${file}: ${where ? `${where} ` : ''}panel "${panel.id}" isn't a valid ${panel.kind} panel. Fix or delete the file.`,
      )
    }
  }
  return display
}

/**
 * Writes `display` so a crash leaves the old file or the new one, never
 * half of either. Synchronous, so writes land in the order changes happen.
 */
export function saveDisplay(file: string, display: Display) {
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  const fd = openSync(temporary, 'w')
  try {
    writeSync(fd, JSON.stringify(display, null, 2))
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameSync(temporary, file)
}
