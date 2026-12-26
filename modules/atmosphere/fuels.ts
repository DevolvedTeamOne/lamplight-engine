// What burns, and how it looks: plain data. A fire says what feeds it with `.fuel`, a blast with `{ fuel }`; a game changes these or adds its own in g.atmos.fires.fuels.
export type RGB = [number, number, number];
/** the look of a blast. 1 is the usual amount of each, 0 none of it */
export interface Boom { /** how much fire, and how long it burns */ ball: number; /** dark smoke round it */ soot: number; sparks: number; dust: number; /** the flash at the start */ white: number; /** how long smoke goes on rising from the place */ column: number }
export interface Fuel {
  /** the flame from its heart to its rim; above 1 it glows */ hot: RGB; mid: RGB; edge: RGB; /** the light it throws */ light: RGB;
  /** height and width of the tongues, and how nervously they flicker */ tall: number; wide: number; lick: number;
  /** how many dark puffs it sends up, and their colour */ soot: number; sootC: string; embers: number; /** how much it thickens the air */ smoke: number; boom: Boom;
}
const f = (hot: RGB, mid: RGB, edge: RGB, light: RGB, [tall, wide, lick]: RGB, soot: number, sootC: string, embers: number, smoke: number, [ball, dark, sparks, dust, white, column]: number[]): Fuel => ({ hot, mid, edge, light, tall, wide, lick, soot, sootC, embers, smoke, boom: { ball, soot: dark, sparks, dust, white, column } });
/** the first is what a fire without a fuel gets: the look it always had */
export const FUELS: Record<string, Fuel> = {
  plain: f([1.22, .80, .20], [1.12, .43, .07], [.80, .19, .04], [1, .42, .12], [1, 1, 1], 1, '#2e2a36', 1, 1, [1, 1, 1, 1, 1, 1]),
  /** logs, crates, furniture: amber, many sparks, grey smoke */ wood: f([1.28, .88, .30], [1.16, .50, .10], [.74, .20, .05], [1, .48, .16], [1, .95, 1], .9, '#6d6874', 2.4, 1, [.6, .9, 2.6, 1, .5, .9]),
  /** a tall orange flame under black smoke */ petrol: f([1.30, .74, .14], [1.16, .33, .04], [.62, .10, .04], [1, .38, .09], [1.55, 1.15, 1.2], 1.7, '#1f1b27', .5, 1.5, [1.4, 1.5, .8, 1, .8, 1.6]),
  /** low, wide and dark red, and more smoke than fire */ oil: f([1.12, .52, .10], [.88, .20, .04], [.40, .06, .05], [1, .30, .07], [.66, 1.45, .8], 2.6, '#19161f', .3, 2, [1.1, 2.3, .5, 1, .5, 2.2]),
  /** a short blue flame, a white crack, hardly any smoke */ gas: f([1.05, 1.22, 1.38], [.30, .66, 1.32], [.10, .20, .82], [.48, .68, 1], [.95, .8, 1.8], 0, '#8d93a6', 0, .15, [1.1, 0, .9, 1.4, 1.8, .12]),
  /** quick, low and yellow, pale smoke */ grass: f([1.30, 1.05, .34], [1.18, .66, .10], [.70, .32, .05], [1, .58, .18], [.62, 1.1, 1.5], .8, '#a39c90', 1.8, .8, [.6, .9, 1.4, 1.4, .3, .4]),
  /** a sullen flame that smoulders: more grey smoke than light */ cloth: f([1.20, .64, .30], [.98, .30, .14], [.46, .10, .12], [1, .40, .20], [.7, 1.05, .7], 1.6, '#8b8592', .8, 1.6, [.5, 1.6, .8, .8, .3, 1.1]),
  /** a bright flame with green in it, oily black smoke */ plastic: f([1.32, 1.06, .52], [1.14, .50, .16], [.26, .46, .16], [1, .52, .22], [1.05, .85, 1.1], 2, '#231f2b', .2, 1.8, [.9, 1.8, .6, .8, .6, 1.4]),
  /** green, with sick yellow smoke */ chemical: f([1.02, 1.36, .56], [.26, 1.06, .34], [.05, .42, .30], [.34, 1, .42], [1.4, .9, 1.3], 1.2, '#7c8450', .6, 1.4, [1.1, 1.2, 1.2, .8, 1, 1.1]),
  /** a short circuit: violet and white, all sparks */ power: f([1.34, 1.22, 1.42], [.72, .56, 1.36], [.28, .16, .74], [.66, .58, 1], [.8, .7, 2.2], .5, '#4a4656', 1.6, .5, [.5, .6, 3.4, .7, 1.7, .4]),
};
/** what the graphics card has room for */ export const PALETTE = 16;
/** a game's own fuels over the ones above; each may leave things out, those come from the fuel of the same name or from plain */
export interface Fires {
  /** everything as it was before fuels, for a comparison or a game that wants it so */ plain?: boolean;
  /** the ring of air that races out of a blast */ front?: boolean; /** smoke and embers that stay for a while */ columns?: boolean; /** smoke that pours out of doors and windows */ vents?: boolean; /** smoke hides everybody from everybody, not only from the player */ sight?: boolean; /** fire lights the smoke round it */ glow?: boolean;
  fuels?: Record<string, Partial<Omit<Fuel, 'boom'>> & { boom?: Partial<Boom> }>;
}
/** the list in use, with a number for each so that the graphics card can find its colours */
export class Fuels {
  list: Fuel[] = []; names: string[] = []; at = new Map<string, number>(); /** hot, mid, edge, light for each */ pal = new Float32Array(PALETTE * 9); /** goes up when the colours change */ ver = 0;
  constructor(own?: Fires['fuels']) { this.set(own); }
  set(own: Fires['fuels'] = {}) {
    this.names = [...new Set([...Object.keys(FUELS), ...Object.keys(own)])].slice(0, PALETTE); this.at = new Map(this.names.map((n, i) => [n, i]));
    this.list = this.names.map((n) => { const a = FUELS[n] || FUELS.plain, b = own[n] || {}; return { ...a, ...b, boom: { ...a.boom, ...b.boom } } as Fuel; }); this.list.forEach((q, i) => this.pal.set([...q.hot, ...q.mid, ...q.edge], i * 9)); this.ver++;
  }
  /** its number, 0 (plain) for one nobody knows */ id(n?: string) { return (n && this.at.get(n)) || 0; }
  /** what a fire on the ground burns: what it says itself, dry grass for a fire that runs over the land */ of(q: { fuel?: string; wild?: any }) { return this.id(q.fuel || (q.wild ? 'grass' : undefined)); }
}
