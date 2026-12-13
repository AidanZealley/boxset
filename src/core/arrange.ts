import type { Area, Display, Hint, Panel, Shape } from './display.ts'
import { panelKinds } from '../panels/index.ts'

/** Where each visible panel sits, and what's out of view (newest first). */
export type Layout = {
  slots: { area: Area; panel: string }[]
  hidden: string[]
}

/** The 2×2 grid cells each area covers: 0 1 / 2 3. */
const cells: Record<Area, readonly number[]> = {
  full: [0, 1, 2, 3],
  left: [0, 2],
  right: [1, 3],
  top: [0, 1],
  bottom: [2, 3],
  'top-left': [0],
  'top-right': [1],
  'bottom-left': [2],
  'bottom-right': [3],
}

export const shapeOf = (area: Area): Shape =>
  area === 'full'
    ? 'full'
    : area === 'left' || area === 'right'
      ? 'tall'
      : area === 'top' || area === 'bottom'
        ? 'wide'
        : 'quarter'

/** Grid placement for CSS: column and row start, 1-based, and spans. */
export const gridOf = (area: Area) => {
  const covered = cells[area]
  const columns = new Set(covered.map((cell) => cell % 2))
  const rows = new Set(covered.map((cell) => Math.floor(cell / 2)))
  return {
    column: Math.min(...columns) + 1,
    row: Math.min(...rows) + 1,
    columns: columns.size,
    rows: rows.size,
  }
}

/**
 * The layouts there are, the preferred first; each one's biggest slot
 * first. Halves are side by side before stacked, as a wide screen suits
 * tall halves better.
 */
const templates: readonly (readonly Area[])[] = [
  ['full'],
  ['left', 'right'],
  ['top', 'bottom'],
  ['left', 'top-right', 'bottom-right'],
  ['right', 'top-left', 'bottom-left'],
  ['top', 'bottom-left', 'bottom-right'],
  ['bottom', 'top-left', 'top-right'],
  ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
]

const fits = (panel: Panel, area: Area) =>
  panelKinds.get(panel.kind)?.shapes.includes(shapeOf(area)) ?? false

/** How well `area` meets `hint`, from 0 to 2. */
const hintScore = (hint: Hint | null, area: Area) => {
  if (!hint) {
    return 0
  }
  const size = cells[area].length
  let score = 0
  if (hint.area) {
    const wanted = cells[hint.area]
    const shared = cells[area].filter((cell) => wanted.includes(cell)).length
    score += shared / (size + wanted.length - shared)
  }
  if (hint.size === 'big') {
    score += size / 4
  } else if (hint.size === 'small') {
    score += 1 / size
  }
  return score
}

const permutations = <T>(items: readonly T[]): T[][] =>
  items.length <= 1
    ? [[...items]]
    : items.flatMap((item, index) =>
        permutations(items.toSpliced(index, 1)).map((rest) => [item, ...rest]),
      )

/**
 * Lays out `panels` (newest last) like a tiling window manager. Shows as
 * many of the newest as some template can fit, given the shapes each kind
 * supports; among those, the template and placement that best meet the
 * panels' hints, newer hints winning ties with older ones. Equal scores
 * keep the earlier template, and the newest panel in its biggest slot.
 * Older panels that don't fit drop out of view.
 */
export function arrange(panels: readonly Panel[]): Layout {
  const newest = panels.toReversed()
  for (let count = Math.min(newest.length, 4); count > 0; count--) {
    const shown = newest.slice(0, count)
    let best: { slots: Layout['slots']; score: number } | null = null
    for (const template of templates.filter((t) => t.length === count)) {
      for (const order of permutations(shown)) {
        if (!order.every((panel, i) => fits(panel, template[i]))) {
          continue
        }
        const score = order.reduce(
          (sum, panel, i) =>
            sum +
            hintScore(panel.hint, template[i]) *
              (1 + (count - shown.indexOf(panel)) / 100),
          0,
        )
        if (!best || score > best.score + 1e-9) {
          best = {
            score,
            slots: order.map((panel, i) => ({
              area: template[i],
              panel: panel.id,
            })),
          }
        }
      }
    }
    if (best) {
      return {
        slots: best.slots,
        hidden: newest.slice(count).map((panel) => panel.id),
      }
    }
  }
  return { slots: [], hidden: newest.map((panel) => panel.id) }
}

/** What the screen shows: the focused panel full screen, or `arrange`'s layout. */
export function layout(display: Display): Layout {
  const { focus, panels } = display
  if (!focus) {
    return arrange(panels)
  }
  return {
    slots: [{ area: 'full', panel: focus.panel }],
    hidden: panels
      .toReversed()
      .map((panel) => panel.id)
      .filter((id) => id !== focus.panel),
  }
}

/** What a set of panels looks like: each visible one's area, id and kind. */
const arrangement = (panels: readonly Panel[]) => {
  const kinds = new Map(panels.map((panel) => [panel.id, panel.kind]))
  return JSON.stringify(
    arrange(panels).slots.map(({ area, panel }) => [
      area,
      panel,
      kinds.get(panel),
    ]),
  )
}

/**
 * The saved layout that's showing: the first slot whose panels are
 * arranged as the display's are (same ids and kinds in the same areas),
 * whatever they show, so a loaded layout with new content still counts.
 * Derived, so adding, removing or moving a panel clears it. Focus doesn't.
 */
export function currentSlot(display: Display): number | null {
  if (display.panels.length === 0) {
    return null
  }
  const showing = arrangement(display.panels)
  const index = display.layouts.findIndex(
    (saved) => saved !== null && arrangement(saved.panels) === showing,
  )
  return index === -1 ? null : index + 1
}

/** Whether a `timers` panel is on screen now. */
export const timersInView = (display: Display) => {
  const kinds = new Map(display.panels.map((panel) => [panel.id, panel.kind]))
  return layout(display).slots.some(
    (slot) => kinds.get(slot.panel) === 'timers',
  )
}
