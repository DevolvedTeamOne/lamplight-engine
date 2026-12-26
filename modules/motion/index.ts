// People who move like people: one pose flows into the next, bodies lean into a turn, climb over fences, bend under a load, limp and trip, coat tails and rifles swing
// behind them, and from the game camera you can tell who is scared, hurt or suspicious. It is a picture and nothing else: where everybody is, how fast they are,
// where they aim and when a blow lands stay as the game says. What it takes stands in README.md.
import type { Game, Look, Module } from '../../src/api';
import { full as weighty } from '../../src/feel';
import { OPTIONS } from '../../src/options';
import { POSES } from '../../src/poses';
import { moving, type Pose } from '../../src/rig';
import { angDiff, clamp, damp, hash, hyp, lerp, type Frame } from '../../src/util';
import { Blend } from './blend';
import { along, climb, feel, limp, load, moodOf, OVER, rise, stumble, TRIP, wounded, type Mood } from './moods';
import { ARMS, CLOTH, HAIR, hang, PACK, swing } from './swing';
export { POSES } from '../../src/poses';
export type { Mood } from './moods';

export interface MotionOpts {
  /** leave this one as it was */ skip?: (o: any) => boolean;
  /** how many around the player get all of it, and how far away at most, in metres. The others only blend. 24 and 16 */ near?: number; reach?: number;
  /** each of them can be left out. All are on by default */ moods?: boolean; cloth?: boolean; limp?: boolean; climb?: boolean; idle?: boolean; hips?: boolean;
  /** a game's own way to tell how somebody feels. undefined: as usual, null: nothing special */ moodOf?: (o: any, g: Game) => Mood | null | undefined;
}
const BLOWS = new Set(['light', 'heavy', 'wind', 'charge', 'shove', 'throw', 'shot', 'dodge']), IDLE = ['crossed', 'hips', 'think', 'scratch', 'shade', 'stretch', 'crossed', 'hips'], KEYS: Record<string, number> = { fear: 1, pain: 2, doubt: 3, joy: 4 };
const LOW = new Set([2, 3, 6, 9]), /** cloth in loose pieces that hang still: for whoever is far away or lies there */ REST = {};

/** what a body remembers. Kept beside the actors, never in them, so it is not saved */
class Mind {
  b = new Blend(); t = -9; x = 0; y = 0; z = 0; lv = 0; a = 0; hip = 0; vx = 0; vy = 0; fwd = 0; side = 0;
  /** gliding after a small jump */ gx = 0; gy = 0; gz = 0; gt = 0;
  /** over a fence: seconds left, from where, which edge, which way */ over = 0; ox = 0; oy = 0; ex = 0; ey = 0; ed = ''; ux = 0; uy = 0; vault: any = null;
  trip = 0; tripK = 1; mood: Mood | null = null; moodT = 0; own: Mood | null = null; ownT = -9; g = ''; g0 = 0; g1 = -9;
  coat = hang(); hair = hang(); pack = hang(); arms = hang(); flow: [number, number] = [0, 0]; sway = { hair: [0, 0] as [number, number], pack: [0, 0] as [number, number], arms: [0, 0] as [number, number] };
  face = { k: 'fear', v: 0 }; head: [number, number] = [0, 0]; hd: [number, number] = [0, 0]; tl: [number, number] = [0, 0]; hr = [0, 0, 0]; hl = [0, 0, 0]; wd = [0, 0, 0];
}

