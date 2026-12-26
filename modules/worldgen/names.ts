// Names for towns and places, put together from two halves so that a country sounds like one country.
import { Rng } from '../../src/util';
const A: Record<string, string[]> = {
  green: 'Ash Elm Mill Brook Stone Lark Fern Marl Thorn Clover Hazel Wren Alder Barley Copper Fair Linden Otter'.split(' '), dry: 'Dust Red Copper Sun Bone Cinder Salt Amber Mesa Flint Juniper Rust'.split(' '),
  cold: 'Frost Winter Pine Grey White North Bear Elk Raven Holm Birch Stern'.split(' '), hot: 'Palm Heron Mango Coral Jade Lotus Parrot Lagoon Orchid Bay Monsoon Tamarind'.split(' '),
}, B: Record<string, string[]> = { green: 'ford bridge ton field bury wick stead mere dale combe'.split(' '), dry: ' Wells, Gulch, Rock, Crossing, Bluff, Springs'.split(','), cold: 'heim fell gate holt vik stead moor'.split(' '), hot: ' Cove, Landing, Point, Harbour, Reach, Bay'.split(',') };
export const tongue = (look: string, kind: string) => (kind === 'desert' || look === 'desert' || look === 'scrub' ? 'dry' : kind === 'snow' || look === 'snow' || look === 'pines' ? 'cold' : kind === 'jungle' || kind === 'islands' || look === 'jungle' ? 'hot' : 'green');
/** a name nobody has yet */
export function townName(t: string, seed: number, used: Set<string>): string { const r = new Rng(seed); let s = ''; for (let i = 0; i < 60; i++) { s = r.pick(A[t]) + r.pick(B[t]); if (!used.has(s) && ![...used].some((u) => u.slice(0, 4) === s.slice(0, 4))) break; } used.add(s); return s; }
const FAMILY = 'Rook Holt Marsh Cole Penn Hale Dunn Frost Webb Lowe Thorn Moss'.split(' ');
export const farmName = (seed: number, used: Set<string>) => { const r = new Rng(seed); let s = ''; for (let i = 0; i < 40; i++) { s = `${r.pick(FAMILY)} ${r.pick(['Farm', 'Acres', 'Farm', 'Meadows'])}`; if (!used.has(s)) break; } used.add(s); return s; };
