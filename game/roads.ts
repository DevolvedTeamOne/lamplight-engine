// The streets of the demo, for traffic. Its map is drawn by hand, so its roads are listed by hand too. A map made with modules/towns brings its own.
import { CELL } from '../src/api';
import { network } from '../modules/towns/roads';
import type { Street } from '../modules/towns/types';
import type { TrafficOptions } from '../modules/traffic/index';

const X = [13, 19], Y = [13, 18], EDGE = [1, 31], look = (half: number) => ({ half, walk: 2, mat: 'asphalt', side: 'sidewalk' });
const streets: Street[] = [], add = (cls: Street['cls'], half: number, ...pts: [number, number][]) => streets.push({ id: streets.length, name: '', cls, look: look(half), pts });
// a street on every border between two town cells, the ones by the market busier than the rest
for (let i = X[0]; i <= X[1]; i++) add(i === 16 ? 'main' : 'side', 3, [i * CELL, Y[0] * CELL], [i * CELL, Y[1] * CELL]);
for (let j = Y[0]; j <= Y[1]; j++) add(j === 16 ? 'main' : 'side', 3, [X[0] * CELL, j * CELL], [X[1] * CELL, j * CELL]);
const road = 15 * CELL + 31.5, track = 16 * CELL + 31.5; add('road', 3.5, [EDGE[0] * CELL, road], [X[0] * CELL, road]); add('road', 3.5, [X[1] * CELL, road], [EDGE[1] * CELL, road]); add('track', 2.5, [track, EDGE[0] * CELL], [track, Y[0] * CELL]); add('track', 2.5, [track, Y[1] * CELL], [track, EDGE[1] * CELL]);
export const roads: TrafficOptions['roads'] = { streets, ...network(streets) };
/** what drives around here, and how often */
export const mix = { wagon: 7, pickup: 4, camper: 1.5, muscle: 1, classic: 0.4, bus: 0.6 };
