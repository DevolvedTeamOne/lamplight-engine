// How bodies pass from pose to pose, swing, climb, limp and show what they feel, without a browser. Run: npm test -- motion
import { Bus } from '../../src/game';
import type { Look } from '../../src/api';
import { CUTS, HAIR as CUTTINGS, LEGS } from '../../src/wear';
import { FACES, mien } from '../../src/faces';
import { Parts } from '../../src/parts';
import { POSES } from '../../src/poses';
import { bones, human, moving, type Pose } from '../../src/rig';
import { yawFrame } from '../../src/util';
import { Blend, FADE, SNAP } from './blend';
import { motion } from './index';
import { along, climb, moodOf, OVER, rise, wounded } from './moods';
import { CLOTH, hang, swing } from './swing';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const DT = 1 / 60, F = () => yawFrame(0, 0, 0, 0), L: Look = { skin: '#e0ae88', hair: '#3c2a20', hairStyle: 'long', top: '#40506e', topKind: 'coat', legs: '#34435a', shoes: '#2a2320', pack: '#6a4a30', bag: '#5a3a28', fig: {} }, plain: Look = { ...L, fig: undefined };
const parts = (l: Look, s: Pose, f = F()) => { const P = new Parts(); human(P, f, l, s); return P.buf.map((b, i) => Array.from(b.slice(0, P.n[i] * 20))).flat(); }, same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-5);
const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** a game with nothing in it but what the module asks for */
function stage(opts = {}, o: any = {}) {
  const who = { id: 3, pid: 'a', x: 0, y: 0, a: 0, vx: 0, vy: 0, hp: 100, hpMax: 100, hurtT: -99, mode: 'stand', ...o }, fence = { on: false };
  const g: any = { settings: { feel: 1, lively: 2 }, player: { x: 3, y: 0, a: 0, vx: 0, vy: 0, hp: 100, hpMax: 100, hurtT: -99, anim: { k: 'none', t: 0, d: 1 } }, people: [who], foes: [], bus: new Bus(), weather: { wind: 0 }, fx: { parts: { indoor: 0 } }, t: 0, edgeBetween: (_x: number, _y: number, x1: number) => (fence.on ? { x: Math.floor(Math.max(x1, 1)), y: 0, d: 'w' } : null), world: { edge: () => 6 }, person: (p: string) => (p === 'a' ? who : null) };
  const m = motion({ idle: false, ...opts }); m.init!(g); const draw = (s: Pose = {}) => { const f = yawFrame(who.x, who.y, 0, who.a), p: Pose = { who, ...s }; m.of(f, L, p); return { f, p, K: bones(f, L, p) }; }; const tick = (dt = DT) => { g.t += dt; m.update!(g, dt); }; return { g, m, who, draw, tick, fence };
}

