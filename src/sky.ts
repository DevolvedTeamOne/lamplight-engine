// Sun, moon and sky: what the open air looks like at any hour and in any weather. Data and plain functions, so a game can give its world another sky.
import { clamp, ease, lerp, lerp3 } from './util';

/** One hour of the day: the sun's colour (above 1 is fine) and the light the whole sky gives. */
export interface SkyKey { h: number; sun: number[]; sky: number[] }
/** The day of this world. A game may replace the list or change single entries before boot(): the first must be at 0 and the last at 24. The sun's colour has to be black at `rise` and `set`, where sun and moon change over. */
export const SKY = {
  rise: 5.7, set: 19.2,
  keys: [
    { h: 0, sun: [0, 0, 0], sky: [.145, .18, .335] }, { h: 5, sun: [0, 0, 0], sky: [.155, .185, .35] }, { h: 5.7, sun: [0, 0, 0], sky: [.26, .235, .47] },
    { h: 6.4, sun: [1.35, .54, .34], sky: [.42, .35, .55] }, { h: 7.5, sun: [1.95, 1.1, .6], sky: [.43, .43, .62] }, { h: 9.5, sun: [2.05, 1.62, 1.08], sky: [.38, .45, .64] },
    { h: 13, sun: [1.9, 1.66, 1.3], sky: [.38, .46, .66] }, { h: 16, sun: [2.15, 1.5, .84], sky: [.42, .46, .65] }, { h: 17.3, sun: [2.3, 1.12, .44], sky: [.50, .47, .62] },
    { h: 18.2, sun: [1.8, .56, .28], sky: [.52, .455, .60] }, { h: 18.8, sun: [.55, .16, .18], sky: [.44, .40, .57] }, { h: 19.2, sun: [0, 0, 0], sky: [.335, .335, .53] },
    { h: 20.2, sun: [0, 0, 0], sky: [.165, .195, .38] }, { h: 24, sun: [0, 0, 0], sky: [.145, .18, .335] },
  ] as SkyKey[],
  /** moonlight on a night with a full moon, and how many days it takes from one full moon to the next */ moon: [.30, .40, .70], month: 28,
  /** where the sun stands: degrees round the world (0 shines along the x axis, 90 along the y axis) at sunrise and sunset, and its lowest and highest angle */ from: -20, to: 108, low: 11, high: 60,
};

/** What the weather does to the light. Everything 0 to 1. */
export interface Overcast { /** how thick the clouds are */ over?: number; rain?: number; fog?: number; storm?: number; snow?: number; /** snow that lies: white ground throws light back */ cover?: number }
export interface Sky {
  /** where the light comes from, and its colour */ d: number[]; c: number[]; /** light from the whole sky, from above, and thrown back by the ground */ a: number[]; up: number[]; ground: number[];
  /** 0.6 crisp shadows, 4 none to speak of */ size: number; /** 1 while the sun is up, 0 at night */ day: number; /** factors on the dark and the bright parts of the picture */ tone: { lo: number[]; hi: number[] }; /** strength of the glow round bright things */ glow: number; /** how far the eyes open while the sun is low, so that evening is never darker than the night with its lamps */ expo: number;
}
const RAD = Math.PI / 180, lum = (v: number[]) => v[0] * .3 + v[1] * .55 + v[2] * .15, times = (v: number[], k: number[]) => v.map((q, i) => q * k[i]);
const from = (az: number, el: number) => [Math.cos(az * RAD) * Math.cos(el * RAD), Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD)];
/** How much of the moon is lit, 0.15 to 1. The first night of a game has a nearly full one. */
export const moonOf = (day: number) => .575 + .425 * Math.cos((day - 1) / SKY.month * Math.PI * 2);

