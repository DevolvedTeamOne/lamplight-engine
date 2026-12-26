// What sticks to bodies, of people and of animals: mud from soft ground, blood from fights, water from the sky, soot from fire, snow. It builds up, dries, fades and washes off.
// Rules only, nothing here needs a browser. modules/looks keeps the dirt of people and figure.ts draws it, on looks that have `fig`.
import { clamp } from './util';
import type { Soil } from './wear';

/** What is around somebody right now */
export interface Around { /** 0 to 1 */ rain: number; snow: number; cold: number; /** how wet the ground is, 0 to 1 */ wet: number; /** a roof over the head */ indoors: boolean; /** in the water: 1 swims, .5 wades */ water?: number; /** near a fire, 0 to 1 */ warm?: number; /** does this ground stick to shoes? 0 stone, 1 bare earth */ soft: number; /** metres walked since the last time */ walked: number; /** 0 to 1, running splashes higher */ run?: number }
/** How fast everything goes. All numbers can be changed by a game */
export const PACE = { /** seconds in heavy rain until soaked */ soak: 22, /** seconds until dry in a room, in the open */ dry: 70, air: 240, /** mud for each metre on soft ground, when it is dry and when it is wet */ dust: .0007, mud: .006, /** how much heavy rain washes off each second */ rinse: .006, /** how much water takes off each second when you are in it */ bath: .16, /** seconds until a bandage is taken off */ band: 300, /** blood dries and flakes off, each second */ flake: .0004 };
type Part = 'mud' | 'blood' | 'wet' | 'soot' | 'snow'; const PARTS: Part[] = ['mud', 'blood', 'wet', 'soot', 'snow'];
/** adds to one kind of dirt, or takes away */ export function add(s: Soil, k: Part, n: number) { const v = clamp((s[k] || 0) + n); if (v > (n < 0 ? .004 : 0)) s[k] = Math.round(v * 1e5) / 1e5; else delete s[k]; }
/** true when there is something to see */ export const dirty = (s: Soil | undefined, over = .06) => !!s && (PARTS.some((k) => (s[k] || 0) > over) || (s.band || 0) > 0);

/** Lets dt seconds go by. Call it a few times a second, not every frame */
export function pass(s: Soil, a: Around, dt: number) {
  const out = !a.indoors, rain = out ? a.rain : 0, w = a.water || 0, warm = a.warm || 0;
  if (w) { add(s, 'wet', dt * 2 * w); for (const k of ['mud', 'blood', 'soot'] as const) if (s[k]) add(s, k, -dt * PACE.bath * w); if (s.snow) add(s, 'snow', -dt); }
  else if (rain > .08) add(s, 'wet', dt * rain / PACE.soak); else if (s.wet) add(s, 'wet', -dt * (warm * .12 + 1 / (a.indoors ? PACE.dry : PACE.air)));
  if (rain > .15) { if (s.mud) add(s, 'mud', -dt * rain * PACE.rinse); if (s.blood) add(s, 'blood', -dt * rain * PACE.rinse * .7); if (s.soot) add(s, 'soot', -dt * rain * PACE.rinse * 1.4); } if (s.blood) add(s, 'blood', -dt * PACE.flake);
  if (a.walked && a.soft && !w) { const top = a.wet > .25 ? .75 : .4, n = a.walked * a.soft * (PACE.dust + PACE.mud * a.wet) * (1 + (a.run || 0)); if ((s.mud || 0) < top) add(s, 'mud', n); }
  if (out && a.snow > .05 && a.cold > .3) { if ((s.snow || 0) < .8) add(s, 'snow', dt * a.snow * .02 * (a.walked > .3 ? .35 : 1)); } else if (s.snow) { const m = Math.min(s.snow, dt * (a.indoors ? .12 : .03) * (1 + warm * 3)); add(s, 'snow', -m); add(s, 'wet', m * .5); }
  if (s.band) { s.band -= dt / PACE.band; if (s.band <= 0) delete s.band; }
}
/** falls and rolls: `soft` as above, `wet` ground sticks more */ export const roll = (s: Soil, soft: number, wet: number, n = .1) => add(s, 'mud', n * soft * (.35 + wet));
/** a wound of n parts of all health */ export const wound = (s: Soil, n: number) => add(s, 'blood', Math.min(.35, n * .9));
/** clean and dry again; the bandage stays */ export function wash(s: Soil) { for (const k of PARTS) delete s[k]; }
/** Somebody who has been out there for long: how they look before anything happens. The same number gives the same dirt */
export const old = (r: (n: number) => number, bloodCol?: string): Soil => ({ seed: 1 + Math.floor(r(1) * 9999), mud: r(2) * .75, blood: r(3) * r(4) * 1.1, soot: r(5) > .86 ? r(6) * .6 : 0, ...(bloodCol ? { bloodCol } : {}) });
/** how much of each ground sticks to shoes and paws, by its name in tex.ts: `soft` above. What is not here is clean */ export const SOFT_SHOES: Record<string, number> = { grass: .55, dirt: 1, mud: 1.6, leaflitter: .7, sand: .35, gravel: .15, earth: 1, field: 1, forest: .8, path: .7, reeds: 1 };