{ // nobody asked, nothing changes
  const poses: Pose[] = [{}, { ph: 1, amp: 1, run: 1 }, { hr: [.4, -.2, 1.2], hl: [.4, .2, 1.2], wd: [1, 0, 0], crouch: .5 }], was = poses.map((s) => [parts(L, { ...s }), parts(plain, { ...s })]); const S = stage({ skip: () => true });
  poses.forEach((s, i) => { ok(same(parts(L, { ...s }), was[i][0]) && same(parts(plain, { ...s }), was[i][1]), 'pictures of nobody stay as they are ' + i); ok(same(parts(L, { ...s, who: S.who }), was[i][0]), 'somebody who is skipped stays as they are ' + i); });
  const Q = stage(); for (const [k, v] of [['lively', 0], ['feel', 0]] as const) { const old = Q.g.settings[k]; Q.g.settings[k] = v; Q.who.mode = 'flee'; ok(same(parts(L, { ...poses[2], who: Q.who }), was[2][0]), `${k} off is as before`); Q.g.settings[k] = old; } moving.of = null;
}
{ // hands go from pose to pose without a jump, and arrive
  for (const [a, b, name] of [[{}, { hr: [.12, -.42, 1.78] }, 'from the side to a wave'], [{ hr: [.12, -.42, 1.78] }, {}, 'and back'], [{ hr: [.5, -.1, 1.3], hl: [.5, .1, 1.3], wd: [1, 0, 0] }, { hr: [.24, -.3, .96], wd: [.42, .22, .82] }, 'from aiming to carrying']] as [Pose, Pose, string][]) {
    const B = new Blend(), hand = (s: Pose) => bones(F(), L, s).hand[1]; let last: number[] = [], most = 0, at = 0; for (let i = 0; i < 40; i++) { const s = { ...(i < 5 ? a : b) }; B.step(s, DT, i < 5 ? 'a' : 'b', 0, 0, 0, false); const h = hand(s); if (last.length) most = Math.max(most, gap(h, last)); last = h; if (gap(h, hand({ ...b })) > .002) at = (i - 4) * DT; }
    ok(most < .17, `${name}: no step longer than 17 cm, ${most.toFixed(3)}`); ok(at <= .25, `${name}: there after ${at.toFixed(2)} s`); }
  const B = new Blend(); B.step({}, DT, 0, 0, 0, 0, false); const s: Pose = { hr: [.6, 0, 1.3] }; for (let t = 0; t < SNAP; t += DT) B.step(Object.assign(s, { hr: [.6, 0, 1.3], hrK: undefined }), DT, 'blow', 0, 0, 0, true); ok(!s.hrK || s.hrK > .97, 'a blow is where it belongs after ' + SNAP + ' s');
  const own = { hr: [.4, 0, 1.1] }; const C = new Blend(); C.step({}, DT, 0, 0, 0, 0, false); C.step({ hr: own.hr }, DT, 1, 0, 0, 0, false); ok(own.hr[0] === .4 && own.hr[2] === 1.1, 'the pose somebody else keeps is not written to');
  const D = new Blend(), swingBy = (i: number): Pose => ({ hr: [.3 + Math.sin(i * .2) * .2, -.2, 1.2] }); let late = 0; for (let i = 0; i < 90; i++) { const s = swingBy(i), w = s.hr![0]; D.step(s, DT, 'x', 0, 0, 0, false); if (i > 15) late = Math.max(late, Math.abs(s.hr![0] - w)); } ok(late < 1e-6, 'a steady movement is not late');
  const E = new Blend(); E.step({}, DT, 0, 0, 0, 0, false); E.step({ crouch: 1 }, DT, 0, 0, 0, 0, false); const q: Pose = { crouch: 1 }; E.step(q, DT, 0, 0, 0, 0, false); ok(q.crouch! > 0 && q.crouch! < .5, 'a jump nobody gave a reason for is smoothed as well'); void FADE;
}
{ // feet stay where they are while a run begins: the way a foot moves back in the time it is down matches the way the body goes
  const B = new Blend(), perM = 2; for (let i = 0; i < 30; i++) { const run = i > 3 ? 1 : 0, st = .34 + run * .1, s: Pose = { run, gait: { st, on: st * perM / Math.PI, way: 0, lift: 1 } }; B.step(s, DT, 0, 0, 0, 0, false); ok(Math.abs(s.gait!.on - s.gait!.st * perM / Math.PI) < 1e-6, 'feet do not slide'); if (i === 5) ok(s.run! > 0 && s.run! < .6, 'a run comes in bit by bit'); }
}
{ // over the fence, through all the places in between
  const S = stage({}, { mode: 'walk' }); for (let i = 0; i < 5; i++) { S.tick(); S.draw(); } S.fence.on = true; S.who.x = 1.5 - .05; S.who.a = 0; const at: number[] = [], up: number[] = []; let rail = 9; for (let i = 0; i < 40; i++) { S.tick(); const { f, K } = S.draw(); at.push(f[9]); up.push(f[11]); if (i === 9) { const p = K.hand[1], T = K.Tm; rail = T[2] * p[0] + T[5] * p[1] + T[8] * p[2] + T[11]; } }
  let step = 0; for (let i = 1; i < at.length; i++) step = Math.max(step, at[i] - at[i - 1]); ok(at[0] < .2 && Math.abs(at[39] - S.who.x) < 1e-9 && step < .2, 'a fence is crossed bit by bit, longest step ' + step.toFixed(2)); ok(Math.max(...up) > .5 && up[39] === 0, 'and over the top'); ok(at.filter((x) => x > .3 && x < 1.2).length > 5, 'with places in between'); ok(rail > .7 && rail < 1.15, 'the hand is on the rail: ' + rail.toFixed(2));
  ok(S.who.x === 1.45, 'where they really are stays as it was'); ok(along(0) === 0 && along(1) === 1 && rise(0) === 0 && rise(1) < 1e-9 && OVER < .6, 'the way begins and ends on the ground');
  const T = stage(); for (let i = 0; i < 5; i++) { T.tick(); T.draw(); } T.who.x = 9; T.tick(); ok(T.draw().f[9] === 9, 'who is put somewhere else is there at once'); const s: Pose = {}; climb(s, .4, 1, 0, .2, .3, 0); ok(!s.hr && !s.hl, 'hands that hold something keep it');
}
{ // a pendulum is late, goes too far, comes to rest, and does not care how many pictures there are
  const run = (hz: number) => { const h = hang(); let early = 0, most = 0; for (let i = 0; i < 3 * hz; i++) { swing(h, CLOTH, .2, 0, 0, 1 / hz); if (i === Math.round(hz * .05)) early = h.x; most = Math.max(most, h.x); } return { early, most, end: h.x }; }, a = run(30), b = run(60), c = run(144);
  ok(b.early < .08, 'cloth is late'); ok(b.most > .23, 'cloth goes too far: ' + b.most.toFixed(3)); ok(Math.abs(b.end - .2) < .002, 'cloth comes to rest'); ok(Math.abs(a.most - b.most) < .012 && Math.abs(c.most - b.most) < .012, `the same at 30, 60 and 144 pictures: ${[a.most, b.most, c.most].map((v) => v.toFixed(3))}`);
  const h = hang(); h.x = .3; swing(h, CLOTH, 0, 0, Math.PI / 2, 1e-4); ok(Math.abs(h.x) < .01 && Math.abs(h.y - .3) < .01, 'when a body turns, what hangs behind it swings out to the side');
}
{ // feelings
  const base = { hp: 100, hpMax: 100, hurtT: -99, mode: 'stand' }; ok(moodOf({ ...base }, 10) === null, 'nothing special'); ok(moodOf({ ...base, mode: 'flee' }, 10) === 'fear' && moodOf({ ...base, fi: 1, yield: true }, 10) === 'fear', 'who runs or gives up is scared'); ok(moodOf({ ...base, hurtT: 9.8 }, 10) === 'pain', 'a blow hurts'); ok(moodOf({ ...base, fi: 1, m: 'look' }, 10) === 'doubt' && moodOf({ ...base, fi: 1, m: 'idle', sus: .3 }, 10) === 'doubt', 'who looks around distrusts'); ok(moodOf({ ...base, rank: 'common', mode: 'flee' }, 10) === null, 'foes feel nothing'); ok(wounded({ hp: 80, hpMax: 100 }) === 0 && wounded({ hp: 20, hpMax: 100 }) > .4, 'a bad wound shows');
  const pose = (o: any, k = 25) => { const S = stage({}, o); let r: any; for (let i = 0; i < k; i++) { S.tick(); r = S.draw({ ph: i * .2, amp: o.vx ? 1 : 0 }); } return r.p as Pose; }, calm = pose({});
  const scared = pose({ mode: 'flee', vx: 4, vs: 4 }), cower = pose({ mode: 'stand', noLook: true, crouch: .8 }), hurt = pose({ hp: 15 }), doubt = pose({ fi: 1, m: 'look', hx: 0, hy: 5 });
  ok(!calm.face && !calm.hr, 'a calm person has an ordinary face and free hands'); ok(scared.face?.k === 'fear' && scared.hr![2] > 1.3, 'who flees has their arms up'); ok(cower.crouch! > .5 && cower.hl![2] > 1.1 && cower.face?.k === 'fear', 'who hides makes themselves small'); ok(hurt.limp! > .2 && hurt.hl![2] < 1.1, 'who is badly hurt limps and holds the wound'); ok(doubt.face?.k === 'doubt' && doubt.hl![2] > 1.6 && doubt.head![0] < -.5, 'who is suspicious looks that way, with a hand over the eyes');
  { const K = bones(F(), L, cower), h = K.hand[1], T = K.Tm, at = [0, 1, 2].map((r) => T[r] * h[0] + T[r + 3] * h[1] + T[r + 6] * h[2] + T[r + 9]), H = K.Hm; ok(gap(at, [H[9] + H[6] * .1, H[10] + H[7] * .1, H[11] + H[8] * .1]) < .26, 'and has the hands on the head'); }
  const S = stage(); S.g.bus.emit('mood', { pid: 'a', k: 'joy', secs: 1 }); S.g.bus.emit('gesture', { pid: 'a', k: 'cheer', secs: 1 }); S.tick(); ok(S.draw().p.face?.k === 'joy', 'a mood can be sent'); S.g.bus.emit('stumble', { pid: 'a' }); for (let i = 0; i < 12; i++) { S.tick(); S.draw(); } S.tick(); ok(S.draw().p.lean! > .3, 'and so can a trip'); S.g.bus.emit('stumble', { pid: 'nobody' });
  const G = stage(); G.m.gesture('a', 'cheer', 1); for (let i = 0; i < 20; i++) { G.tick(); G.draw(); } G.tick(); ok(G.draw().p.hl![2] > 1.7, 'a gesture is played'); for (let i = 0; i < 70; i++) { G.tick(); G.draw(); } ok(!G.draw().p.hl, 'and ends');
}
{ // coats and skirts: cut into pieces that go with the legs, in every pose, never through the ground and never far more than before
  const poses: Pose[] = [{}, { ph: 1, amp: 1, run: 1, lean: .1 }, { ph: 2.4, amp: 1, gait: { st: .4, on: .4, way: 0, lift: 1 } }, { crouch: 1 }, { sit: 1 }, { sit: .8, crouch: .5, tilt: [0, .3] }], hems = [...Object.keys(CUTS).filter((k) => CUTS[k].hem).map((k) => ({ topKind: k })), ...Object.keys(LEGS).filter((k) => LEGS[k].skirt).map((k) => ({ topKind: 'tee', legKind: k }))]; ok(hems.length > 5, 'there is something to hang: ' + hems.length);
  const all = (l: Look, s: Pose) => { const P = new Parts(); human(P, F(), l, s); return P; }, lowest = (P: Parts) => { let z = 9; for (let i = 0; i < P.n[0]; i++) { const o = i * 20, b = P.buf[0]; z = Math.min(z, b[o + 11] - (Math.abs(b[o + 2]) + Math.abs(b[o + 5]) + Math.abs(b[o + 8])) / 2); } return z; };
  let odd = '', most = 0, deep = 9, where = ''; for (const h of hems) for (const s of poses) for (const v of [undefined, [0, 0], [.5, .1], [-.4, -.4]] as ([number, number] | undefined)[]) { const l = { ...L, ...h, stripe: '#ffffff' } as Look, a = all(l, { ...s }), b = all(l, { ...s, flow: v, sway: {} }); most = Math.max(most, b.n.reduce((p, q) => p + q) - a.n.reduce((p, q) => p + q)); { const d = lowest(b) - Math.min(0, lowest(a)); if (d < deep) { deep = d; where = JSON.stringify([h, s, v]); } } if (!b.buf.every((q, i) => q.subarray(0, b.n[i] * 20).every(Number.isFinite))) odd = JSON.stringify([h, s, v]); }
  ok(!odd, 'every piece is somewhere ' + odd); ok(most <= 8, 'at most 8 pieces more: ' + most); /* a body that leans to the side takes its hem along */ ok(deep > -.08, `nothing hangs through the ground: ${deep.toFixed(2)} ${where}`);
  const tail = (x: number) => { const P = all({ ...L, pack: undefined, bag: undefined } as Look, { flow: [x, 0], sway: {} }); let m = 0; for (let i = 0; i < P.n[0]; i++) m = Math.min(m, P.buf[0][i * 20 + 9]); return m; }; ok(tail(.3) < tail(0) - .15, `a coat flies out behind who runs: ${tail(0).toFixed(2)} and ${tail(.3).toFixed(2)}`);
  let still = ''; for (const c in CUTTINGS) if (CUTTINGS[c].some((q) => q.sway)) { const l = { ...L, fig: { cut: c } } as Look, a = parts(l, { sway: { hair: [0, 0] } }), b = parts(l, { sway: { hair: [.3, 0] } }); if (same(a, b)) still += c + ' '; } ok(!still, 'all long hair swings ' + still);
}
{ // a weapon points where the game says, however the hips turn
  const S = stage({}, { weapon: { base: 'rifle' } }), aim = { hr: [.24, -.1, 1.2], hl: [.49, -.1, 1.2], wd: [1, 0, 0] }; for (let i = 0; i < 20; i++) { S.tick(); S.draw({ ...aim }); } S.who.a = .6; S.tick(); const { K, f } = S.draw({ ...aim }), g = K.grip; ok(Math.abs(Math.atan2(g[1], g[0]) - .6) < .02, 'the barrel has turned at once'); ok(Math.abs(Math.atan2(f[1], f[0]) - .6) > .2, 'the hips come after');
  const D = { x: K.hand[0], y: K.hand[1] }; ok(Math.abs(gap(D.x, D.y) - .25) < .03, 'both hands are on it');
}
{ // faces
  for (const k of FACES) { const P = new Parts(); mien(P, F(), L, { k, v: 1 }); const c = P.n.reduce((a, b) => a + b); ok(c > 0 && c <= 4, `${k} is a few blocks: ${c}`); const M = new Parts(); mien(M, F(), { ...L, mask: 'cloth' }, { k, v: 1 }); ok(!M.n.some(Boolean), 'nothing under a mask'); }
  for (const k in POSES) for (const t of [0, .4, 3]) { const p = POSES[k](t); for (const h of [p.hr, p.hl]) ok(!h || h.length === 3 && h.every(Number.isFinite) && h[2] > .5 && h[2] < 2.1, `the hands of ${k} are somewhere`); }
}
moving.of = null; console.log(bad ? `${bad} of ${n} failed` : `motion: ${n} checks passed`); process.exit(bad ? 1 : 0);
