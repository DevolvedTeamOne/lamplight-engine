// The demo's music: which band plays where, whose tune belongs to whom, and what is on the radio. The styles and tunes are in modules/music, and its README explains how to write your own.
import type { Options } from '../modules/music/index';

export const score: Omit<Options, 'sound'> = {
  // one band for the streets. Below the ground it is another world
  style: (m) => (m.level < 0 ? 'deep' : m.vehicle?.kind === 'moto' ? 'hollow' : 'dusk'),
  // the three groups that fight over the squares have a tune of their own, home has one, and so do the fields
  theme: (m, _g, heat) => (heat >= 3 ? ({ 'f:dogs': 'menace', 'f:lamps': 'neon', 'f:green': 'hollow', yard: 'menace' } as Record<string, string>)[m.side] : m.level < 0 ? 'deep' : m.district === 'fields' ? 'wild' : ''),
};
