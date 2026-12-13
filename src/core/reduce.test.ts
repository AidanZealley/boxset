import { describe, expect, it } from 'vitest'
import { currentSlot } from './arrange.ts'
import {
  type Display,
  emptyDisplay,
  MAX_PANELS,
  MAX_TIMERS,
} from './display.ts'
import {
  type Command,
  CommandError,
  nextDeadline,
  reduce,
  SWITCH_MS,
} from './reduce.ts'

const run = (...commands: Command[]) =>
  commands.reduce<Display>((d, c) => reduce(d, c, 0), emptyDisplay)

type Show = Extract<Command, { type: 'show' }>

const note = (body: string, extra: Partial<Show> = {}): Show => ({
  type: 'show',
  kind: 'text',
  params: { body },
  ...extra,
})

describe('reduce', () => {
  it('names panels by kind and bumps the version on every change', () => {
    const display = run(
      note('a'),
      note('b'),
      { type: 'remove', panel: 'text-1' },
      note('c'),
    )
    expect(display.panels.map((p) => p.id)).toEqual(['text-2', 'text-1'])
    expect(display.version).toBe(4)
  })

  it('replaces by id, bringing it to the front and keeping its hint', () => {
    const display = run(
      note('a', { id: 'shopping', hint: { area: 'left' } }),
      note('b'),
      note('c', { id: 'shopping' }),
    )
    expect(display.panels.map((p) => p.id)).toEqual(['text-1', 'shopping'])
    expect(display.panels[1]).toMatchObject({
      params: { body: 'c' },
      hint: { area: 'left' },
    })
  })

  it("refuses unknown kinds and params that don't pass the kind's schema", () => {
    const start = run(note('a'))
    for (const command of [
      { type: 'show', kind: 'nope', params: {} },
      { type: 'show', kind: 'text', params: { body: 1 } },
      { type: 'show', kind: 'steps', params: { steps: [] } },
      { type: 'show', kind: 'text', params: { body: 'a', extra: 1 } },
      note('a', { id: 'Not An Id' }),
      { type: 'remove', panel: 'missing' },
      { type: 'focus', panel: 'missing' },
    ] as Command[]) {
      expect(() => reduce(start, command, 0)).toThrow(CommandError)
    }
  })

  it('keeps at most MAX_PANELS, dropping the oldest', () => {
    const display = run(
      ...Array.from({ length: MAX_PANELS + 2 }, (_, i) => note(String(i))),
    )
    expect(display.panels).toHaveLength(MAX_PANELS)
    expect(display.panels[0].id).toBe('text-3')
  })

  it('keeps focus only while its panel exists and is the one being shown', () => {
    const focused = run(note('a'), note('b'), {
      type: 'focus',
      panel: 'text-1',
    })
    expect(focused.focus).toEqual({ panel: 'text-1', until: null })
    expect(reduce(focused, note('a2', { id: 'text-1' }), 0).focus).toEqual(
      focused.focus,
    )
    expect(reduce(focused, note('c'), 0).focus).toBeNull()
    expect(
      reduce(focused, { type: 'remove', panel: 'text-1' }, 0).focus,
    ).toBeNull()
    expect(
      reduce(focused, { type: 'remove', panel: 'text-2' }, 0).focus,
    ).toEqual(focused.focus)
  })

  it('ends focus at `until`: expire clears it then, and is a no-op before', () => {
    const focused = reduce(
      run(note('a')),
      { type: 'focus', panel: 'text-1', seconds: 60 },
      1000,
    )
    expect(focused.focus).toEqual({ panel: 'text-1', until: 61_000 })
    expect(nextDeadline(focused)).toBe(61_000)

    expect(reduce(focused, { type: 'expire' }, 60_999)).toBe(focused)
    const expired = reduce(focused, { type: 'expire' }, 61_000)
    expect(expired.focus).toBeNull()
    expect(expired.version).toBe(focused.version + 1)
    expect(nextDeadline(expired)).toBeNull()
  })

  it('refuses focus seconds outside a second to a day', () => {
    const start = run(note('a'))
    for (const seconds of [0, -5, 1.5, 86_401]) {
      expect(() =>
        reduce(start, { type: 'focus', panel: 'text-1', seconds }, 0),
      ).toThrow(CommandError)
    }
  })

  it('keeps a timer as its end time, restarts it by id, and holds at most MAX_TIMERS', () => {
    const display = reduce(
      emptyDisplay,
      { type: 'set-timer', title: 'Pasta', seconds: 600 },
      5000,
    )
    expect(display.timers).toEqual([
      {
        id: 'timer-1',
        title: 'Pasta',
        seconds: 600,
        endsAt: 605_000,
        rung: false,
      },
    ])
    const restarted = reduce(
      display,
      { type: 'set-timer', id: 'timer-1', seconds: 60 },
      10_000,
    )
    expect(restarted.timers).toEqual([
      { id: 'timer-1', seconds: 60, endsAt: 70_000, rung: false },
    ])
    const full = run(
      ...Array.from({ length: MAX_TIMERS }, (): Command => ({
        type: 'set-timer',
        seconds: 60,
      })),
    )
    expect(() => reduce(full, { type: 'set-timer', seconds: 60 }, 0)).toThrow(
      CommandError,
    )
    expect(() =>
      reduce(full, { type: 'set-timer', id: 'timer-2', seconds: 5 }, 0),
    ).not.toThrow()
  })

  it('rings a finished timer once, opening the timers overlay unless a timers panel shows', () => {
    const running = run({ type: 'set-timer', seconds: 60 })
    expect(nextDeadline(running)).toBe(60_000)
    expect(reduce(running, { type: 'expire' }, 59_999)).toBe(running)

    const rung = reduce(running, { type: 'expire' }, 60_000)
    expect(rung.timers[0].rung).toBe(true)
    expect(rung.overlay).toEqual({ show: 'timers', until: null })
    // Rung, it's no longer a deadline, so expire doesn't fire again.
    expect(nextDeadline(rung)).toBeNull()
    expect(reduce(rung, { type: 'expire' }, 120_000)).toBe(rung)

    const withPanel = run(
      { type: 'show', kind: 'timers', params: {} },
      { type: 'set-timer', seconds: 60 },
    )
    const quiet = reduce(withPanel, { type: 'expire' }, 60_000)
    expect(quiet.timers[0].rung).toBe(true)
    expect(quiet.overlay).toBeNull()
  })

  it('closes the timers overlay with the last timer, and refuses it with none', () => {
    const open = run(
      { type: 'set-timer', seconds: 60 },
      { type: 'set-timer', seconds: 90 },
      { type: 'overlay', show: 'timers' },
    )
    const one = reduce(open, { type: 'cancel-timer', timer: 'timer-1' }, 0)
    expect(one.overlay?.show).toBe('timers')
    const none = reduce(one, { type: 'cancel-timer', timer: 'timer-2' }, 0)
    expect(none.overlay).toBeNull()
    expect(() => reduce(none, { type: 'overlay', show: 'timers' }, 0)).toThrow(
      CommandError,
    )
  })

  it('ends an overlay at `until`', () => {
    const open = reduce(
      run(note('a'), { type: 'save', slot: 1 }),
      { type: 'overlay', show: 'layouts', seconds: 10 },
      0,
    )
    expect(nextDeadline(open)).toBe(10_000)
    expect(reduce(open, { type: 'expire' }, 10_000).overlay).toBeNull()
  })

  it('saves panels to a slot and loads them back, clearing focus and showing the switcher', () => {
    const saved = run(
      note('a', { id: 'note', hint: { area: 'left' } }),
      { type: 'show', kind: 'timers', params: {} },
      { type: 'save', slot: 2, name: 'Kitchen' },
    )
    expect(currentSlot(saved)).toBe(2)

    const changed = run(note('other'), { type: 'focus', panel: 'text-1' })
    const withSlot = { ...changed, layouts: saved.layouts }
    expect(currentSlot(withSlot)).toBeNull()

    const loaded = reduce(withSlot, { type: 'load', slot: 'kitchen' }, 1000)
    expect(loaded.panels).toEqual(saved.panels)
    expect(loaded.focus).toBeNull()
    expect(loaded.overlay).toEqual({
      show: 'layouts',
      until: 1000 + SWITCH_MS,
    })
    expect(currentSlot(loaded)).toBe(2)
  })

  it('fills a loaded layout with new params, checked like show', () => {
    const saved = run(note('last week', { id: 'note' }), {
      type: 'save',
      slot: 1,
    })
    const loaded = reduce(
      saved,
      { type: 'load', slot: 1, fill: { note: { body: 'tonight' } } },
      0,
    )
    expect(loaded.panels[0].params).toEqual({ body: 'tonight' })
    // Filled, it's still that layout: the same panels in the same places.
    expect(currentSlot(loaded)).toBe(1)
    expect(currentSlot(reduce(loaded, note('extra'), 0))).toBeNull()
    for (const fill of [{ note: { body: 1 } }, { missing: { body: 'x' } }]) {
      expect(() => reduce(saved, { type: 'load', slot: 1, fill }, 0)).toThrow(
        CommandError,
      )
    }
  })

  it('refuses bad slots, empty saves and loads, and a name another slot has', () => {
    const start = run(note('a'), { type: 'save', slot: 1, name: 'Kitchen' })
    for (const command of [
      { type: 'save', slot: 0 },
      { type: 'save', slot: 5 },
      { type: 'save', slot: 2, name: 'kitchen' },
      { type: 'load', slot: 2 },
      { type: 'load', slot: 'nope' },
    ] as Command[]) {
      expect(() => reduce(start, command, 0)).toThrow(CommandError)
    }
    expect(() => reduce(emptyDisplay, { type: 'save', slot: 1 }, 0)).toThrow(
      CommandError,
    )
    expect(() =>
      reduce(emptyDisplay, { type: 'overlay', show: 'layouts' }, 0),
    ).toThrow(CommandError)
  })
})