/** The light under the open sky. Sun and moon stand still for a game minute at a time, so that their shadows need not be drawn anew in every frame. */
export function sky(h: number, w: Overcast = {}, day = 0): Sky {
  const K = SKY.keys; let i = 0; while (i < K.length - 2 && h >= K[i + 1].h) i++; const A = K[i], B = K[i + 1], k = clamp((h - A.h) / (B.h - A.h)); let c = lerp3(A.sun, B.sun, k), a = lerp3(A.sky, B.sky, k);
  const at = Math.floor(h * 60) / 60, up = h >= SKY.rise && h < SKY.set; let d: number[], low = 0, open = 1;
  if (up) { const t = (at - SKY.rise) / (SKY.set - SKY.rise), el = SKY.low + (SKY.high - SKY.low) * Math.sin(Math.PI * t) ** 1.3; d = from(lerp(SKY.from, SKY.to, t ** .8), el); low = clamp((36 - el) / 24); open = ease((44 - el) / 22); }
  else { const night = 24 - SKY.set + SKY.rise, t = ((at < SKY.rise ? at + 24 : at) - SKY.set) / night, full = moonOf(h < SKY.rise ? day - 1 : day); d = from(lerp(168, 112, t), 40 + 16 * Math.sin(Math.PI * t)); const k = ease(t * 9) * ease((1 - t) * 9) * (.55 + .5 * full); c = SKY.moon.map(v => v * k); a = a.map(v => v * (.9 + .12 * full)); }
  // clouds take the sun away and hand part of it back as soft grey light from everywhere
  const o = clamp(w.over ?? 0), rain = clamp(w.rain ?? 0), fog = clamp(w.fog ?? 0), storm = clamp(w.storm ?? 0), veil = 1 - (1 - o) ** 1.7 * (1 - fog * .72), L = lum(a), warm = up ? low * (1 - o) : 0;
  const soft = lum(c) * veil * (up ? .17 : .1), grey = [L * .9 + soft * .92, L + soft, L * 1.16 + soft * 1.1]; a = lerp3(a, grey, up ? veil * .85 : veil * .95); if (fog > .02) a = a.map((v, i) => v * (1 + fog * [.1, .09, .05][i]) + c[i] * fog * .05);
  a = a.map((v, i) => v * (1 - storm * [.3, .25, .2][i]) * (1 - rain * [.32, .27, .2][i])); c = c.map(v => v * (1 - veil * .94)); if (!up) c = lerp3(c, c.map(() => lum(c)), veil * .7); if (w.snow) a = a.map((v, i) => v * (1 + w.snow! * [.1, .13, .18][i]));
  const dayK = up ? clamp((lum(c) + L * .6) * 1.1) : 0, nt = up ? 0 : ease(Math.min(h < SKY.rise ? SKY.rise - h : h - SKY.set, 1));
  const lo = [1 - warm * .05 - nt * .06 * (1 - veil * .7) - storm * .06, 1 - warm * .06 - nt * .02, 1 + warm * .10 + nt * .10 * (1 - veil * .8) + storm * .02], hi = [1 + warm * .07 + nt * .02 - veil * .02, 1, 1 - warm * .10 - nt * .03 + veil * .03];
  return { d, c, a, expo: 1 + .3 * open * (1 - nt), up: times(a, lerp3([1.02, 1.06, 1.16], [1.05, 1.06, 1.07], veil)), ground: a.map((v, i) => (v * .5 + c[i] * d[2] * .24) * lerp([.94, .92, .74][i], 1.75, clamp(w.cover ?? 0))), size: up ? lerp(lerp(1.5, .7, 1 - low), 4.5, veil) : lerp(1.6, 4.5, veil), day: dayK, tone: { lo, hi }, glow: lerp(1, 1.12, nt) * (1 - (up ? .15 * (1 - low) * (1 - o) : 0)) * (1 + fog * .4 + rain * .12) };
}

/** Light that is simply there inside a house: what the sky sends in by day, a lamp's worth by night, next to nothing when the power is out. */
export function indoors(s: Sky, night: number, power: boolean) { const by = s.a.map((v, i) => v * [.52, .5, .5][i] + s.c[i] * .045), dark = power ? [.105, .095, .115] : [.06, .066, .11]; return lerp3(by, dark, night); }
