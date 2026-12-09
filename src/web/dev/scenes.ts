import type { Display } from '../../core/display.ts'
import type { Command } from '../../core/reduce.ts'

/** A display set up in one click, after clearing what's there. */
type Scene = { name: string; commands: Command[] }

export const scenes: Scene[] = [
  {
    name: 'Recipe night',
    commands: [
      {
        type: 'show',
        id: 'recipe',
        kind: 'steps',
        params: {
          title: 'Mushroom risotto',
          steps: [
            'Warm the stock in a pan.',
            'Soften the onion and garlic in butter.',
            'Toast the rice for a minute, then add the wine.',
            'Add stock a ladle at a time, stirring, for 18 minutes.',
            'Stir in the mushrooms, parmesan and a knob of butter.',
          ],
          current: 2,
        },
        hint: { size: 'big' },
      },
      {
        type: 'show',
        id: 'rice',
        kind: 'timer',
        params: { title: 'Rice', seconds: 18 * 60 },
        hint: { area: 'top-right' },
      },
      {
        type: 'show',
        id: 'oven',
        kind: 'timer',
        params: { title: 'Garlic bread', seconds: 90 },
        hint: { area: 'bottom-right' },
      },
    ],
  },
  {
    name: 'Timers',
    commands: [
      { type: 'show', kind: 'timer', params: { title: 'Eggs', seconds: 10 } },
      { type: 'show', kind: 'timer', params: { title: 'Tea', seconds: 240 } },
      {
        type: 'show',
        kind: 'timer',
        params: { title: 'Bread', seconds: 2400 },
      },
      { type: 'show', kind: 'text', params: { body: 'Feed the cat' } },
    ],
  },
  {
    name: 'Note in focus',
    commands: [
      {
        type: 'show',
        id: 'note',
        kind: 'text',
        params: { title: 'Shopping', body: 'Milk\nEggs\nBread' },
      },
      { type: 'show', kind: 'timer', params: { seconds: 300 } },
      { type: 'focus', panel: 'note', seconds: 30 },
    ],
  },
]

/** Removes every panel, then plays the scene. */
export const playScene = (display: Display | null, scene: Scene): Command[] => [
  ...(display?.panels ?? []).map((panel): Command => ({
    type: 'remove',
    panel: panel.id,
  })),
  ...scene.commands,
]
