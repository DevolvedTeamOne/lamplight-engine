// Smoke finds the way out: what hangs in a room pours through the open door and the broken window. Works on the same grid play reads, so a room really empties.
import { FN, LEAK, type Air, type Field } from './field';
/** how far the draught of an opening reaches, in metres */ const DEEP = 3;
/** one metre of open edge. a and b are the squares on both sides, in pairs: the first two touch the edge, the next two lie behind them, and so on. inA and inB: 1 when that side is a room */
export interface Opening { x: number; y: number; nx: number; ny: number; a: number[]; b: number[]; leak: number; inA: number; inB: number }
/** where smoke comes out this moment: the middle of the edge, the way it goes, how much */ export interface Pour { x: number; y: number; nx: number; ny: number; q: number }
/** doors that stand open, broken windows, archways: every edge that lets air through and has a room on at least one side */
export function openings(f: Field, w: Air): Opening[] {
  const L: Opening[] = [], I = f.ind, /** squares a metre: one when seen from far away, see Field.focus */ per = f.fs < 1 ? 2 : 1, put = (x: number, y: number, nx: number, n: number, step: number, side: number, leak: number) => {
    const wall = nx ? f.px : f.py, o: Opening = { x, y, nx, ny: 1 - nx, a: [], b: [], leak, inA: I[n - step], inB: I[n] };
    for (let k = 0; k < per; k++) for (let d = 0; d < DEEP * per; d++) { const b = n + k * side + d * step, a = b - (2 * d + 1) * step; if (a < FN || b >= FN * (FN - 1) || I[a] !== o.inA || I[b] !== o.inB || d && (wall[a + step] < .5 || wall[b] < .5)) break; o.a.push(a); o.b.push(b); } if (o.a.length) L.push(o);
  };
  for (let j = 2; j < FN - 2; j += per) for (let i = 2; i < FN - 2; i += per) {
    const n = j * FN + i; if (!I[n] && !I[n - 1] && !I[n - FN]) continue; const X = f.ox + i / per, Y = f.oy + j / per, k = w.idx(X, Y); if (k < 0) continue; const wn = w.wn[k], ww = w.ww[k];
    if (wn && (LEAK[wn] ?? 1) >= .5 && (I[n] || I[n - FN])) put(X + .5, Y, 0, n, FN, 1, LEAK[wn] ?? 1); if (ww && (LEAK[ww] ?? 1) >= .5 && (I[n] || I[n - 1])) put(X, Y + .5, 1, n, 1, FN, LEAK[ww] ?? 1);
  } return L;
}
/** moves smoke through them, from thick to thin, never more than half the difference. What goes in comes out: the sum stays the same */
export function vent(f: Field, list: Opening[], dt: number, thin = .06): Pour[] {
  const S = f.smoke, out: Pour[] = []; for (const o of list) {
    let q = 0, thick = 0; const n = o.a.length, k = Math.min(.5, o.leak * 5 * dt); for (let i = 0; i < n; i++) { const a = o.a[i], b = o.b[i], d = S[a] - S[b]; if (d < .01 && d > -.01) continue; const m = d * k; S[a] -= m; S[b] += m; q += m; if (S[a] > thick) thick = S[a]; if (S[b] > thick) thick = S[b]; }
    if (!q) continue; f.dirty = true; const to = q > 0 ? 1 : -1; if ((q > 0 ? !o.inB : !o.inA) && thick > thin) out.push({ x: o.x, y: o.y, nx: o.nx * to, ny: o.ny * to, q: thick });
  } return out;
}