export function motion(opts: MotionOpts = {}) {
  const most = opts.near ?? 24, far = opts.reach ?? 16, on = { moods: opts.moods !== false, cloth: opts.cloth !== false, limp: opts.limp !== false, climb: opts.climb !== false, idle: opts.idle !== false, hips: opts.hips !== false };
  let G: Game & any, clock = 0, frame = 0, nearR = far, minds = new WeakMap<object, Mind>(), wx = 0, wy = 0; const bins = new Uint16Array(32);
  if (!OPTIONS.some((o) => o.key === 'lively')) OPTIONS.splice(OPTIONS.findIndex((o) => o.key === 'motion') + 1 || OPTIONS.length, 0, { page: 'Comfort', key: 'lively', name: 'Lively bodies', note: 'People lean, limp, climb and show how they feel. Simple only smooths their movements.', start: 2, choices: ['Off', 'Simple', 'Full'] });
  const level = () => (G && weighty(G) ? G.settings.lively ?? 2 : 0), mindOf = (o: object): Mind => { let m = minds.get(o); if (!m) minds.set(o, (m = new Mind())); return m; };

  /** Every body with a name comes through here before it is drawn, see `moving` in src/rig.ts */
  function of(F0: Frame, L: Look, s: Pose) {
    const lvl = level(), o = s.who; if (!lvl || opts.skip?.(o)) return; const me = o === G.player; if (lvl > 1 && on.cloth) s.sway = REST; if (o.dead && o.fall >= 1) return;
    let m = minds.get(o); if (!m) minds.set(o, (m = new Mind())); const dt = Math.max(0, clock - m.t), fresh = dt > .25 || (o.lv || 0) !== m.lv; m.t = clock;
    const x = F0[9], y = F0[10], z = F0[11], vx = o.vx || 0, vy = o.vy || 0, v = hyp(vx, vy);
    if (fresh) { m.b.live = false; m.x = x; m.y = y; m.z = z; m.lv = o.lv || 0; m.a = m.hip = o.a; m.vx = vx; m.vy = vy; m.fwd = m.side = m.gt = m.over = m.trip = 0; m.mood = null; for (const h of [m.coat, m.hair, m.pack, m.arms]) h.x = h.y = h.vx = h.vy = 0; }
    const near = lvl > 1 && (me || hyp(x - G.player.x, y - G.player.y) <= nearR), blow = me ? BLOWS.has(o.anim.k) : o.atk > 0, turned = -angDiff(m.a, o.a); m.a = o.a; const c = Math.cos(o.a), n = Math.sin(o.a);
    let k = 0, up = 0;

    // ---------- where they are: over a fence, or after a small jump ----------
    if (dt > 0 && !fresh && !o.dead) { const dx = x - m.x, dy = y - m.y, d = hyp(dx, dy); if (d > Math.max(.34, (v + 2) * dt * 1.8) && d < 1.7 && !me) { const e = near && on.climb ? G.edgeBetween(m.x, m.y, x, y) : null; if (e && LOW.has(G.world.edge(e.x, e.y, e.d))) fence(m, e, m.x, m.y, x, y); else if (m.over <= 0) { m.gx = m.x - x; m.gy = m.y - y; m.gz = m.z - z; m.gt = .2; } } }
    m.x = x; m.y = y; m.z = z; const A = me ? o.anim : null; if (A && A.k === 'vault' && m.vault !== A) { m.vault = A; const e = near && on.climb && G.edgeBetween(A.x0, A.y0, A.x1, A.y1); if (e) fence(m, e, A.x0, A.y0, A.x1, A.y1); else m.ed = ''; }
    if (m.over > 0 && !me) { const q = 1 - m.over / OVER, w = along(q); up = rise(q); F0[9] = lerp(m.ox, x, w); F0[10] = lerp(m.oy, y, w); F0[11] += up; m.over = o.dead ? 0 : Math.max(0, m.over - dt); k = 1; pull(q); }
    else if (A && A.k === 'vault' && m.ed) { up = z; k = 1; pull(clamp(A.t / A.d)); }
    else if (m.gt > 0) { m.gt = Math.max(0, m.gt - dt); const u = m.gt / .2, w = u * u * (3 - 2 * u); F0[9] += m.gx * w; F0[10] += m.gy * w; F0[11] += m.gz * w; }
    function pull(q: number) { const M = m!, f = M.ux * c + M.uy * n, l = M.ux * n - M.uy * c, dist = M.ed === 'n' ? (M.ey - F0[10]) * M.uy : (M.ex - F0[9]) * M.ux; if (o.weapon && s.hr && !o.pose && o.weapon.base !== 'fists') climb(s, q, f, l, dist, up, 2); else climb(s, q, f, l, dist, up, 3); }

    // ---------- what they do and feel ----------
    let mood: Mood | null = null, w = 0; if (near && !k && !blow && !o.dead && !s.fall) {
      const said = m.ownT > clock ? m.own : opts.moodOf?.(o, G); mood = !on.moods ? null : said !== undefined ? said : moodOf(o, G.t, me); const free = (s.hr ? 0 : 1) | (s.hl ? 0 : 2); const speed = o.vs ?? v;
      if (m.trip > 0) { m.trip = Math.max(0, m.trip - dt); stumble(s, 1 - m.trip / TRIP, m.tripK, free); k = 2; }
      else {
        if (mood && !(me && mood === 'pain' && free !== 3) && !(o.stag > 0)) { const look = mood === 'doubt' && o.hx !== undefined ? -angDiff(o.a, Math.atan2(o.hy - y, o.hx - x)) : mood === 'doubt' ? -angDiff(o.a, Math.atan2(G.player.y - y, G.player.x - x)) : 0; feel(s, mood, free, speed, look, clock, o.id | 0, m.head); k = 3 + KEYS[mood]; }
        w = on.limp ? wounded(o) : 0; if (w > 0 && mood !== 'fear' && !(o.stag > 0)) { limp(s, w, mood ? 0 : free, speed); k += 16; } else if (s.limp && s.husk && speed > .15) { const was = s.lean; limp(s, .5, 0, speed); s.lean = was; }
        const carried = o.load ?? (me && o.drag ? .7 : 0), arms = o.pose?.hr && o.pose.hl && (me || o.load) ? .8 : 0; if (carried || arms) { load(s, Math.max(carried, arms), arms > 0, speed); k += 32; }
        if (!mood && !s.husk) k += gesture(o, m, s, free, speed, me) * 64;
      }
      if (mood !== m.mood) { m.mood = mood; m.moodT = clock; } if (mood && !s.husk) { m.face.k = mood; m.face.v = clamp((clock - m.moodT) * 7 + .3); s.face = m.face; } else if (w > 0 && !s.husk && on.moods) { m.face.k = 'pain'; m.face.v = 1; s.face = m.face; } else s.face = undefined;
    }

    // ---------- from the last pose to this one ----------
    const P = o.weapon?.base; if (me) m.b.step(s, dt, o.anim.k, P, o.side, k * 32 + (o.pose ? 1 : 0) + (o.down ? 2 : 0) + (o.grab >= 2 ? 4 : 0) + (o.crouch ? 8 : 0), blow); else m.b.step(s, dt, s.husk ? o.st : o.m, P, o.mode, k * 64 + (o.atk > 0 ? 1 : 0) + (o.stag > 0 ? 2 : 0) + (o.dead ? 4 : 0) + (o.pose ? 8 : 0) + (o.hold ? 16 : 0) + (o.ready > .5 ? 32 : 0), blow || o.stag > 0);
    if (dt > 0) {
      // leaning into what they do, as the player has it from src/feel.ts
      const ax = (vx - m.vx) / dt, ay = (vy - m.vy) / dt, af = ax * c + ay * n, al = ax * n - ay * c, calm = !(o.stag > 0) && !o.dead; m.vx = vx; m.vy = vy; if (!me) { m.fwd = damp(m.fwd, calm ? clamp(af * .011, -.2, .2) : 0, 11, dt); m.side = damp(m.side, calm ? clamp(al * .02, -.24, .24) : 0, 11, dt); }
      if (near && on.cloth && !o.dead) sway(o, m, s, c, n, af, al, turned, v, dt); m.hip += angDiff(m.hip, o.a) * (1 - Math.exp(-(v > .6 ? 11 : 6.5) * dt));
    }
    if (near && on.cloth && !o.dead) { m.flow[0] = m.coat.x; m.flow[1] = m.coat.y; s.flow = m.flow; const W = m.sway; W.hair[0] = m.hair.x; W.hair[1] = m.hair.y; W.pack[0] = m.pack.x; W.pack[1] = m.pack.y; W.arms[0] = m.arms.x; W.arms[1] = m.arms.y; s.sway = W; }
    if (!me && (m.fwd || m.side)) { const t = s.tilt; m.tl[0] = (t ? t[0] : 0) + m.fwd; m.tl[1] = (t ? t[1] : 0) + m.side; s.tilt = m.tl; }
    if (near && on.hips && !s.fall && !(s.sit! > .3) && !o.affix?.length) hips(F0, m, s, o.a);
  }

  /** The head turns first, then the chest, and hips and feet come after. What the hands hold keeps pointing where the game says */
  function hips(F0: Frame, m: Mind, s: Pose, a: number) {
    let e = angDiff(a, m.hip); if (Math.abs(e) > .75) { e = clamp(e, -.75, .75); m.hip = a + e; } if (Math.abs(e) < .015) return;
    const c = Math.cos(e), n = Math.sin(e), x0 = F0[0], x1 = F0[1], y0 = F0[3], y1 = F0[4]; F0[0] = x0 * c + y0 * n; F0[1] = x1 * c + y1 * n; F0[3] = y0 * c - x0 * n; F0[4] = y1 * c - x1 * n;
    const round = (h: number[], o: number[]) => { const x = h[0], y = h[1]; o[2] = h[2]; o[0] = x * c - y * n; o[1] = x * n + y * c; return o; }; s.tw = (s.tw || 0) + e; if (s.hr) s.hr = round(s.hr, m.hr); if (s.hl) s.hl = round(s.hl, m.hl); if (s.wd) s.wd = round(s.wd, m.wd); if (s.gait) s.gait.way += e;
    const h = s.head; m.hd[0] = (h ? h[0] : 0) + e * .55; m.hd[1] = h ? h[1] : 0; s.head = m.hd;
  }
  function fence(m: Mind, e: { x: number; y: number; d: string }, x0: number, y0: number, x1: number, y1: number) { m.over = OVER; m.gt = 0; m.ox = x0; m.oy = y0; m.ex = e.x; m.ey = e.y; m.ed = e.d; m.ux = e.d === 'w' ? Math.sign(x1 - x0) || 1 : 0; m.uy = e.d === 'n' ? Math.sign(y1 - y0) || 1 : 0; }

  /** coat, hair, pack and what is slung over the shoulder: each hangs from the speed, the wind and the stride, and comes late */
  function sway(o: any, m: Mind, s: Pose, c: number, n: number, af: number, al: number, turned: number, v: number, dt: number) {
    const vf = o.vx * c + o.vy * n || 0, vl = o.vx * n - o.vy * c || 0, amp = v > .2 ? Math.min(1, s.amp || 0) : 0, ph = s.ph || 0, q = Math.sin(ph) * amp, two = Math.sin(ph * 2) * amp, out = !G.fx?.parts?.indoor, gust = out ? .7 + .5 * Math.sin(clock * 3.1 + (o.id | 0)) + .25 * Math.sin(clock * 7.7 + x3(o)) : 0;
    const wf = (wx * c + wy * n) * gust, wl = (wx * n - wy * c) * gust, spin = clamp(turned / dt, -9, 9), kf = clamp(af, -40, 40), kl = clamp(al, -40, 40);
    swing(m.coat, CLOTH, vf * .055 - wf * .06 + kf * .003 + two * .02, -vl * .04 + wl * .06 - kl * .003 + q * .05 - spin * .02, turned, dt); swing(m.hair, HAIR, vf * .06 - wf * .1 + kf * .004 + two * .03, -vl * .05 + wl * .1 - kl * .004 + q * .05 - spin * .025, turned, dt);
    swing(m.pack, PACK, kf * .004 + two * .055, -kl * .003 + q * .06 - spin * .012, turned * .5, dt); swing(m.arms, ARMS, vf * .012 + kf * .007 + two * .05, -kl * .006 + q * .13 - spin * .03, turned, dt);
  }
  const x3 = (o: any) => ((o.id | 0) % 7) * .9;

  /** What the hands do besides: what somebody told them to, talking, and now and then something of their own. Says which, for the blend */
  function gesture(o: any, m: Mind, s: Pose, free: number, v: number, me: boolean): number {
    let k = '', t = clock; if (m.g1 > clock) { k = m.g; t = clock - m.g0; } else if (s.fall || s.sit! > .5 && !o.say || v > .5 || o.crouch > .3 || o.pose || !(free & 1) || o.fi && o.m !== 'idle') return 0; else if (o.say) { k = 'talk'; t += (o.id | 0) % 9; }
    else if (on.idle && !me && free === 3 && !o.fi && o.mode === 'stand' && !G.cut) { const u = clock / 6.5 + hash(o.id | 0, 3, 31) * 9, slot = Math.floor(u); if (u - slot > .62) return 0; const h = hash(o.id | 0, slot, 31); if (h > .5) return 0; k = IDLE[(h * 2 * IDLE.length) | 0]; t = (u - slot) * 6.5; }
    const f = k && POSES[k]; if (!f) return 0; const p = f(t); if (p.hr && !(free & 1) || p.hl && !(free & 2) && !p.hr) return 0; if (p.hr) s.hr = p.hr; if (p.hl && free & 2) s.hl = p.hl; if (p.lean) s.lean = (s.lean || 0) + p.lean; if (p.head) s.head = p.head; if (p.crouch) s.crouch = Math.max(s.crouch || 0, p.crouch); if (p.tw) s.tw = (s.tw || 0) + p.tw; if (p.bob) s.bob = (s.bob || 0) + p.bob; if (p.sit) s.sit = p.sit;
    let h = 1; for (let i = 0; i < k.length; i++) h = (h * 7 + k.charCodeAt(i)) & 1023; return h + 1;
  }

  const who = (pid: any) => (typeof pid === 'object' && pid ? pid : pid === 'player' || pid === undefined ? G?.player : G?.person(pid)) as any;
  const api = {
    /** Somebody does this for a while: a name from POSES in src/poses.ts. '' stops it */ gesture(pid: any, k: string, secs = 2) { const o = who(pid); if (!o) return; const m = mindOf(o); m.g = k; m.g0 = clock; m.g1 = POSES[k] ? clock + secs : -9; },
    /** Somebody feels like this for a while, whatever the game thinks. null: nothing special */ mood(pid: any, k: Mood | null, secs = 4) { const o = who(pid); if (!o) return; const m = mindOf(o); m.own = k; m.ownT = clock + secs; },
    /** Their foot catches on something. Only a picture, they are as fast as before. k: how much */ stumble(pid: any, k = 1) { const o = who(pid); if (!o || o.dead) return; const m = mindOf(o); if (m.trip <= 0) { m.trip = TRIP; m.tripK = clamp(k, .2, 1); } },
    /** what the module knows about somebody, for tests and tools */ seen: (o: any) => minds.get(o), of, /** how near somebody has to be to get all of it, now */ get radius() { return nearR; },
  };
  const mod: Module = {
    id: 'motion',
    init(g) {
      G = g; minds = new WeakMap(); clock = frame = 0; nearR = far; moving.of = of; (g as any).motion = api; const on = g.bus.on.bind(g.bus), p = g.player as any;
      on('gesture', (e) => api.gesture(e.pid, e.k, e.secs)); on('mood', (e) => api.mood(e.pid, e.k, e.secs)); on('stumble', (e) => api.stumble(e.pid, e.k));
      on('playerHurt', (e) => { if (p.anim.k === 'none' && (e.kind === 'fall' || p.run > .5 && e.dmg > (p.hpMax || 100) * .1)) api.stumble(p, e.kind === 'fall' ? 1 : .8); }); on('personHurt', (e) => { const o = g.person(e.pid) as any; if (o && o.vs > 2.5 && !(o.stag > 0) && !o.status?.burn) api.stumble(o, .9); });
    },
    update(g: any, dt) {
      clock += dt; const w = g.atmos?.w; if (w && w.windX !== undefined) { wx = w.windX; wy = w.windY; } else { wx = g.weather.wind * .8; wy = g.weather.wind * .5; } const l = hyp(wx, wy); if (l > 3.2) { wx *= 3.2 / l; wy *= 3.2 / l; }
      if (frame++ % 15 || level() < 2) return; bins.fill(0); const p = g.player, k = bins.length / far, count = (L: any[]) => { for (const o of L) { const d = (hyp(o.x - p.x, o.y - p.y) * k) | 0; if (d < bins.length && (o.vis ?? 1) > .03) bins[d]++; } }; count(g.people); count(g.foes);
      let n = 0, i = 0; while (i < bins.length && n + bins[i] <= most) n += bins[i++]; nearR = i / k;
    },
  };
  return Object.assign(mod, api);
}
export default motion;
