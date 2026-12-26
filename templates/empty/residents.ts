// Who lives here: what each building is for, and what people are called, wear and say. Add a house to map.ts and somebody moves in.
// Jobs, shops and night shifts are explained in modules/routines/README.md.
import { make } from '../modules/looks/make';
import { town as wardrobe } from '../modules/looks/wardrobe'; // `keep` for swords, `neon` for a city of light, or one of your own
import type { Town } from '../modules/routines/core';
import type { Lines } from '../modules/routines/index';

export const town: Town = {
  use: (b) => (b.type === 'house' && b.name !== 'Your place' ? { homes: 1 } : null), // null: nobody lives or works there
  names: { given: ['Ada', 'Bram', 'Cleo', 'Edda', 'Hugo', 'Ines', 'Jonas', 'Mina', 'Orla', 'Pavel', 'Tess', 'Yuna'], family: ['Abel', 'Brandt', 'Costa', 'Dahl', 'Farkas', 'Holm', 'Ito', 'Jansen'] },
  look: (r, p) => make({ seed: Math.floor(r(0) * 1e9), age: p.age, trade: p.trade }, wardrobe), // a body, a face and clothes for the job. r(0) stays the same for the same person
};
/** what they say when the player talks to them */
export const lines: Lines = { home: ['You could have knocked.'], sleep: ['Mmh. Later.'], out: ['Nice to get some air.'], rain: ['Lovely weather, for ducks.'], scared: ['Run!'] };
