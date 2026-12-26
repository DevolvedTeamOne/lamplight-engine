// Draws people with a body, a face and layered clothes of their own: every look that has `fig`. What there is to wear stands in wear.ts, where the
// limbs are in a pose comes from bones() in rig.ts. A look without `fig` never gets here and is drawn as it always was.
import { Parts, BOX, BALL, CYL, CONE } from './parts';
import { clamp, col, hash, lerp, mix3, mul, pt, rx, ry, rz, tr, type Frame } from './util';
import { mien } from './faces'; import { T } from './tex'; import { weapon, type Bones, type Pose, type WLook } from './rig'; import type { Look } from './api';
import { BEARDS, CUTS, GEAR, HAIR, HATS, LEGS, MASKS, NECKS, OPEN, PACKS, SHOES, SHUT, SPECS, type Prim, type Soil } from './wear';

/** How much detail is drawn: 2 in portraits, 1 in the world, 0 in a big crowd, where nobody can see a button. `drawn` counts the people of this frame */
export const detail = { fine: 1, drawn: 0 };

// ---------- colour ----------
type RGB = number[]; const tones = new Map<number, Map<string, RGB>>(), GREY = [.46, .44, .42], SOOT = [.14, .125, .12], MUD = '#5e4a33', BLOOD = '#741820';
/** a colour made darker (below 1) or lighter, kept for the next time */
export function tone(c: string, k = 1): RGB { if (k === 1) return col(c); let m = tones.get(k); if (!m) { if (tones.size > 400) tones.clear(); tones.set(k, m = new Map()); } let v = m.get(c); if (!v) { if (m.size > 1000) m.clear(); m.set(c, v = col(c).map((q) => clamp(k > 1 ? q + (1 - q) * (k - 1) : q * k))); } return v; }
/** how much of the dirt sticks to shoes, shins, thighs, chest, arms, head and hair */ const MUDDY = [1.2, .95, .6, .3, .38, .16, .1]; const SHOE = 0, SHIN = 1, THIGH = 2, CHEST = 3, ARM = 4, HEAD = 5, HAIRY = 6;
let soil: Soil | undefined, fade = 0, dirty = false, mudC: RGB = GREY;
/** the colour c on this part of the body, with everything that sticks to it. cloth: fades with wear */
function dye(c: string, zone: number, k = 1, cloth = true): RGB {
  let v = tone(c, k); if (!dirty) return v; if (fade && cloth) v = mix3(v, GREY, fade * .32);
  if (soil) { const m = clamp((soil.mud || 0) * MUDDY[zone]) * .85, t = (soil.soot || 0) * (zone >= HEAD ? .42 : .6), w = 1 - (soil.wet || 0) * (zone === HEAD ? .1 : zone === HAIRY ? .4 : .34); if (m > .02) v = mix3(v, mudC, m); if (t > .02) v = mix3(v, SOOT, t); if (w < 1) v = [v[0] * w, v[1] * w, v[2] * (w + .03)]; }
  return v;
}
const LAYER: Record<string, number> = {}; const layer = (n?: string) => (n ? LAYER[n] ??= T[n] ?? 1 : 1);

// ---------- pieces ----------
interface Dress { c: string; t?: string; zone: number; hat?: boolean; /** moves the parts beyond 0.1 to the sides, to the hips of a wide body */ wide?: number; tall?: number }
let skin = '#c89068', hair = '#2a1d18', fine = 1, back = 0, aside = 0, /** how far hair has swung, when somebody says so: then what is long hangs from where it grows */ mane: [number, number] | undefined;
const SHAPE = [BOX, BALL, CYL, CONE];
function pieces(P: Parts, F: Frame, list: Prim[], o: Dress) {
  for (const q of list) { if (q.fine > fine || (q.hat && o.hat)) continue; let c: RGB, z = o.zone;
    switch (q.c) { case 'c': c = dye(o.c, z); break; case 'd': c = dye(o.c, z, .68); break; case 'l': c = dye(o.c, z, 1.25); break; case 't': c = o.t ? dye(o.t, z) : dye(o.c, z, .62); break; case 's': c = dye(skin, HEAD, 1, false); break; case 'h': c = dye(hair, HAIRY, 1, false); break; case 'z': c = mix3(dye(hair, HAIRY, 1, false), col(skin), .34); break; case 'w': c = dye('#ece6d8', z); break; case 'k': c = dye('#20212a', z); break; case 'm': c = dye('#98a2aa', z); break; case 'g': c = dye('#d8b24a', z); break; default: c = dye(q.c, z); }
    if (q.sway && mane && z === HAIRY) { const top = Math.max(.15, q.z + q.sz / 2), M = mul(F, mul(tr(q.x, 0, top), mul(ry(clamp(mane[0] * 2, -.12, .85)), rx(clamp(mane[1] * 2, -.7, .7))))), l = q.tex ? layer(q.tex) : 1; P.at(SHAPE[q.k], M, 0, q.y, q.z - top, q.sx, q.sy, q.sz, c, q.em || undefined, l); if (q.twin) P.at(SHAPE[q.k], M, 0, -q.y, q.z - top, q.sx, q.sy, q.sz, c, q.em || undefined, l); continue; }
    const down = q.sway ? clamp(.35 - q.z + (z === CHEST ? .1 : 0), .1, .9) : 0, x = q.x - back * down, sd = aside * down, l = q.tex ? layer(q.tex) : 1; let y = q.y; if (o.wide && Math.abs(y) > .1) y += Math.sign(y) * o.wide;
    P.at(SHAPE[q.k], F, x, y + sd, q.z, q.sx, q.sy, q.sz, c, q.em || undefined, l); if (q.twin) P.at(SHAPE[q.k], F, x, -y + sd, q.z, q.sx, q.sy, q.sz, c, q.em || undefined, l); }
}
/** something that hangs from the shoulders and has swung back and to the left, in metres where it ends */
export const hung = (Tm: Frame, v: [number, number], k: number): Frame => mul(Tm, mul(tr(0, 0, .5), mul(ry(v[0] * k), mul(rx(v[1] * k), tr(0, 0, -.5)))));
const along = (a: number[], b: number[], k: number) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const CLOTHS: Record<string, string> = { plaid: 'plaid', knit: 'knit', leather: 'leather' };

