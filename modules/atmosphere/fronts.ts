// Weather that has a place. Each kind of weather is a band of land behind an edge, and the edges travel over the map with the wind. No engine imports, so test.ts runs it under node.
export interface Front { rain: number; fog: number; wind: number; storm: number; /** how thick the clouds are */ dark: number; /** sand and dust in the air */ dust?: number; /** how long it takes to pass over somebody who stands still */ secs: [number, number]; /** what may follow, and how likely */ next: Record<string, number> }
export const FRONTS: Record<string, Front> = {
  clear: { rain: 0, fog: .02, wind: .6, storm: 0, dark: 0, secs: [150, 300], next: { haze: 3, grey: 4, clear: 1 } },
  haze: { rain: 0, fog: .22, wind: .4, storm: 0, dark: .05, secs: [100, 200], next: { clear: 3, grey: 2, fog: 3 } },
  grey: { rain: 0, fog: .1, wind: 1.1, storm: .1, dark: .3, secs: [60, 130], next: { drizzle: 4, rain: 3, clear: 2 } },
  drizzle: { rain: .32, fog: .16, wind: .9, storm: .1, dark: .35, secs: [90, 180], next: { rain: 3, fog: 3, clear: 2 } },
  rain: { rain: .68, fog: .14, wind: 1.6, storm: .35, dark: .5, secs: [100, 200], next: { storm: 4, drizzle: 3, clear: 1 } },
  storm: { rain: 1, fog: .2, wind: 2.8, storm: 1, dark: .8, secs: [110, 210], next: { drizzle: 4, rain: 2, haze: 2 } },
  fog: { rain: 0, fog: .85, wind: .35, storm: 0, dark: .15, secs: [150, 280], next: { haze: 4, drizzle: 2 } },
};
/** weather that only comes where a climate, a story or a cheat asks for it */
export const RARE: Record<string, Front> = {
  dust: { rain: 0, fog: .06, wind: 3.1, storm: 0, dark: .35, dust: 1, secs: [80, 170], next: { haze: 2, clear: 3 } },
  blizzard: { rain: 1, fog: .5, wind: 3.4, storm: 0, dark: .7, secs: [100, 200], next: { grey: 3, drizzle: 2, clear: 2 } },
};
/** What the sky does in one game. Everything is optional, and a game that sets nothing has the weather above and no seasons. */
export interface Climate {
  /** true: the weather never changes by itself. front() and flags.weather still work */ off?: boolean;
  /** kinds of weather of your own, or changes to the ones there are */ fronts?: Record<string, Partial<Front>>;
  /** how likely a kind is, against the usual: { storm: 2, fog: 0 } */ more?: Record<string, number>;
  /** the cold of midsummer and midwinter, 0 warm to 1 arctic. From about .5 on, rain falls as snow and stays. The land's own cold is added */ cold?: [number, number];
  /** colder by this much at midnight */ night?: number;
  /** days from one winter to the next, 0 for a season that never ends, and where the first day falls: 0 midwinter, .25 spring, .5 midsummer, .75 autumn */ year?: number; start?: number;
  /** metres per second at which weather travels */ speed?: number; /** where it travels to, in radians */ dir?: number; /** factor on all wind */ wind?: number; /** factor on the mist of mornings and nights, 0 for none */ mist?: number; /** the weather a new game starts with */ first?: string; /** share of people who carry an umbrella, .55 when left out */ umbrellas?: number;
}
export const CLIMATES: Record<string, Climate> = {
  temperate: { cold: [0, .66], night: .06, year: 28, start: .4 },
  north: { cold: [.2, .85], night: .1, year: 28, start: .8, more: { blizzard: 3 }, fronts: { grey: { next: { drizzle: 4, rain: 3, clear: 2, blizzard: 1 } } } },
  desert: { night: .2, first: 'clear', more: { fog: 0, drizzle: .2, rain: .15 }, fronts: { clear: { next: { clear: 4, haze: 2, dust: 2 } }, haze: { next: { clear: 4, dust: 2, grey: .5 } } } },
  tropics: { more: { rain: 2, storm: 2, fog: .4 }, speed: 9, fronts: { clear: { secs: [90, 180], next: { grey: 5, clear: 1 } }, storm: { next: { clear: 4, haze: 2, rain: 2 } } } },
};
/** one kind of weather: x, y is a point on its leading edge, a the way the edge travels */
export interface Band { k: string; x: number; y: number; a: number }
export interface Here { rain: number; fog: number; wind: number; storm: number; dark: number; dust: number }
/** a: value at p metres before the edge, b: at q metres. Smooth in between */
const mix = (a: number, b: number, d: number, p: number, q: number) => { let k = (p - d) / (p - q); k = k < 0 ? 0 : k > 1 ? 1 : k; return a + (b - a) * k * k * (3 - 2 * k); };

