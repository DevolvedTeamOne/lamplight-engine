// What everything leaves behind. Prints, tire marks and litter go to world.mark, so they stay for the whole game and can be followed.
import type { Game } from './game'; import { SOFT, DEEP } from './tex'; import { R, hyp } from './util';
const PAW = new Set(['dog', 'fox', 'coyote', 'wolf', 'bear', 'cat', 'raccoon']), HOOF = new Set(['deer', 'buck', 'cow', 'horse', 'goat']);
const S: any = { x: 0, y: 0, vx: 0, vy: 0, red: 0 };
export function traces(g: Game) {
  if (g.ground) return; // modules/ground does it
  const p = g.player, w = g.world, at = (x: number, y: number) => w.indoor(x, y) ? -1 : w.material(Math.floor(x), Math.floor(y));
  const v = p.vehicle; if (v) { const q = hyp(p.x - S.vx, p.y - S.vy); if (q > 1.5) { if (q < 9 && !v.fly && Math.abs(v.speed) > 1 && SOFT.has(at(p.x, p.y))) w.mark('tiretracks', p.x, p.y, v.kind === 'car' ? 1.9 : .8, p.a + Math.PI / 2 + .12); S.vx = p.x; S.vy = p.y; } S.x = p.x; S.y = p.y; return; }
  const q = hyp(p.x - S.x, p.y - S.y); if (q > 1.05) { const m = at(p.x, p.y), a = Math.atan2(p.y - S.y, p.x - S.x) + Math.PI / 2; if (q < 4) { if (w.marksNear(p.x, p.y, .6).some(k => k.k === 'redpool')) S.red = 6; if (S.red > 0 && !DEEP.has(m)) { S.red--; w.mark('redfootprints', p.x, p.y, .6, a); } else if (DEEP.has(m)) w.mark('boottracks', p.x, p.y, .62, a); } S.x = p.x; S.y = p.y; }
  for (const b of g.animals) { if (b.dead || b.z > .3 || Math.abs(b.x - p.x) > 45 || Math.abs(b.y - p.y) > 45) continue; const k = PAW.has(b.kind) ? 'pawtracks' : HOOF.has(b.kind) ? 'hooftracks' : ''; if (!k) continue; const d = b.trX === undefined ? 99 : hyp(b.x - b.trX, b.y - b.trY); if (d > 2.6) { if (d < 12 && R.ch(DEEP.has(at(b.x, b.y)) ? .9 : .35) && SOFT.has(at(b.x, b.y))) w.mark(k, b.x, b.y, .8, b.a + Math.PI / 2); b.trX = b.x; b.trY = b.y; } }
}