/** Draws one person into P. */
export function figure(P: Parts, K: Bones, L: Look, s: Pose) {
  const f = L.fig!, { F, Tm, Hm } = K, B = L.build || 1, cut = CUTS[L.topKind] || CUTS.jacket, lc = LEGS[L.legKind || ''] || LEGS.trousers, sc = SHOES[L.shoeKind || ''] || SHOES.shoe, husk = !!s.husk;
  fine = detail.fine; if (fine < 2) detail.drawn++; soil = s.soil; fade = L.worn || 0; dirty = !!soil || fade > 0; if (soil) mudC = col(soil.mudCol || MUD); skin = L.skin; hair = L.hair;
  const amp = s.amp || 0, run = s.run || 0, mus = f.mus ?? .3, gut = f.gut || 0, bust = f.bust || 0, hip = f.hip || 1, sho = f.sho || 1; back = s.flow ? s.flow[0] : amp * (.05 + run * .2) + (s.tilt?.[0] || 0) * .3; aside = s.flow ? s.flow[1] : (K.sn * .035 * amp) + (s.tilt?.[1] || 0) * .2; const sw_ = s.sway; mane = sw_?.hair;
  const hem = cut.hem || 0, gown = hem > .3 && cut.light, skirt = lc.skirt || 0, tights = L.socks || L.skin, bareLeg = (gown || skirt) && !(hem > .3 && !cut.light && !skirt), cl = layer(cut.tex || (L.cloth ? CLOTHS[L.cloth] : '')), ll = layer(lc.tex), inner = L.under || L.top2 || '#d8d2c2';
  // legs
  const lw = .15 * B * (.55 + .45 * hip) * (.94 + mus * .16) * (lc.wide || 1), sw = lw * .85 * (lc.flare && !skirt ? Math.min(1.35, lc.flare) : 1), long = bareLeg ? 0 : L.ragged ? .72 : lc.long ?? 1, shaft = sc.shaft || 0, wf = sc.big || 1;
  for (let n = 0; n < 2; n++) { const q = n ? -1 : 1, h = K.hip[n], m = K.knee[n], e = K.foot[n], bare = dye(bareLeg ? tights : L.skin, SHIN, 1, false);
    if (long >= 1) { P.limb(F, h, m, lw, lw, dye(L.legs, THIGH), BOX, 0, ll); P.limb(F, m, e, sw, sw, dye(L.legs, SHIN), BOX, 0, ll); }
    else { const t = Math.min(1, long * 2), u = Math.max(0, long * 2 - 1), bw = .128 * B * (.7 + .3 * hip) * (.94 + mus * .2), c = dye(L.legs, THIGH); if (t < 1) P.limb(F, h, m, bw, bw, bare); if (t > 0) P.limb(F, h, t < 1 ? along(h, m, t) : m, lw, lw, c, BOX, 0, ll); P.limb(F, m, e, bw * .85, bw * .85, bare); if (u > 0) P.limb(F, m, along(m, e, u), sw * 1.04, sw * 1.04, dye(L.legs, SHIN), BOX, 0, ll); if (L.socks && !bareLeg && fine) P.limb(F, along(m, e, .52), e, bw * .92, bw * .92, dye(L.socks, SHIN)); }
    // shoes
    const bs = sc.open || L.shoes === L.skin, c = dye(L.shoes, SHOE);
    if (bs) { P.box(F, e[0] + .05, e[1], e[2] - .025, .21, .1, .07, dye(L.socks && !bareLeg ? L.socks : L.skin, SHOE, 1, false)); if (sc.open && L.shoes !== L.skin && L.shoeKind !== 'bare') { P.box(F, e[0] + .05, e[1], e[2] - .068, .25, .12, .025, c); P.box(F, e[0] + .07, e[1], e[2] - .015, .04, .112, .07, c); } }
    else { P.box(F, e[0] + .055, e[1], e[2] - (sc.heel ? .012 : .025), .285 * wf, .132 * wf, sc.heel ? .085 : .115, c); if (!shaft) P.box(F, e[0] - .01, e[1], e[2] + .055, .15 * wf, .137 * wf, .11, c); else /* the shaft leans with the leg; wide trousers fall over it */ { const w = long >= 1 && ((lc.wide || 1) > 1.1 || lc.flare) ? .12 : Math.max(.137 * wf, (long >= 1 ? sw : .11 * B) * 1.1); P.limb(F, [e[0] - .005, e[1], e[2] - .02], along(e, m, Math.min(.9, (shaft + .06) / Math.max(.1, Math.hypot(m[0] - e[0], m[1] - e[1], m[2] - e[2])))), w, w * 1.02, c); } P.box(F, e[0] + (sc.heel ? .1 : .055), e[1], e[2] - .078, sc.heel ? .18 : .295 * wf, .138 * wf, .03, dye(L.sole || (sc.sole ? '#e6e2d6' : '#1f1a1c'), SHOE), L.glow && sc.sole ? .7 : 0); if (sc.heel) P.box(F, e[0] - .05, e[1], e[2] - .06, .035, .04, .06, c); if (fine && sc.sole && !L.glow) P.box(F, e[0] + .1, e[1], e[2] + .034, .1, .06, .012, dye('#e6e2d6', SHOE)); }
    if (long >= 1) { if ((L.cuffs || lc.cuff) && !shaft) P.box(F, e[0] - .005, e[1], e[2] + .15, sw * 1.26, sw * 1.2, .055, dye(L.legCol || '#8fa6cc', SHIN)); if (fine) { if (lc.pock) P.box(F, m[0] * .55 + h[0] * .45, m[1] + q * lw * .52, lerp(h[2], m[2], .72), .12, .035, .13, dye(L.legs, THIGH, .82)); if (lc.side || L.side) { const v = dye(L.side || L.legCol || '#e8e2d4', SHIN), o = [0, q * lw * .5, 0], a = (p: number[]) => [p[0], p[1] + o[1], p[2]]; P.limb(F, a(h), a(m), .045, .02, v); P.limb(F, a(m), a(e), .045, .02, v); } } }
    if (L.ragged && fine) P.box(F, m[0], m[1], m[2] - .03, lw * 1.2, lw * 1.15, .12, dye(L.legs, SHIN, .9));
    if (fade > .45 && fine && long >= 1 && hash(L.legs.length + q, (f.age || 30) | 0, 3) < fade) P.box(F, m[0] + lw * .42, m[1], m[2], .03, lw * .7, .1, fade > .7 ? dye(L.skin, SHIN, 1, false) : dye(L.legs, THIGH, .72)); }
  // the trunk: hips, waist, chest, shoulders
  const ft = cut.fat || 1, ch = (.222 + mus * .025) * ft, Wh = .372 * B * hip, Ws = .455 * B * sho * lerp(1, ft, .5), Ww = .37 * B * (.6 + .2 * sho + .2 * hip) * (1 + gut * .22) * lerp(1, ft, .8), Wc = lerp(Ww, Ws, .74), top = L.top, cT = dye(top, CHEST), pants = dye(L.legs, THIGH), covers = hem > .05 || gown, bareTop = cut.neck === 'bare', body = cut.bib === 1 ? L.top : top, cB = body === top ? cT : dye(body, CHEST);
  P.box(Tm, 0, 0, .02, Math.max(ch * .95, .21), Wh, .17, covers ? cT : pants, 0, covers ? cl : ll);
  P.box(Tm, 0, 0, .185, ch * .96, Ww, .19, cut.crop ? dye(L.skin, CHEST, 1, false) : cB, 0, cut.crop ? 1 : cl); P.box(Tm, 0, 0, .365, ch, Wc, .2, cB, 0, cl); P.box(Tm, 0, 0, .485, ch * .92, bareTop ? Ws * .86 : Ws, .1, bareTop ? dye(L.skin, CHEST, 1, false) : cB, 0, bareTop ? 1 : cl);
  if (bareTop) for (const q of [-1, 1]) P.box(Tm, 0, q * Ws * .22, .49, ch * .96, .05, .1, cT);
  if (gut > .08) { const c = cut.crop ? dye(L.skin, CHEST, 1, false) : cB; P.box(Tm, ch * .5 + gut * .035, 0, .175, .05 + gut * .07, Ww * .8, .2 + gut * .04, c, 0, cut.crop ? 1 : cl); if (gut > .45) P.box(Tm, ch * .5 + gut * .1, 0, .165, .05, Ww * .56, .13, c, 0, cut.crop ? 1 : cl); }
  if (bust > .12) { P.box(Tm, ch * .5 + bust * .012, 0, .372, .035 + bust * .045, Wc * .74, .1 + bust * .03, cB, 0, cl); if (fine) P.box(Tm, ch * .5 + bust * .01, 0, .305, .02 + bust * .03, Wc * .66, .012, dye(body, CHEST, .8)); }
  const x = ch * .5 + (bust > .12 ? .018 + bust * .034 : 0), bx = Math.max(x, ch * .5 + (gut > .08 ? .025 + gut * .07 : 0)), low = Math.max(Wh, Ww) * 1.04;
  if (cut.over && !cut.crop) P.box(Tm, 0, 0, .065, ch * 1.06, low, .1, cT, 0, cl);
  /** cloth that hangs from the hips to `d` below them: wide enough for the legs in every pose, trailing when they run */
  const drape = (d: number, w: number, fl: number, thick: number, c: RGB, c2: RGB, l: number, edge?: string, open?: RGB) => {
    const H = mul(Tm, ry(-K.lean * .85)), at = (z: number) => { let f0 = thick * .5, b0 = -thick * .5; for (let n = 0; n < 2; n++) { const h = K.hip[n], m = K.knee[n], e = K.foot[n], q = clamp(z / Math.max(.05, h[2] - m[2])), px = q < 1 ? m[0] * q : lerp(m[0], e[0], clamp((z - h[2] + m[2]) / Math.max(.05, m[2] - e[2]))); f0 = Math.max(f0, px + .092); b0 = Math.min(b0, px - .092); } return [f0, b0 - back * z]; };
    const n = d > .42 ? 3 : d > .2 ? 2 : 1; let z0 = -.05; for (let i = 0; i < n; i++) { const z1 = d * (i + 1) / n, [p0, r0] = at(Math.max(0, z0)), [p1, r1] = at(Math.min(z1, K.hz - .1)), f0 = Math.max(p0, p1), b0 = Math.min(r0, r1), k = lerp(1, fl, (i + .7) / n), z = Math.min(z1, K.hz - .03), g = (f0 - b0) * .5 * (.6 + .4 * k), mid = (f0 + b0) * .5, o = aside * z; if (z <= z0) break; P.box(H, mid, o, -(z0 + z) / 2, g * 2, w * k, z - z0 + .012, i ? c2 : c, 0, l); if (open && fine) P.box(H, mid + g, o, -(z0 + z) / 2, .016, .1, z - z0, open); if (edge && i === n - 1) P.box(H, mid, o, -z + .035, g * 2.04, w * k * 1.02, .06, dye(edge, THIGH)); z0 = z; }
  };
  /** The same cloth on a body that says how it swings (`sway`): a half for each leg, which goes where its thigh goes, and a tail behind that comes after them. Closed skirts have a piece in the middle as well */
  const loose = (d: number, w: number, fl: number, thick: number, c: RGB, c2: RGB, l: number, edge?: string, split = false) => {
    const top = K.hz + .055, lag = clamp(back, -.12, .5), over = clamp(aside, -.15, .15), x0 = -K.lean * .03, wide = (z: number) => w * lerp(1, fl, clamp(z / d)), low = (z: number, k = .5) => Math.max(thick * k + .01, z), rear = [0, 0], fore = [0, 0];
    const seam = split ? .022 : 0, /** a skirt goes along with a leg, a coat is pushed by it */ go = split ? 1 : .82, hems = edge ? dye(edge, THIGH) : c2;
    for (let n = 0; n < 2; n++) { const q = n ? -1 : 1, h = K.hip[n], m = K.knee[n], e = K.foot[n], long = Math.max(.05, Math.hypot(m[0] - h[0], m[1] - h[1], m[2] - h[2])), t = Math.min(1, d / long), y = (z: number) => q * (wide(z) * .25 + seam) + over * z, wy = (z: number) => wide(z) * .5 - seam * 1.4;
      const u = [x0, y(0), top], v = [lerp(h[0], m[0], t) * go, y(t * long) + (m[1] - h[1]) * t * .7, low(lerp(h[2], m[2], t))]; P.limb(F, u, v, thick, wy(t * long * .5), c, BOX, 0, l); let end = v;
      if (d > long + .05) { const r = d - long, k = Math.min(1, r / Math.max(.05, m[2] - e[2])); end = [m[0] * go + Math.min((e[0] - m[0]) * k, 0) * .75 - lag * r * .8, y(d), low(m[2] - r)]; P.limb(F, [v[0], v[1], v[2] + .03], end, thick * .96, wy(d), c2, BOX, 0, l); }
      if (edge) { const b = along(end, d > long + .05 ? v : u, .09); P.limb(F, b, end, thick * 1.05, wy(d) * 1.05, hems); }
      const half = lerp(h[0], m[0], Math.min(1, d * .5 / long)); if (!n || half < rear[0]) rear[0] = half; if (!n || end[0] < rear[1]) rear[1] = end[0]; if (!n || half > fore[0]) fore[0] = half; if (!n || end[0] > fore[1]) fore[1] = end[0]; }
    // the tail: two pieces, the lower one flies further
    const g = thick * .5, fly = split ? 1 : .6, a1 = clamp(lag * 1.9 * fly + .06, -.05, .95), a2 = clamp(lag * 3 * fly + .1, -.1, 1.35), tk = split ? .055 : .1, z1 = d * .5, p1 = [x0 - g * .85, 0, top], p2 = [Math.min(p1[0] - Math.sin(a1) * z1, rear[0] - g * .9), over * z1 * 1.3, low(top - Math.cos(a1) * z1, .3)], p3 = [Math.min(p2[0] - Math.sin(a2) * z1, rear[1] - g * .95), over * d * 1.6, low(p2[2] - Math.cos(a2) * z1, .3)];
    P.limb(F, p1, p2, tk, wide(z1 * .5) * 1.02, c, BOX, 0, l); P.limb(F, [p2[0], p2[1], p2[2] + .02], p3, tk, wide(d) * 1.05, c2, BOX, 0, l); if (edge) P.limb(F, along(p3, p2, .18), p3, tk * 1.15, wide(d) * 1.08, hems);
    if (!split) { const m1 = [x0 + .01, 0, top], m2 = [(rear[0] + fore[0]) * .5 + .012, over * z1, low(top - z1)], m3 = [lerp(rear[1], fore[1], .55) + .012 - Math.max(0, lag) * .05, over * d, low(top - d - .045)]; P.limb(F, m1, m2, thick * 1.02, wide(z1 * .5) * .56, c, BOX, 0, l); P.limb(F, [m2[0], m2[1], m2[2] + .03], m3, thick * 1.04, wide(d) * .6, c2, BOX, 0, l); if (edge) P.limb(F, along(m3, m2, .18), m3, thick * 1.1, wide(d) * .62, hems); }
  };
  const edgeOf = L.stripe || (L.print === 'band' ? L.printCol : undefined);
  if (hem && sw_) loose(hem, Wh * 1.06, cut.flare || 1, Math.max(ch * 1.08, .235), cT, dye(top, THIGH), cl, edgeOf, cut.front === 'open'); else if (hem) drape(hem, Wh * 1.06, cut.flare || 1, Math.max(ch * 1.08, .235), cT, dye(top, THIGH), cl, edgeOf, cut.front === 'open' ? dye(L.legs, THIGH, .8) : undefined);
  if (skirt && !covers) if (sw_) loose(skirt, Wh * 1.04, lc.flare || 1, .23, pants, pants, ll, L.legCol); else drape(skirt, Wh * 1.04, lc.flare || 1, .23, pants, pants, ll, L.legCol);
  // what closes it
  const cI = dye(inner, CHEST), up = !!(L.hood && cut.neck === 'hood');
  if (cut.bib) { const c = L.top2 || '#d8cdb0', v = dye(c, CHEST); P.box(Tm, bx, 0, .27, .035, Wc * .68, .3, v); if (cut.bib === 1) { P.box(Tm, 0, 0, .09, ch * 1.06, low, .14, v); for (const q of [-1, 1]) P.box(Tm, 0, q * Wc * .27, .49, ch * 1.04, .05, .12, v); if (fine) for (const q of [-1, 1]) P.box(Tm, x + .02, q * Wc * .27, .41, .012, .035, .035, dye('#d8b24a', CHEST)); } else { P.box(Tm, 0, 0, .085, ch * 1.05, low, .05, v); const H = mul(Tm, ry(-K.lean * .8 + back * .5 - (s.sit || 0) * 1.1)), k = Math.max(ch * .5, Math.max(K.knee[0][0], K.knee[1][0]) * .5 + .09); P.box(H, k, 0, -.08, .03, Wh * .96, .3, v); if (fine) P.box(H, k + .02, 0, -.06, .012, Wh * .5, .1, dye(c, CHEST, .8)); } }
  else switch (cut.front) {
    case 'open': P.box(Tm, x, 0, .3, .022, Wc * .27, .42, cI); if (gut > .08) P.box(Tm, ch * .5 + .025 + gut * (gut > .45 ? .1 : .07), 0, .175, .022, Wc * .27, .2 + gut * .04, cI); if (cut.belt === undefined && fine) P.box(Tm, x + .004, 0, .095, .022, Wc * .27, .035, dye('#3c2a22', CHEST)); break; case 'zip': P.box(Tm, x, 0, .28, .018, .022, .44, dye(L.glow || '#aab0b8', CHEST), L.glow ? .7 : 0); break;
    case 'buttons': if (fine) { P.box(Tm, x, 0, .28, .012, .045, .42, dye(top, CHEST, .84)); for (let i = 0; i < 4; i++) P.box(Tm, x + .008, 0, .16 + i * .09, .01, .02, .02, dye('#e8e0cc', CHEST)); } break; case 'double': if (fine) for (let i = 0; i < 6; i++) P.box(Tm, x + .004, (i & 1 ? 1 : -1) * .06, .16 + (i >> 1) * .1, .015, .026, .026, dye('#d8b24a', CHEST)); break;
    case 'wrap': P.box(Tm, x + .004, .02, .43, .016, .1, .13, cI); P.box(Tm, x + .008, .075, .4, .02, .05, .26, dye(top, CHEST, .8)); P.box(Tm, x + .008, -.075, .44, .02, .05, .18, dye(top, CHEST, .8)); break; case 'lace': P.box(Tm, x, 0, .42, .016, .06, .2, cI); if (fine) for (let i = 0; i < 3; i++) P.box(Tm, x + .01, 0, .35 + i * .055, .01, .08, .014, dye('#3a2a22', CHEST)); break; }
  if (cut.rings) for (const z of [.13, .24, .35, .45]) if (fine || z > .2) P.box(Tm, 0, 0, z, ch * 1.03, (z > .3 ? Wc : Ww) * 1.02, .02, dye(top, CHEST, .72));
  if (cut.pock && fine) for (const q of [-1, 1]) if (L.topKind === 'hoodie') { if (q > 0) P.box(Tm, x + .01, 0, .15, .03, Wc * .52, .11, dye(top, CHEST, .86)); } else P.box(Tm, x + .006, q * Wc * .29, L.topKind === 'uniform' || L.topKind === 'boiler' ? .4 : .17, .025, Wc * .26, .085, dye(top, CHEST, .82));
  const belt = cut.belt || (cut.over || hem || cut.bib || L.fig!.gut! > .6 ? '' : '#4a2f22'); if (belt) { P.box(Tm, 0, 0, .085, ch * 1.03, Math.max(Ww, Wh) * 1.02, .045, dye(belt, CHEST)); if (fine) P.box(Tm, ch * .52, 0, .085, .02, .05, .045, dye('#d8b24a', CHEST)); }
  if (L.harness) { for (const q of [-1, 1]) P.box(Tm, 0, q * .1, .31, ch * 1.07, .05, .46, dye(L.harness, CHEST)); P.box(Tm, 0, 0, .09, ch * 1.1, low * 1.01, .06, dye(L.harness, CHEST)); P.box(Tm, ch * .53, 0, .32, .02, .2, .04, dye(L.harness, CHEST)); }
  if (L.stripe) P.box(Tm, 0, 0, .27, ch * 1.03, Math.max(Ww, Wc) * 1.02, .05, dye(L.stripe, CHEST), hem ? .3 : .1);
  if (L.print) print(P, Tm, L, x, ch, Ww, Wc, Ws);
  if (L.glow) { for (const q of [-1, 1]) P.box(Tm, x + .004, q * Wc * .4, .3, .014, .016, .36, col(L.glow), .85); P.box(Tm, -x - .004, 0, .44, .014, Wc * .7, .016, col(L.glow), .85); }
  // the collar
  const NK = mul(Tm, tr(.01, 0, .55)); switch (cut.neck) { case 'v': P.box(Tm, ch * .44, 0, .495, .06, .09, .085, dye(L.under || L.skin, CHEST, 1, false)); break; case 'shirt': for (const q of [-1, 1]) P.box(Tm, ch * .36, q * .055, .545, .08, .06, .045, dye(top, CHEST, 1.18)); break; case 'roll': P.cyl(NK, 0, 0, .02, .17, .1, cT, 0, cl); break; case 'high': P.box(Tm, .005, 0, .545, ch * .74, .2, .065, dye(top, CHEST, .84), 0, cl); if (cut.front === 'open') P.box(Tm, ch * .4, 0, .53, .03, .08, .06, cI); break;
    case 'lapel': for (const q of [-1, 1]) P.box(Tm, x + .006, q * Wc * .17, .43, .022, .055, .19, dye(top, CHEST, .72)); P.box(Tm, .0, 0, .54, ch * .8, .2, .04, dye(top, CHEST, .72)); break; case 'fur': P.cyl(NK, 0, 0, .0, .27, .085, dye(L.top2 || '#cbb79a', CHEST), 0, T.fur); break; case 'hood': if (!up) { P.ball(Tm, -ch * .5, 0, .53, .16, .25, .16, dye(top, CHEST, .86), 0, cl); if (fine) for (const q of [-1, 1]) P.box(Tm, x + .004, q * .04, .44, .012, .014, .1, dye('#e6e2d6', CHEST)); } break; }
  if (L.collar) P.box(Tm, ch * .4, 0, .545, .06, .07, .04, dye('#f2ede0', CHEST), .1);
  // neck and head
  P.box(Hm, 0, 0, -.03, .1 + mus * .02, .1 + mus * .02, .13, dye(L.skin, HEAD, .93, false)); if (L.neck && NECKS[L.neck]) pieces(P, mul(Tm, tr(ch * .5 - .12, 0, .55)), NECKS[L.neck], { c: L.neckCol || '#a83a3a', zone: CHEST });
  face(P, Hm, L, s.jaw || 0, husk, up ? 'hood' : L.hat, up ? top : L.hatCol || '#444444'); if (s.face && !husk && fine) mien(P, Hm, L, s.face);
  // arms
  const a = cut.vest || cut.bib ? 1 : cut.arm ?? 1, wa = .11 * B * (1 + (mus - .3) * .4), slv = wa * (cut.sleeve || 1.06), cA = dye(cut.vest ? inner : top, ARM), al = cut.vest ? 1 : cl, half = L.print === 'raglan' && L.printCol ? dye(L.printCol, ARM) : cA, hand = dye(L.gloves || L.skin, ARM, 1, !!L.gloves), rolled = L.rolled && a === 1, bareA = dye(L.skin, ARM, 1, false);
  for (let n = 0; n < 2; n++) { const q = n ? -1 : 1, S = K.sh[n], m = K.elbow[n], e = K.hand[n];
    if (a >= 1) { P.limb(Tm, S, m, slv, slv, half, BOX, 0, al); if (rolled) { P.limb(Tm, m, e, wa * .84, wa * .84, bareA); P.limb(Tm, m, along(m, e, .26), slv * 1.08, slv * 1.08, half, BOX, 0, al); } else { const w2 = (cut.sleeve || 1) > 1.3 ? slv * 1.06 : slv * .87; P.limb(Tm, m, e, w2, w2, half, BOX, 0, al); if (fine) P.limb(Tm, along(m, e, .84), along(m, e, .95), w2 * 1.08, w2 * 1.08, dye(cut.vest ? inner : top, ARM, .76)); } }
    else { P.limb(Tm, S, m, wa, wa, bareA); P.limb(Tm, m, e, wa * .84, wa * .84, bareA); if (a > 0) P.limb(Tm, S, along(S, m, Math.min(1, a * 1.35)), slv * 1.12, slv * 1.12, half, BOX, 0, al); }
    if (cut.rings) P.limb(Tm, along(S, m, .5), along(S, m, .58), slv * 1.03, slv * 1.03, dye(top, ARM, .72)); if (L.stripe && a >= 1) P.limb(Tm, along(m, e, .62), along(m, e, .76), slv, slv, dye(L.stripe, ARM), BOX, .1); if (L.glow && a >= 1) P.limb(Tm, along(S, m, .7), along(S, m, .78), slv * 1.04, slv * 1.04, col(L.glow), BOX, .85); if (L.watch && q === 1 && fine) P.limb(Tm, along(m, e, .8), along(m, e, .9), slv, slv, dye('#22242c', ARM));
    if (soil?.band && q === 1) P.limb(Tm, along(S, m, .45), along(S, m, .8), slv * 1.1, slv * 1.1, mix3(col('#ece6d8'), col(BLOOD), clamp(1 - soil.band) * .5)); P.ball(Tm, e[0], e[1], e[2], .125 + mus * .02, .125 + mus * .02, .13, hand); }
  // what they carry
  if (L.cape) { const H = mul(Tm, mul(tr(-ch * .5 - .02, 0, .5), mul(ry(-K.lean * .7 + back * 1.5 + .06), rx(-aside * 1.5)))), c = dye(L.cape, CHEST), l = Math.min(1, K.hz / .88); P.box(H, 0, 0, -.16, .045, Ws * 1.02, .36, c); P.box(H, -.015, 0, -.5 * l, .05, Ws * 1.12, .36, dye(L.cape, THIGH)); P.box(H, -.03, 0, -.8 * l, .05, Ws * 1.2, .28, dye(L.cape, SHIN)); P.cyl(NK, 0, 0, -.02, .27, .07, dye(L.cape, CHEST, .8)); if (fine) P.box(Tm, x, 0, .5, .02, .05, .04, dye('#d8b24a', CHEST), .1); }
  const Pm = sw_?.pack ? hung(Tm, sw_.pack, 1.7) : Tm, BK = mul(Pm, tr(-ch * .5, 0, 0)); if (L.pack) { pieces(P, BK, PACKS[L.packKind || ''] || PACKS.rucksack, { c: L.pack, zone: CHEST }); if (L.packKind !== 'shield' && L.packKind !== 'quiver') for (const q of [-1, 1]) { P.box(Tm, 0, q * Ws * .32, .535, ch * 1.08, .05, .035, dye(L.pack, CHEST, .7)); P.box(Tm, x + .006, q * Ws * .32, .41, .022, .05, .24, dye(L.pack, CHEST, .7)); } }
  if (L.bag) { const y = .18 * B * hip + .06, Bm = sw_?.pack ? hung(Tm, sw_.pack, 2.4) : Tm; P.box(Bm, .02, y, .03, .16, .1, .2, dye(L.bag, CHEST)); if (fine) P.box(Bm, .02, y + .03, .1, .17, .06, .05, dye(L.bag, CHEST, .72)); P.limb(Tm, [x + .012, y - .06, .1], [x - .01, -.15, .52], .035, .025, dye(L.bag, CHEST, .72)); }
  if (L.gear) for (const g of L.gear) { const [n, c] = g.split(':'), D = GEAR[n]; if (!D) continue; const o: Dress = { c: c || D.col, zone: CHEST }; switch (D.at) {
    case 'belt': o.wide = Math.max(0, low / 2 - .175); pieces(P, Tm, D.art, o); break; case 'front': pieces(P, mul(Tm, tr(x + .004, 0, 0)), D.art, o); break; case 'back': pieces(P, BK, D.art, o); break; case 'head': o.zone = HEAD; pieces(P, Hm, D.art, o); break;
    case 'knees': o.zone = SHIN; for (const m of K.knee) pieces(P, mul(F, tr(m[0], m[1], m[2])), D.art, o); break; case 'elbows': o.zone = ARM; if (fine) for (const m of K.elbow) pieces(P, mul(Tm, tr(m[0], m[1], m[2])), D.art, o); break; case 'arm': { o.zone = ARM; const p = along(K.sh[0], K.elbow[0], .45); pieces(P, mul(Tm, tr(p[0], p[1], p[2])), D.art, o); break; } } }
  if (L.umbrella && !s.fall) { const e = pt(Tm, K.hand[0][0], K.hand[0][1], K.hand[0][2]), U: Frame = [F[0], F[1], 0, F[3], F[4], 0, 0, 0, Math.abs(F[8]) || 1, e[0], e[1], e[2]]; P.box(U, 0, 0, .38, .022, .022, .95, col('#3a3a42')); P.at(CONE, U, -.02, -.05, .84, 1.05, 1.05, .24, col(L.umbrella)); if (fine) P.at(CYL, U, -.02, -.05, .735, 1.06, 1.06, .02, tone(L.umbrella, .72)); }
  if (soil) stains(P, K, soil, x, Ws, Wc, L.hat || up ? .33 : .29);
}
/** what is printed on a top */
function print(P: Parts, F: Frame, L: Look, x: number, ch: number, Ww: number, Wc: number, Ws: number) {
  const c = dye(L.printCol || '#e8e2d4', CHEST), all = (z: number, h: number, w: number) => P.box(F, 0, 0, z, ch * 1.025, w * 1.015, h, c), dot = (y: number, z: number, w: number, h: number, e = 0) => P.box(F, x + .005, y, z, .014, w, h, c, e);
  switch (L.print) {
    case 'stripes': all(.13, .03, Ww); all(.21, .03, Ww); all(.29, .03, Wc); all(.37, .03, Wc); all(.45, .03, Ws); break; case 'band': all(.33, .09, Wc); break; case 'half': all(.185, .195, Ww); break;
    case 'logo': dot(0, .37, .13, .09); break; case 'number': { dot(-.04, .34, .03, .15); dot(.035, .34, .07, .15); P.box(F, -x - .005, -.05, .35, .014, .04, .19, c); P.box(F, -x - .005, .05, .35, .014, .09, .19, c); break; }
    case 'dots': for (let i = 0; i < 9; i++) dot((i % 3 - 1) * .1 + (i > 2 && i < 6 ? .04 : 0), .2 + (i / 3 | 0) * .1, .026, .026); break; case 'sash': for (let i = 0; i < 5; i++) dot(.14 - i * .07, .46 - i * .075, .09, .09); break;
    case 'camo': for (let i = 0; i < 10; i++) { const s = i & 1 ? 1 : -1, y = (hash(i, 3) - .5) * Wc * .8, z = .12 + hash(i, 5) * .36; P.box(F, s * (x + .003), y, z, .012, .08 + hash(i, 7) * .07, .05, c); } break;
    case 'flowers': for (let i = 0; i < 8; i++) { const s = i & 1 ? 1 : -1; P.box(F, s * (x + .004), (hash(i, 13) - .5) * Wc * .85, .12 + hash(i, 15) * .36, .012, .035, .035, c); } break;
    case 'star': dot(0, .35, .14, .035); dot(0, .35, .04, .14); dot(0, .35, .08, .08); break; case 'heart': dot(-.03, .375, .05, .05); dot(.03, .375, .05, .05); dot(0, .345, .07, .05); dot(0, .315, .03, .03); break; case 'cross': dot(0, .35, .035, .2); dot(0, .38, .13, .035); break;
    case 'neon': dot(0, .4, .2, .02, .9); dot(-.06, .34, .08, .02, .9); dot(.05, .3, .1, .02, .9); break; }
}
/** skull, jaw, eyes and everything worn on the head */
function face(P: Parts, H: Frame, L: Look, jaw: number, husk: boolean, hat: string | undefined, hatCol: string) {
  const f = L.fig!, w = f.face || 1, jw = (f.jaw || 1) * w, c = dye(L.skin, HEAD, 1, false), sh = dye(L.skin, HEAD, .84, false), gap = .05 * (f.gap || 1) * (.6 + w * .4), old = clamp(((f.age || 30) - 48) / 30), shut = !!hat && SHUT.has(hat), open = !hat || OPEN.has(hat), mask = L.mask ? MASKS[L.mask] : undefined, cut = HAIR[f.cut || L.hairStyle] || HAIR.short;
  P.ball(H, .01, 0, .12, .25, .23 * w, .27, c); P.box(H, .05, 0, .045 - jaw * .05, .15, .135 * jw, .095, c); if (jw > 1.04 && fine) P.box(H, .03, 0, .05 - jaw * .03, .1, .175 * jw, .07, c); if (jaw) P.box(H, .125, 0, .055 - jaw * .02, .02, .08, .05 + jaw * .06, col('#2a0f12'));
  const n = f.nose || 1, px = husk ? .125 : .126, ez = .125; P.box(H, .13 + n * .006, 0, .092, .035 + n * .008, .026 + n * .009, .04 + n * .012, fine > 1 ? sh : c); if (fine > 1) P.box(H, .134 + n * .006, 0, .115, .02, .024, .06, c);
  if (husk) for (const q of [-1, 1]) P.box(H, px, q * gap, ez, .02, .03, .035, col('#d9d3b0'), .12);
  else { const lid = f.lid || 1, eye = f.eye || '#3a2a20'; for (const q of [-1, 1]) if (fine > 1) { P.box(H, .121, q * gap, ez, .02, .052, .03 * lid, col('#efe9de'), .06); P.box(H, .124, q * gap, ez, .02, .024, .03 * lid, tone(eye, 1.1), .05); P.box(H, .1255, q * gap, ez, .02, .011, .014, col('#120e10')); P.box(H, .123, q * gap, ez + .018 * lid, .022, .056, .008, tone(L.skin, .5)); if (old > .3) P.box(H, .118, q * gap, ez - .024, .02, .05, .006, sh); } else P.box(H, px, q * gap, ez, .02, .026, .034 * lid, tone(eye, .5));
    const b = f.brow ?? 1; if (b > .2) for (const q of [-1, 1]) P.box(H, .125, q * (gap + .003), .162, .022, .05, .007 + b * .006, dye(hairless(L) ? '#5a463a' : L.hair, HAIRY, .85, false));
    if (fine) { const m = (f.mouth || 1) * .062; if (fine > 1) { P.box(H, .121, 0, .046 - jaw * .02, .02, m, .008, tone(L.skin, .45)); P.box(H, .122, 0, .036 - jaw * .05, .02, m * .8, .012, f.lips ? col(f.lips) : mix3(col(L.skin), col('#a04848'), .3)); } else if (f.lips) P.box(H, .121, 0, .04 - jaw * .04, .02, m * .9, .016, col(f.lips)); } }
  if (!shut) { const e = f.ears || 1; for (const q of [-1, 1]) P.ball(H, -.005, q * .117 * w, .112, .05 * e, .03, .07 * e, c); }
  if (f.marks) for (const m of f.marks) mark(P, H, L, m, gap, w);
  if (fine > 1 && old > .2) { P.box(H, .121, 0, .2, .02, .11, .005, sh); if (old > .5) P.box(H, .124, 0, .185, .02, .09, .005, sh); for (const q of [-1, 1]) P.box(H, .118, q * .045, .07, .02, .007, .035, sh); }
  // hair, beard, hat
  hair = L.hair; if (!shut) pieces(P, H, cut, { c: L.hair, t: f.tip || L.hair, zone: HAIRY, hat: !open });
  if (L.beard && !(mask && L.mask !== 'cloth')) pieces(P, jaw ? mul(H, tr(0, 0, -jaw * .03)) : H, BEARDS[f.shave || 'full'] || BEARDS.full, { c: L.beard, zone: HAIRY }); if (L.band) P.box(H, -.008, 0, .195, .278, .268 * w, .045, dye(L.band, HEAD));
  if (L.specs || L.glasses) pieces(P, H, SPECS[L.specs || 'round'] || SPECS.round, { c: L.specCol || '#2a2a30', zone: HEAD }); if (mask) pieces(P, H, mask, { c: L.maskCol || '#5a6a78', t: L.glow || '#d8b24a', zone: HEAD });
  if (hat && HATS[hat]) pieces(P, H, HATS[hat], { c: hatCol, t: L.hatTrim, zone: HEAD });
}
const hairless = (L: Look) => L.hairStyle === 'bald' && (!L.fig!.cut || L.fig!.cut === 'bald');
function mark(P: Parts, H: Frame, L: Look, m: string, gap: number, w: number) {
  const dark = tone(L.skin, .68), b = (x: number, y: number, z: number, sy: number, sz: number, c: RGB) => P.box(H, x, y, z, .02, sy, sz, c);
  switch (m) { case 'freckles': if (fine > 1) for (const [y, z] of [[.045, .088], [.065, .096], [.058, .078], [.03, .1]]) { b(.117, y, z, .009, .009, dark); b(.117, -y, z + .004, .009, .009, dark); } break; case 'scar': b(.126, gap, .165, .012, .06, tone(L.skin, 1.35)); b(.122, gap, .09, .011, .035, tone(L.skin, 1.35)); break; case 'cheekscar': if (fine) b(.113, -.066, .08, .05, .01, tone(L.skin, .62)); break; case 'mole': if (fine > 1) b(.12, -.045, .06, .013, .013, tone(L.skin, .4)); break;
    case 'blush': if (fine > 1) for (const q of [-1, 1]) b(.113, q * .066, .085, .035, .022, mix3(col(L.skin), col('#d8605a'), .34)); break; case 'paint': for (const q of [-1, 1]) b(.119, q * .06, .092, .06, .02, col('#1f2024')); break; case 'stripes': for (const q of [-1, 1]) b(.121, q * gap, .125, .022, .12, col(L.glow || '#c0392b')); break; case 'tattoo': if (fine) { P.box(H, .05, .098 * w, .07, .05, .02, .05, col('#2b3a4a')); P.box(H, .02, .105 * w, .1, .02, .02, .06, col('#2b3a4a')); } break; case 'plaster': b(.119, .062, .085, .05, .022, col('#e8c9a0')); break;
    case 'birthmark': if (fine) b(.114, .07, .1, .04, .04, mix3(col(L.skin), col('#8a3a44'), .4)); break; case 'vitiligo': b(.121, -.045, .13, .055, .065, tone(L.skin, 1.5)); b(.116, .04, .06, .05, .035, tone(L.skin, 1.5)); break; case 'liner': if (fine) for (const q of [-1, 1]) b(.123, q * gap, .142, .06, .01, col('#17151c')); break; }
}
/** splashes of mud, blood and lying snow, at the same places as long as the seed stays */
function stains(P: Parts, K: Bones, o: Soil, x: number, Ws: number, Wc: number, crown: number) {
  const sd = o.seed || 1, r = (n: number) => hash(sd, n, 77), { F, Tm, Hm } = K;
  const bl = o.blood || 0; if (bl > .04) { const c = col(o.bloodCol || BLOOD), n = Math.ceil(bl * 9); for (let i = 0; i < n; i++) { const g = .035 + r(i * 5) * .06 * (.6 + bl), y = (r(i * 5 + 1) - .5) * Wc * .85, z = .1 + r(i * 5 + 2) * .4; if (i % 5 === 3) { const l = i & 2 ? 1 : 0, p = along(K.elbow[l], K.hand[l], .2 + r(i * 5 + 3) * .6); P.ball(Tm, p[0], p[1], p[2], .12, .125, g * 1.6, c); } else if (i % 5 === 4) { const l = i & 1, p = along(K.hip[l], K.knee[l], .3 + r(i * 5 + 3) * .6); P.box(F, p[0] + .068, p[1], p[2], .02, g, g * 1.4, c); } else { const s = i % 7 === 5 ? -1 : 1; P.box(Tm, s * (x + .004), y, z, .02, g, g * (.8 + r(i * 5 + 4)), c); if (fine && r(i * 5 + 3) > .5) P.box(Tm, s * (x + .004), y + .01, z - g, .018, .015, g, c); } } if (bl > .45) { P.box(Hm, .116, (r(91) - .5) * .1, .07 + r(92) * .1, .02, .035, .03, c); if (fine > 1) P.box(Hm, .118, (r(93) - .5) * .12, .06 + r(94) * .12, .02, .014, .014, c); } }
  const m = o.mud || 0; if (m > .12 && fine) { const n = Math.ceil(m * 6); for (let i = 0; i < n; i++) { const l = i & 1, a = K.knee[l], b = K.foot[l], p = along(a, b, r(i + 40) * .8), q = i % 3 ? .066 : -.066; P.box(F, p[0] + q, p[1] + (r(i + 50) - .5) * .06, p[2], .02, .05, .05 + m * .03, mudC); } if (m > .5) P.box(Tm, (sd & 1 ? 1 : -1) * (x + .004), (r(60) - .5) * .2, .2, .02, .12, .1, mudC); }
  const w = o.snow || 0; if (w > .08) { const c = [.93, .95, 1]; P.box(Tm, -.01, 0, .54, .17, Ws * (.45 + w * .5), .02 + w * .03, c); P.ball(Hm, -.03, 0, crown - .035, .2 * (.6 + w * .4), .2 * (.6 + w * .4), .05 + w * .05, c); }
}

// ---------- weapons on the body ----------
/** how each kind of weapon hangs when it is not in the hand: long ones across the back, short ones on the belt */ const SHORT = new Set(['pistol', 'machete', 'knife']);
/** Draws weapons that are carried but not held. */
export function carried(P: Parts, K: Bones, L: Look, list: WLook[], sway?: [number, number]) {
  let n = 0; const Tm = sway ? hung(K.Tm, sway, 1.5) : K.Tm, d = L.pack || L.cape ? .3 : .17, w = .21 * (L.build || 1) * (L.fig?.hip || 1);
  for (const q of list) { if (!q || q.base === 'fists') continue; if (SHORT.has(q.base)) weapon(P, mul(Tm, mul(tr(.02, -w, .02), ry(1.45))), q, 0, 1.1); else { const s = n++ ? -1 : 1; weapon(P, mul(Tm, mul(tr(-d - n * .03, s * -.17, .06), mul(rz(Math.PI / 2), mul(ry(-1.05), rx(Math.PI / 2))))).map((v, i) => (i > 2 && i < 6 ? v * s : v)) as Frame, q, 0, 1); } }
}
