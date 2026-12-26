// The table of surfaces and the noise they wear by, without a page: node tests/run.cjs surfaces
import { SURFACES } from '../../game/art';
import { texPixel } from '../../src/tex';
import { FREE, KINDS, SKINS, pieceAt, skinOf, skinSheet, swaps, texelOf, wearSheet } from '../../src/patina/skins';

let bad = 0; const ok = (c: boolean, what: string) => { if (!c) { bad++; console.log('FAIL ' + what); } else console.log('ok   ' + what); };
const name = (i: number) => SURFACES[i][0], like = (i: number) => SURFACES[i][2] || SURFACES[i][0], lum = (n: number, x: number, y: number) => { const c = texPixel(n, x & 31, y & 31); return c[0] * 0.3 + c[1] * 0.5 + c[2] * 0.2; };
ok(!SURFACES.filter((_, i) => !SKINS[name(i)] && !SKINS[like(i)]).length, 'every surface in game/art.ts has a skin ' + SURFACES.filter((_, i) => !SKINS[name(i)] && !SKINS[like(i)]).map((s) => s[0]));
ok(Object.values(SKINS).every((s) => s.depth >= 0 && s.depth <= 3 && KINDS.includes(s.kind) && s.moss >= 0 && s.moss <= 1), 'all numbers of the table are in their range');
// Pieces trade places only when the picture allows it: gaps have to fall on gaps, or there are seams across the wall
const seams: string[] = []; let tried = 0;
SURFACES.forEach((_, n) => {
  const s = skinOf(name(n), like(n)); if (!swaps(name(n), like(n), s) || s.cut![2] === FREE) return; const [h, w, , R] = s.cut!; tried++; let off = 0, all = 0;
  // where a piece has a gap in most of the picture's pieces, every piece has to have one
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { let gaps = 0, k = 0; for (let l = 0; l < 32 / h; l++) for (let c = 0; c < 32 / w; c++) { const [x, y] = texelOf(s.cut!, l, c, u, v); gaps += +(lum(n, x, y) < 0.685); k++; } all++; if (gaps > k * 0.12 && gaps < k * 0.88) off++; }
  if (off > all * 0.04) seams.push(`${name(n)} ${off}/${all}`); void R;
});
ok(tried > 9 && !seams.length, `the pieces of ${tried} surfaces can trade places without a seam ${seams}`);
{ const c = SKINS.brick.cut!, n = SURFACES.findIndex((s) => s[0] === 'brick'); let wrong = 0; for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const p = pieceAt(c, x, y), [a, b] = texelOf(c, p.line % 8, p.col % 4, p.u, p.v); if (Math.abs(lum(n, a, b) - lum(n, x, y)) > 1e-9) wrong++; } ok(!wrong, 'a piece put back in its own place gives the picture as it was ' + wrong); }
{ const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]), t = performance.now(), W = wearSheet(), ms = performance.now() - t; ok(same(W, wearSheet()), 'the wear is the same every time');
  const share = (k: number, f: (v: number) => boolean) => { let n = 0; for (let i = k; i < W.length; i += 4) n += +f(W[i]); return n / 65536; }; ok([0, 1, 2].every((k) => Math.abs(share(k, (v) => v >= 205) - 0.2) < 0.02), 'patches, clusters and streaks are spread evenly'); const cr = share(3, (v) => v > 0); ok(cr > 0.01 && cr < 0.12, 'cracks are thin and few ' + cr.toFixed(3)); console.log(`     made in ${ms.toFixed(0)} ms`);
  let d = 0; for (let y = 0; y < 256; y++) d += Math.abs(W[y * 1024] - W[y * 1024 + 255 * 4]); ok(d / 256 < 24, 'the wear goes on without a seam ' + (d / 256).toFixed(1)); }
{ const S = SURFACES.map((s) => [s[0], s[2] || s[0]] as [string, string]), a = skinSheet(S), b = skinSheet(S, { brick: { depth: 3, kind: 'none' } }), c = skinSheet(S, undefined, new Set([S.findIndex((s) => s[0] === 'brick')])), k = S.findIndex((s) => s[0] === 'brick') * 4; ok(b[k] === 255 && b[k + 2] === 0 && a[k] < 255, 'a game can change a surface'); ok(a[2048 + k] === 4 && c[2048 + k] === 0, 'a painted picture is not cut into pieces'); }
if (bad) process.exit(1);
