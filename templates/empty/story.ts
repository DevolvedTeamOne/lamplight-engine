// People to talk to, conversations and jobs. How to write them is in modules/story/README.md, and tests/unit.ts finds dead ends.
import type { Content } from '../modules/story/types';
import { land } from './map';

export const content: Content = {
  places: { gate: { x: land.start.x + 3.5, y: land.start.y + 3 } },
  people: {
    sam: { name: 'Sam', at: 'gate', a: 2.4, safe: true, mark: 'plain', look: { skin: '#b87a52', hair: '#2a1d18', hairStyle: 'short', top: '#a07a3e', top2: '#d8c9a4', topKind: 'jacket', legs: '#34435a', shoes: '#4a3a30', hat: 'cap', hatCol: '#7a3040' } },
  },
  jobs: {},
  script: `
:: sam.hello who=sam once
sam: So this is your world. There is not much in it yet.
> What should I do? -> sam.tips
> I will find my way. -> end

:: sam.tips
sam: Open game/map.ts and add something. I will wait here.
-> end
`,
  barks: `
sam | night | Bring a lamp next time.
sam | | Quiet out here. You could change that.
`,
};
