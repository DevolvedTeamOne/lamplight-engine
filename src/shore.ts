// How far it is to the nearest bank, for every tile of water. Deep water, waves and the look of the shallows all follow from it.
import { T } from './tex';
import type { Cell } from './api';
const C = 64, /** metres that are looked at beyond a cell */ PAD = 16, W = C + PAD * 2, FAR = 31;
const known = new WeakMap<Cell, Uint8Array>();
/** whether a cell has been worked out already */ export const hasShore = (c: Cell) => known.has(c);
/** Half metres to the bank for each tile of a cell, at most 31; 0 is land. Each cell is worked out once. */
export function shoreOf(c: Cell, cell: (ci: number, cj: number) => Cell): Uint8Array {
  const old = known.get(c); if (old) return old; const out = new Uint8Array(C * C); known.set(c, out); let any = false; for (let i = 0; i < C * C && !any; i++) any = c.mat[i] === T.water; if (!any) return out;
  const near: (Cell | null)[] = []; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) near.push(i || j ? cell(c.ci + i, c.cj + j) : c);
  /* open water as far as this looks */ if (near.every((q) => !q || (q.mat as ArrayLike<number> as Uint8Array).every((m) => m === T.water))) return out.fill(FAR);
  /* one more row and column on every side, so that nobody has to ask whether a neighbor exists */ const V = W + 2, S = Math.SQRT2, d = new Float32Array(V * V).fill(99);
  for (let y = 0; y < W; y++) { const Y = y - PAD, j = Y < 0 ? 0 : Y < C ? 1 : 2, r = ((Y + C) % C) * C; for (let i = 0; i < 3; i++) { const m = near[j * 3 + i]!.mat, a = i === 0 ? 0 : i === 1 ? PAD : PAD + C, b = i === 0 ? PAD : i === 1 ? PAD + C : W, o = r - PAD + (1 - i) * C, k = (y + 1) * V + 1; for (let x = a; x < b; x++) if (m[o + x] !== T.water) d[k + x] = 0; } }
  // two sweeps, there and back, are enough for a distance that nobody measures with a ruler
  for (let y = 1; y <= W; y++) for (let k = y * V + 1, e = k + W; k < e; k++) { let v = d[k]; if (!v) continue; let q = d[k - 1] + 1; if (q < v) v = q; q = d[k - V] + 1; if (q < v) v = q; q = d[k - V - 1] + S; if (q < v) v = q; q = d[k - V + 1] + S; if (q < v) v = q; d[k] = v; }
  for (let y = W; y > 0; y--) for (let k = y * V + W, e = y * V; k > e; k--) { let v = d[k]; if (!v) continue; let q = d[k + 1] + 1; if (q < v) v = q; q = d[k + V] + 1; if (q < v) v = q; q = d[k + V + 1] + S; if (q < v) v = q; q = d[k + V - 1] + S; if (q < v) v = q; d[k] = v; }
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const q = d[(y + PAD + 1) * V + x + PAD + 1]; if (q) out[y * C + x] = Math.min(FAR, Math.max(1, Math.round((q - 0.5) * 2))); }
  return out;
}
