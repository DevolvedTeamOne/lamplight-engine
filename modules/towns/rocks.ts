// Natural rock out of layers: every layer is a slab with its corners taken off, a little beside the one below, and what sticks out carries grass or snow.
import { def, type PDef } from '../../src/props';
import { hash } from '../../src/util';

/** width, depth, height, and how far the layer is moved from the middle: metres, the lowest first. A first layer of at most half a metre looks solid when the picture is cut open around the player */
export type Slab = [w: number, d: number, h: number, x: number, y: number];
/** Adds a prop of rock. `stone` are the colours its layers take in turn, `top` and `surf` what grows on the ledges, or '' for bare rock. `seed` changes the small things only */
export function rock(k: string, hw: number, hd: number, slabs: Slab[], stone: string[], top = '', surf = 'grass', seed = 0, o: Partial<PDef> = {}) {
  const out: string[] = [], put = (x: number, y: number, z: number, w: number, d: number, h: number, c: string, t: string) => out.push(`${[x, y, z, w, d, h].map((v) => +v.toFixed(3)).join(' ')} ${c} ${t}`), r = (i: number, n: number) => hash(i, n, seed + 311); let z = 0;
  slabs.forEach(([w, d, h, x, y], i) => {
    const c = stone[(i + seed) % stone.length], c2 = stone[(i + seed + 1) % stone.length], a = 0.6 + r(i, 1) * 0.16, b = 0.6 + r(i, 2) * 0.16, low = h * (0.72 + r(i, 3) * 0.2);
    // two slabs across each other: no square corners from any side, and the second one ends lower
    put(x, y, z, w, d * a, h, c, 'asphalt2'); put(x + (r(i, 4) - 0.5) * w * 0.12, y, z, w * b, d, i ? low : h, i ? c2 : c, 'asphalt2'); z += h;
    const n = slabs[i + 1]; if (!top || !n || r(i, 5) > 0.8) return; const s = r(i, 6) < 0.5 ? -1 : 1, e = s < 0 ? [x - w / 2, n[3] - n[0] / 2] : [n[3] + n[0] / 2, x + w / 2], l = e[1] - e[0]; if (l > 0.1) put((e[0] + e[1]) / 2, y, z, l * 0.92, d * a * (0.6 + r(i, 7) * 0.3), 0.06, top, surf); const f = y + d / 2 - (n[4] + n[1] / 2); if (f > 0.12) put(x + (r(i, 8) - 0.5) * w * 0.2, y + (d * a) / 2 - 0.1, z, w * b * 0.6, 0.2, 0.06, top, surf);
  });
  const l = slabs[slabs.length - 1]; if (top) put(l[3], l[4], z, l[0] * 0.8, l[1] * 0.55, 0.06, top, surf); def(k, hw, hd, z, out.join(', '), o);
}
