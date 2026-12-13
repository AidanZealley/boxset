import { describe, expect, it } from 'vitest'
import { arrange, layout } from './arrange.ts'
import { emptyDisplay, type Hint, type Panel } from './display.ts'

const panel = (id: string, kind = 'text', hint: Hint | null = null): Panel => ({
  id,
  kind,
  params: {},
  hint,
})

const areas = (panels: Panel[]) =>
  Object.fromEntries(arrange(panels).slots.map((s) => [s.panel, s.area]))

describe('arrange', () => {
  it('fills the screen with one panel and splits tall for two, newest left', () => {
    expect(areas([panel('a')])).toEqual({ a: 'full' })
    expect(areas([panel('a'), panel('b')])).toEqual({ b: 'left', a: 'right' })
  })

  it('splits around a hint: "top right" over a full-screen panel', () => {
    expect(
      areas([panel('a'), panel('cam', 'text', { area: 'top-right' })]),
    ).toEqual({
      a: 'left',
      cam: 'right',
    })
  })

  it('picks the template the hints ask for', () => {
    expect(areas([panel('a'), panel('b', 'text', { area: 'bottom' })])).toEqual(
      { a: 'top', b: 'bottom' },
    )
    expect(
      areas([panel('a', 'text', { size: 'big' }), panel('b'), panel('c')]),
    ).toEqual({ a: 'left', c: 'top-right', b: 'bottom-right' })
  })

  it('lets the newer of two conflicting hints win', () => {
    const left = { area: 'left' } as const
    expect(areas([panel('a', 'text', left), panel('b', 'text', left)])).toEqual(
      {
        b: 'left',
        a: 'right',
      },
    )
  })

  it('never squeezes a kind into a shape it lacks, hiding the oldest instead', () => {
    const result = arrange([
      panel('old'),
      panel('recipe', 'steps'),
      panel('b'),
      panel('c'),
    ])
    expect(result.slots).toEqual([
      { area: 'left', panel: 'recipe' },
      { area: 'top-right', panel: 'c' },
      { area: 'bottom-right', panel: 'b' },
    ])
    expect(result.hidden).toEqual(['old'])
  })

  it('shows four at most, newest first', () => {
    const result = arrange(['a', 'b', 'c', 'd', 'e'].map((id) => panel(id)))
    expect(result.slots.map((s) => s.panel)).toEqual(['e', 'd', 'c', 'b'])
    expect(result.hidden).toEqual(['a'])
  })

  it('shows only the focused panel while there is focus', () => {
    const panels = [panel('a'), panel('b'), panel('c')]
    expect(
      layout({
        ...emptyDisplay,
        panels,
        focus: { panel: 'a', until: null },
      }),
    ).toEqual({ slots: [{ area: 'full', panel: 'a' }], hidden: ['c', 'b'] })
  })
})
