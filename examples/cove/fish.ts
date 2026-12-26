// The fish: what bites where and when, and how a fight on the line goes. Only rules and numbers, no drawing, so test.ts can try all of it.
import { Rng, clamp } from '../../src/util';

/** where a line can land: from the beach, from the end of the pier, in the pond in the woods, below the lighthouse */
export type Water = 'shore' | 'pier' | 'pond' | 'point';
export interface Fish {
  name: string; info: string; value: number; /** how common it is */ w: number; at: Water[];
  /** from this hour to that one, also across midnight. Left out: always */ hours?: [number, number]; /** only while it rains */ rain?: boolean; /** only while the lighthouse shines */ lit?: boolean;
  /** smallest and largest, in centimetres */ cm: [number, number]; /** how hard it fights, 0 to 1 */ pull: number; /** back and belly */ c: [string, string];
}
export const FISH: Record<string, Fish> = {
  herring: { name: 'Herring', info: 'Never alone, never clever', value: 6, w: 30, at: ['shore', 'pier'], cm: [18, 32], pull: .15, c: ['#4f7a9a', '#d8e4e8'] },
  mackerel: { name: 'Mackerel', info: 'Striped, fast and proud of it', value: 11, w: 16, at: ['pier', 'point'], cm: [26, 44], pull: .4, c: ['#2f7f7a', '#cfe0d8'] },
  flounder: { name: 'Flounder', info: 'Lies on the sand and thinks nobody can see it', value: 14, w: 14, at: ['shore'], cm: [22, 46], pull: .35, c: ['#8a6f4a', '#d8c8a0'] },
  bass: { name: 'Sea bass', info: 'Hunts when the sun is low', value: 26, w: 9, at: ['pier', 'point'], hours: [17, 22], cm: [38, 74], pull: .65, c: ['#5f6f80', '#e4e8e4'] },
  squid: { name: 'Little squid', info: 'Comes to the lamps at night', value: 20, w: 12, at: ['pier'], hours: [20, 5], cm: [12, 26], pull: .3, c: ['#c8706a', '#f0c8b8'] },
  eel: { name: 'Silver eel', info: 'Only the rain brings it out', value: 34, w: 14, at: ['pond', 'point'], rain: true, cm: [48, 95], pull: .7, c: ['#5a6068', '#c8ccd0'] },
  perch: { name: 'Perch', info: 'Red fins and a short temper', value: 8, w: 26, at: ['pond'], cm: [14, 34], pull: .25, c: ['#6f8a3a', '#e0c068'] },
  tench: { name: 'Tench', info: 'An early riser, slow and heavy', value: 19, w: 14, at: ['pond'], hours: [4, 10], cm: [28, 52], pull: .5, c: ['#4f6a30', '#b8a850'] },
  carp: { name: 'Old carp', info: 'Older than most of the village', value: 38, w: 4, at: ['pond'], cm: [50, 90], pull: .75, c: ['#a8742c', '#ecc878'] },
  moonfin: { name: 'Moonfin', info: 'People stopped believing in it when the lighthouse went dark', value: 200, w: 9, at: ['point'], hours: [20, 5], lit: true, cm: [110, 140], pull: .9, c: ['#8fa8f0', '#f4f4ff'] },
};
/** what else comes up */
export const BOOT = 'boot';

export interface Sea { hour: number; rain: boolean; lit: boolean; /** better bait makes the rare ones come */ good: boolean }
const during = (h: number, [a, b]: [number, number]) => (a < b ? h >= a && h < b : h >= a || h < b);
/** everything that would bite here and now, with its weight */
export function biting(at: Water, s: Sea): [string, number][] {
  const L = Object.entries(FISH).filter(([, f]) => f.at.includes(at) && (!f.hours || during(s.hour, f.hours)) && (!f.rain || s.rain) && (!f.lit || s.lit)).map(([id, f]): [string, number] => [id, s.good && f.w < 15 ? f.w * 2.2 : f.w]);
  return at === 'point' ? L : [...L, [BOOT, s.good ? 1 : 3]];
}
export const pick = (r: Rng, at: Water, s: Sea) => r.weighted(biting(at, s));
/** small ones are more common than big ones */
export const size = (r: Rng, id: string) => { const f = FISH[id]; return f ? Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * r.f() * r.f() ** .5) : 0; };

/** A fish on the line. Reeling brings it closer and stretches the line. When it darts, let go for a moment. */
export class Fight {
  /** 1 and the line snaps */ strain = .25; /** 1 and it is yours, 0 and it is gone */ got = .3; /** seconds left of the dart it is making */ dart = 0; private next = 1.6; over: '' | 'won' | 'snapped' | 'lost' = '';
  constructor(private r: Rng, public pull: number, /** how much the line takes: 1 for the first rod */ public line = 1) {}
  tick(dt: number, reel: boolean) {
    if (this.over) return this.over;
    if (this.dart > 0) this.dart -= dt; else if ((this.next -= dt) <= 0) { this.dart = this.r.r(.5, .8 + this.pull * .7); this.next = this.r.r(1.4, 3.6 - this.pull * 1.4); }
    const wild = this.dart > 0;
    this.strain = clamp(this.strain + (reel ? (.24 + this.pull * (wild ? .8 : .22)) / this.line : -.75) * dt);
    this.got = clamp(this.got + (reel ? (wild ? .02 : .13) : -(wild ? .09 * this.pull : .015)) * dt);
    if (this.strain >= 1) this.over = 'snapped'; else if (this.got >= 1) this.over = 'won'; else if (this.got <= 0) this.over = 'lost';
    return this.over;
  }
}
