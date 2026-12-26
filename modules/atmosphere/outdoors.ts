// What living things do about the weather: people put umbrellas up, animals go under trees, birds and strays run from thunder.
import { clamp, damp, hash, hyp, yawFrame } from '../../src/util';
const CLOTH = ['#a3342f', '#2f4f7a', '#2b2b33', '#d9a62e', '#3d6b4a', '#7a3f6b', '#c9c2b0', '#2f7a78'], idOf = (o: any) => { let h = 7; for (const c of String(o.pid ?? o.id)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
/** may this person hold an umbrella at all? Guards, fighters and people with something in their hands do not */
const free = (o: any) => !o.dead && !o.fi && !o.hostile && !o.weapon && !o.riding && !o.hidden && o.mode !== 'flee' && o.mode !== 'work' && o.mode !== 'sit' && o.umbrella !== false;
/** what somebody wears where the looks module dresses them. It gives them an umbrella in the hand, so they get none from here */
const dressed = (g: any, o: any): { umbrella?: string } | null => { const l = g.looks?.seen?.(o); return l?.fig ? l : null; };
export class Outdoors {
  private t = 0;
  update(g: any, a: any, dt: number) {
    const W = g.weather, wet = (W.rain || 0) + (W.snow || 0) * .6, w = g.world, share = a.climate.umbrellas ?? .55;
    for (const o of g.people) { if (dressed(g, o)) { o.umb = dressed(g, o)!.umbrella ? 1 : 0; continue; } const want = wet > .18 && W.wind < 3.6 && free(o) && (o.umbrella || hash(idOf(o), 3, 11) < share) && !w.indoor(o.x, o.y); o.umb = damp(o.umb || 0, want ? 1 : 0, 5, dt); }
    if ((this.t -= dt) > 0) return; this.t = 1.3; if (W.rain < .45 && a.w.dust < .5) return;
    // out of the rain: every calm animal looks for the nearest tree. One that thinks for itself (`wit`, see modules/creatures) is left to it
    for (const q of g.animals) { if (q.dead || q.ally || q.wit || q.flee > 0 || q.mad > 0 || q.z > .2 || q.keep || hash(q.id, 5, 2) > .8) continue; let b: any = null, bd = 16; for (const t of w.trees) { if (t.k === 'bush' || t.k === 'corn' || t.k === 'reed' || t.k === 'dead') continue; const d = hyp(t.x - q.x, t.y - q.y); if (d < bd) { bd = d; b = t; } } if (!b) continue; if (bd > 1.9) { const s = hash(q.id, 9) * 6.28; q.tx = b.x + Math.cos(s) * 1.3; q.ty = b.y + Math.sin(s) * 1.3; q.wk = 1.6; } else q.wk = 0; q.wT = 3; }
  }
  /** lightning close by: whatever is easily scared runs from it */
  crack(g: any, x: number, y: number) { for (const q of g.animals) if (!q.dead && !q.ally && !q.wit && !q.keep && hyp(q.x - x, q.y - y) < 34) { q.flee = 3; q.fx = x; q.fy = y; } }
  draw(g: any, a: any) {
    const P = g.fx.parts, wx = a.w.windX, wy = a.w.windY, l = Math.min(.42, Math.hypot(wx, wy) * .12), n = Math.hypot(wx, wy) || 1, snow = g.weather.snow || 0;
    for (const o of g.people) { const k = o.umb || 0; if (k < .04 || dressed(g, o) || !(o.vis > .05) || o.dead) continue; const c = CLOTH[Math.abs(idOf(o)) % CLOTH.length], F = yawFrame(o.x + Math.cos(o.a + 1.1) * .2, o.y + Math.sin(o.a + 1.1) * .2, 0, 0), sw = Math.sin(g.t * 5 + o.x) * .03 * n, h = (o.look?.height || 1) * 2.05, dx = -wx / n * l + sw, dy = -wy / n * l - sw, open = .12 + 1.12 * k;
      P.reset(); P.dissolve = clamp(1 - o.vis); P.lift = o.ground || 0; P.limb(F, [0, 0, 1.02], [dx, dy, h + .24], .03, .03, '#2a2a30'); P.cone(F, dx, dy, h + .16, open, .36 + (1 - k) * .5, snow > .2 ? '#cfd8e4' : c); P.cyl(F, dx, dy, h - .03, open * 1.01, .05, c); P.ball(F, dx, dy, h + .35, .05, .05, .09, '#2a2a30'); P.reset(); P.lift = 0; }
  }
}
