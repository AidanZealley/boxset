import { describe, expect, it } from 'vitest'
import { type Display, emptyDisplay, MAX_PANELS } from './display.ts'
import { type Command, CommandError, nextDeadline, reduce } from './reduce.ts'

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

  it("keeps a timer's end time, from the length it was sent and now", () => {
    const timer = (params: unknown): Command => ({
      type: 'show',
      kind: 'timer',
      params,
    })
    const display = reduce(
      emptyDisplay,
      timer({ title: 'Pasta', seconds: 600 }),
      5000,
    )
    expect(display.panels[0].params).toEqual({
      title: 'Pasta',
      seconds: 600,
      endsAt: 605_000,
    })
    // The Familiar sends a length; the end time is the reducer's to set.
    expect(() =>
      reduce(emptyDisplay, timer({ seconds: 600, endsAt: 1 }), 0),
    ).toThrow(CommandError)
  })
})
