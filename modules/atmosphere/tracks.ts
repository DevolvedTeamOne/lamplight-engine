// What presses into lying snow and ash: feet, wheels, fires, blasts. One byte per 12.5 cm in a 64 m square that wraps round the player: see
// Sheet in src/press.ts. Ground that remembers (modules/ground) sets `back` and stamps old prints again when their place comes into range.
import { Sheet } from '../../src/press';
export const TN = 512, TS = .125, TILE = 64, TT = TN / TILE;
export class Tracks extends Sheet {
  band = 0; acc = 0; owe = 0; sub = 0;
  constructor() { super(TN, TS); }
  /** fresh fall covers old tracks: `rate` is depth per second. One strip at a time, so no frame pays for all of it */
  fill(dt: number, rate: number) { this.owe += rate * dt * 255; if ((this.acc += dt) < .5) return; this.acc = 0; if (this.band === 0) { this.sub = Math.floor(this.owe); this.owe -= this.sub; } if (this.sub > 0) for (let n = this.band * TILE * TN, e = n + TILE * TN; n < e; n++) { const v = this.d[n]; if (v) { this.d[n] = v > this.sub ? v - this.sub : 0; this.tile[this.band * TT + ((n & (TN - 1)) / TILE | 0)] = 1; } } this.band = (this.band + 1) % TT; }
}