export class Fronts {
  bands: Band[] = []; climate: Climate = {}; private own: Record<string, Front> = {}; private of: Climate | null = null;
  get speed() { return this.climate.speed ?? 7; }
  kind(k: string): Front | undefined { if (this.of !== this.climate) { this.of = this.climate; this.own = { ...FRONTS, ...RARE }; for (const [n, f] of Object.entries(this.climate.fronts || {})) this.own[n] = { ...(this.own[n] || FRONTS.grey), ...f }; } return this.own[k]; }
  /** metres until the edge of a band is here, below 0 once it has passed. Edges are not straight */
  ahead(b: Band, x: number, y: number) { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, q = dy * c - dx * s; return dx * c + dy * s + Math.sin(q * .021 + b.a * 9) * 11 + Math.sin(q * .057) * 5; }
  /** forget everything: this weather, everywhere */
  start(k: string, x: number, y: number, a: number) { this.bands = [{ k, x: x + Math.cos(a) * 4000, y: y + Math.sin(a) * 4000, a }]; }
  /** lets `k` follow, its edge `m` metres away from here on the side the wind comes from. What was to come after that is forgotten */
  come(k: string, x: number, y: number, m: number, a: number) { this.bands = this.bands.filter(b => this.ahead(b, x, y) < Math.min(m, 40)).slice(-3); this.bands.push({ k, x: x - Math.cos(a) * m, y: y - Math.sin(a) * m, a }); }
  length(k: string, r: number, secs?: number) { const f = this.kind(k)!; return (secs ?? f.secs[0] + r * (f.secs[1] - f.secs[0])) * this.speed; }
  /** what follows on k, r between 0 and 1. `like` weighs kinds by the hour */
  after(k: string, r: number, like: (k: string) => number = () => 1) { const n = Object.entries(this.kind(k)!.next).filter(([q]) => this.kind(q)).map(([q, v]) => [q, v * (this.climate.more?.[q] ?? 1) * like(q)] as [string, number]); r *= n.reduce((s, q) => s + q[1], 0); for (const [q, v] of n) if ((r -= v) < 0) return q; return this.climate.first && this.kind(this.climate.first) ? this.climate.first : 'clear'; }
  move(dt: number, x: number, y: number) { const v = this.speed * dt, B = this.bands; for (const b of B) { b.x += Math.cos(b.a) * v; b.y += Math.sin(b.a) * v; } while (B.length > 1 && this.ahead(B[1], x, y) < -2500) B.shift(); }
  /** the band that is over this place, as an index */
  over(x: number, y: number) { let n = 0; for (let i = 1; i < this.bands.length; i++) if (this.ahead(this.bands[i], x, y) < 40) n = i; return n; }
  /** The weather at any place of the map. Clouds come long before the rain and leave long after it, the wind holds its breath and then hits, and the rain itself has an edge you can see. */
  at(x: number, y: number): Here {
    const f0 = this.kind(this.bands[0]?.k) || FRONTS.clear, h: Here = { rain: f0.rain, fog: f0.fog, wind: f0.wind, storm: f0.storm, dark: f0.dark, dust: f0.dust || 0 };
    for (let i = 1; i < this.bands.length; i++) { const f = this.kind(this.bands[i].k), d = this.ahead(this.bands[i], x, y); if (!f || d > 800) continue; const worse = f.wind > h.wind + .6;
      h.dark = f.dark > h.dark ? mix(h.dark, f.dark, d, 480, 0) : mix(h.dark, f.dark, d, 40, -340); h.storm = f.storm > h.storm ? mix(h.storm, f.storm, d, 700, -40) : mix(h.storm, f.storm, d, 60, -240);
      h.rain = mix(h.rain, f.rain, d, 12, -16); h.fog = mix(h.fog, f.fog, d, 60, -60); h.dust = mix(h.dust, f.dust || 0, d, 50, -30); const calm = worse ? mix(0, .45, d, 330, 200) * mix(1, 0, d, 120, 80) : 0; h.wind = mix(h.wind, f.wind, d, 110, 40) * (1 - calm) * (worse ? 1 + .3 * mix(0, 1, d, 90, 40) * mix(1, 0, d, 0, -90) : 1); }
    if (this.climate.wind !== undefined) h.wind *= this.climate.wind; return h;
  }
  /** the edge nearest to a place, if it is close enough to be in the picture */
  edge(x: number, y: number, r = 80): { b: Band; d: number; from: Front; to: Front } | null { let best = null as any; for (let i = 1; i < this.bands.length; i++) { const d = this.ahead(this.bands[i], x, y); if (Math.abs(d) < r && (!best || Math.abs(d) < Math.abs(best.d))) best = { b: this.bands[i], d, from: this.kind(this.bands[i - 1].k), to: this.kind(this.bands[i].k) }; } return best; }
}
/** cold of the season and the hour, 0 to 1 */
export function chill(c: Climate, day: number, hour: number) { const [a, b] = c.cold || [0, 0], y = yearAt(c, day, hour); return a + (b - a) * (.5 + .5 * Math.cos(y * Math.PI * 2)) + (c.night || 0) * (.5 + .5 * Math.cos((hour - 2) / 12 * Math.PI)); }
/** where in the year it is: 0 midwinter, .25 spring, .5 midsummer, .75 autumn */
export const yearAt = (c: Climate, day: number, hour: number) => ((c.start ?? .5) + (c.year ? (day - 1 + hour / 24) / c.year : 0)) % 1;
