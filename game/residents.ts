// Who lives in the demo's town: what each building is for, names and clothes. Replace everything here for a new game.
// What the fields mean is in modules/routines/README.md.
import { make } from '../modules/looks/make';
import { town as wardrobe } from '../modules/looks/wardrobe';
import type { Town } from '../modules/routines/core';

export const town: Town = {
  use(b) {
    if (b.name === 'Your place' || b.type === 'warehouse') return null; // the player's own home, and the yard with its guards
    if (b.type === 'house') return { homes: 2 };
    if (b.type === 'office') return { jobs: [{ trade: 'clerk', from: 9, to: 17, n: 7, at: ['desk'] }, { trade: 'cleaner', from: 18, to: 23, n: 1 }, { trade: 'night guard', from: 22, to: 6, n: 1, at: ['terminal'] }] };
    if (b.type === 'shop') return { jobs: [{ trade: 'shopkeeper', from: 7, to: 15, n: 1, at: ['register'] }, { trade: 'shopkeeper', from: 15, to: 23, n: 1, at: ['register'] }], visit: { act: 'shop', from: 7, to: 23 } };
    if (b.type === 'garage' && b.name !== 'Garage') return { jobs: [{ trade: 'mechanic', from: 8, to: 17, n: 2, at: ['workbench', 'machine'] }] };
    return null;
  },
  names: { given: ['Ada', 'Bram', 'Cleo', 'Dov', 'Edda', 'Finn', 'Gita', 'Hugo', 'Ines', 'Jonas', 'Kira', 'Lars', 'Mina', 'Noel', 'Orla', 'Pavel', 'Rosa', 'Sami', 'Tess', 'Viktor', 'Yuna', 'Zane'], family: ['Abel', 'Brandt', 'Costa', 'Dahl', 'Egger', 'Farkas', 'Gomes', 'Holm', 'Ito', 'Jansen', 'Keller', 'Lund', 'Marek', 'Novak', 'Okoro', 'Petit', 'Reyes', 'Silva', 'Tanaka', 'Weber'] },
  /** a body, a face and clothes for the job, from modules/looks. r(0) stays the same for the same person */ look: (r, p) => make({ seed: Math.floor(r(0) * 1e9), age: p.age, trade: p.trade }, wardrobe),
};
/** what they say when the player talks to them */
export const lines = {
  work: ['Busy right now.', 'Ask me after my shift.'], home: ['Do you always walk into other people\'s homes?', 'You could have knocked.'], sleep: ['Mmh. Later.'], out: ['Nice to get some air.', 'Quiet today. I like it quiet.', 'Mind the yard. They do not like visitors.'], rain: ['Lovely weather, for ducks.'], scared: ['Did you hear that?', 'Get away from me!', 'Run!'],
};
