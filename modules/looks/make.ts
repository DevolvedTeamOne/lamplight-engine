// Makes people: a body, a face, hair and clothes that go together, from a number and what is known about them. The same number and facts always give
// the same person. Nothing here needs a browser.
import type { Look } from '../../src/api';
import { Rng, clamp, col, hash } from '../../src/util';
import { CUTS, LEGS, OPEN, styleOf, type Fig } from '../../src/wear';
import type { Dye, Maybe, Outfit, Sky, Wardrobe, Who } from './types';

export const F_CUTS = ['long', 'wavy', 'bob', 'pony', 'highpony', 'bun', 'braid', 'curly', 'fringe', 'halfup', 'pixie', 'afro', 'puffs', 'twinbuns', 'topknot', 'dreads', 'locs', 'pigtails', 'side'], M_CUTS = ['short', 'short', 'crop', 'side', 'slick', 'messy', 'buzz', 'undercut', 'curly', 'afro', 'thin', 'bald', 'mullet', 'dreads', 'cornrows', 'locs', 'long', 'topknot', 'spiky'];
/** haircuts for tight curls, which come with dark hair more often than not */ const COILS = new Set(['afro', 'puffs', 'locs', 'cornrows', 'dreads']);
const TINTED = ['#b8605a', '#a04048', '#8a2f3a', '#c8707a', '#7a3a4a'];
export const far = (a: string, b: string) => { const p = col(a), q = col(b); return Math.abs(p[0] - q[0]) * 1.1 + Math.abs(p[1] - q[1]) * 1.3 + Math.abs(p[2] - q[2]) * .8; };
const dyes = (W: Wardrobe, d: Dye[]) => d.map((n) => (n[0] === '#' ? [n] : W.palettes[n] || []));
/** one colour: first a palette, then a colour of it, so that a long palette is not picked more often */
export function pickDye(r: Rng, W: Wardrobe, d: Dye[], not: (string | undefined)[] = [], gap = .34): string { const L = dyes(W, d).filter((l) => l.length); if (!L.length) return '#777777'; let c = ''; for (let i = 0; i < 8; i++) { c = r.pick(r.pick(L)); if (not.every((n) => !n || far(n, c) > gap)) break; } return c; }
const round = (v: number) => Math.round(v * 100) / 100;

/** Body and face. Does not depend on the clothes, so the same person can change them */
export function body(who: Who, W: Wardrobe, o?: Outfit): Pick<Look, 'skin' | 'hair' | 'hairStyle' | 'beard' | 'build' | 'height' | 'fig'> {
  const r = new Rng(hash(who.seed, 11, 401)), n = (a: number, b: number) => round(a + (b - a) * (r.f() + r.f()) / 2), fem = who.body ? who.body === 'f' : r.ch(.5), age = Math.round(who.age ?? (r.ch(.16) ? r.r(58, 86) : r.r(18, 60))), old = clamp((age - 52) / 28);
  const skin = r.pick(W.skins), k = W.skins.indexOf(skin) / Math.max(1, W.skins.length - 1), big = r.f(), gut = big > .8 ? round(r.r(.4, 1)) : big > .5 ? round(r.r(.05, .4)) : 0, mus = round(clamp(r.f() * r.f() * 1.2 + (fem ? .1 : .22) - old * .25));
  const fig: Fig = { age, sho: round((fem ? n(.86, 1.02) : n(.94, 1.16)) + mus * .04), hip: round((fem ? n(.98, 1.2) : n(.88, 1.06)) + gut * .06), leg: n(.94, 1.07), gut, mus, bust: fem ? n(.15, 1) : 0, stoop: round(old * r.r(.1, 1)), face: n(.86, 1.14), jaw: round((fem ? n(.78, 1.02) : n(.88, 1.24)) + gut * .06), nose: n(.6, 1.5), ears: n(.8, 1.35), mouth: n(.75, 1.25), gap: n(.86, 1.14), lid: n(.75, 1.25), brow: round(fem ? r.r(.3, 1.1) : r.r(.6, 1.9)), eye: k > .55 ? r.pick(W.eyes.slice(0, 2).concat(W.eyes[6] || W.eyes[0])) : r.pick(W.eyes) };
  // hair: the darker the skin, the more often dark hair and tight curls
  let hair = r.f() < k * 1.15 ? r.pick(W.hairs.slice(0, 3)) : r.pick(W.hairs); const wild = o?.dyed ?? (age < 45 ? .08 : .02); if (r.ch(old * .95 + (age > 40 ? .12 : 0))) hair = r.pick(W.greys); else if (W.dyed.length && r.ch(wild)) hair = r.pick(W.dyed);
  let cut = 'short'; for (let i = 0; i < 6; i++) { cut = r.pick(o?.hair && r.ch(.8) ? o.hair : fem ? F_CUTS : M_CUTS); if (COILS.has(cut) && k < .4 && !o?.hair && r.ch(.85)) continue; if ((cut === 'thin' || cut === 'bald') && (fem || age < 34)) continue; if (['pigtails', 'twinbuns', 'puffs'].includes(cut) && age > 45) continue; break; }
  if (!fem && age > 50 && r.ch(.3)) cut = r.pick(['thin', 'bald', 'thin']); fig.cut = cut; if (r.ch(wild * .6 + .03) && W.dyed.length) fig.tip = r.pick(W.dyed);
  let beard: string | undefined; if (!fem && r.ch(.52)) { fig.shave = r.pick(age < 26 ? ['stubble', 'stubble', 'moustache', 'goatee'] : ['stubble', 'stubble', 'full', 'full', 'goatee', 'moustache', 'burns', 'handlebar', age > 40 ? 'long' : 'full']); beard = W.dyed.includes(hair) ? r.pick(W.hairs) : hair; }
  if (fem && r.ch(.45)) fig.lips = r.pick(TINTED); const m: string[] = []; if (k < .5 && r.ch(.2)) m.push('freckles'); if (r.ch(.1)) m.push('mole'); if (fem && r.ch(.2)) m.push('blush'); if (r.ch(.03)) m.push('birthmark'); if (k > .4 && r.ch(.03)) m.push('vitiligo'); if (r.ch(.04)) m.push(r.pick(['scar', 'cheekscar', 'plaster'])); if (o?.marks && r.ch(o.marks[0])) m.push(r.pick(o.marks[1])); if (m.length) fig.marks = [...new Set(m)];
  return { skin, hair, hairStyle: styleOf(cut), ...(beard ? { beard } : {}), build: round((fem ? n(.84, 1.04) : n(.92, 1.14)) + gut * .08), height: round((fem ? n(.89, 1.03) : n(.94, 1.12)) - old * .03), fig };
}
/** does this outfit suit them? 0 not at all, 1 as well as anybody, 2 it is what they wear at work */
export function suits(o: Outfit, w: Who, fem: boolean, age: number): number {
  const f = o.for; if (!f) return w.trade || w.style || w.place ? .6 : 1; if (f.body && (f.body === 'f') !== fem) return 0; if (f.age && (age < f.age[0] || age > f.age[1])) return 0; if (f.temp && w.temp && !f.temp.includes(w.temp)) return 0;
  if (w.trade && f.trade?.includes(w.trade)) return 2; if (w.style && f.style?.includes(w.style)) return 2; if (!f.style && (f.trade || f.place)) return w.place && f.place?.includes(w.place) && !w.trade ? 1.5 : 0; if (w.style && f.style) return 0; if (f.style && !w.style) return f.style.includes('casual') ? 1 : .25; return 1;
}
export function outfitFor(who: Who, W: Wardrobe, fem: boolean, age: number): [string, Outfit] {
  const all = Object.entries(W.outfits); if (who.outfit && W.outfits[who.outfit]) return [who.outfit, W.outfits[who.outfit]]; const S = who.side ? W.sides?.[who.side] : undefined; if (S?.outfits?.length) { const k = S.outfits[Math.floor(hash(who.seed, 13, 402) * S.outfits.length)]; if (W.outfits[k]) return [k, W.outfits[k]]; }
  const rated = all.map(([k, o]) => [k, o, suits(o, who, fem, age)] as const), best = rated.some((q) => q[2] >= 2), L = rated.filter((q) => q[2] > 0 && (!best || q[2] >= 2)); if (!L.length) return all[0]; let v = hash(who.seed, 12, 402) * L.reduce((s, q) => s + (q[1].w ?? 1) * q[2], 0); for (const q of L) { v -= (q[1].w ?? 1) * q[2]; if (v <= 0) return [q[0], q[1]]; } return [L[0][0], L[0][1]];
}
/** Puts an outfit on somebody */
export function clothe(base: Pick<Look, 'skin' | 'hair' | 'hairStyle'> & Partial<Look>, o: Outfit, W: Wardrobe, seed: number, side?: string): Look {
  const r = new Rng(hash(seed, 21, 403)), fem = (base.fig?.bust || 0) > 0, some = (m: Maybe | undefined, d: Dye[] = ['dark']): [string, string] | null => (m && r.ch(m[0]) ? [r.pick(m[1]), pickDye(r, W, m[2] || d)] : null);
  const skirts = (k: string) => !!LEGS[k]?.skirt || k === 'hotpants', gowns = (k: string) => !!(CUTS[k]?.light && (CUTS[k].hem || 0) > .3), tops = o.top.filter((k) => fem || !(gowns(k) || k === 'crop' || k === 'blouse')), legs = o.legs.filter((k) => fem || !skirts(k) || k === 'kilt'), shoes = o.shoes.filter((k) => fem || (k !== 'heel' && k !== 'flat'));
  const topKind = r.pick(tops.length ? tops : o.top), legKind = r.pick(legs.length ? legs : o.legs), C = CUTS[topKind] || CUTS.jacket, top = pickDye(r, W, o.dyes, [base.skin]), L: Look = { ...base, top, topKind, legs: '', shoes: '' } as Look;
  L.legs = pickDye(r, W, o.legDyes, [top]); if (topKind === 'suit' && r.ch(.8)) L.legs = top; if (legKind !== 'trousers') L.legKind = legKind; if (o.side && LEGS[legKind]?.side) L.legCol = pickDye(r, W, o.side, [L.legs]); if (o.socks && r.ch(o.socks[0])) L.socks = pickDye(r, W, o.socks[1], [L.legs]);
  L.shoeKind = r.pick(shoes.length ? shoes : o.shoes); L.shoes = pickDye(r, W, o.shoeDyes, [], 0); if (L.shoeKind === 'shoe') delete L.shoeKind;
  if (C.bib || o.second) L.top2 = pickDye(r, W, o.second || ['pale'], [top]); if (C.bib === 1) L.legs = L.top2!; if (o.under && (C.front === 'open' || C.front === 'wrap' || C.front === 'lace' || C.vest || C.neck === 'v')) L.under = pickDye(r, W, o.under, [top], .4);
  if (o.cloth && !C.tex && r.ch(o.cloth[0])) L.cloth = r.pick(o.cloth[1]); else if (o.print && r.ch(o.print[0]) && C.front !== 'open' && !C.bib) { L.print = r.pick(o.print[1]); L.printCol = pickDye(r, W, o.print[2] || ['pale'], [top], .4); }
  const hat = some(o.hat); if (hat) { L.hat = hat[0]; L.hatCol = hat[1]; if (r.ch(.5)) L.hatTrim = pickDye(r, W, ['pale', 'loud', 'dark'].filter((k) => W.palettes[k]), [hat[1]]); } const specs = some(o.specs); if (specs && !(hat && ['helmet', 'greathelm'].includes(hat[0]))) { L.specs = specs[0]; L.specCol = specs[1]; }
  const mask = some(o.mask); if (mask) { L.mask = mask[0]; L.maskCol = mask[1]; } const neck = some(o.neck, ['loud']); if (neck) { L.neck = neck[0]; L.neckCol = neck[0] === 'chain' ? undefined : neck[1]; if (!L.neckCol) delete L.neckCol; if (neck[0] === 'tie' || neck[0] === 'bow') L.under ||= pickDye(r, W, ['pale']); }
  const pack = some(o.pack, ['earth']); if (pack) { L.packKind = pack[0]; L.pack = pack[1]; } else if (o.bag && r.ch(o.bag[0])) L.bag = pickDye(r, W, o.bag[1]); if (o.gloves && r.ch(o.gloves[0])) L.gloves = pickDye(r, W, o.gloves[1]); if (o.cape && r.ch(o.cape[0])) L.cape = pickDye(r, W, o.cape[1], [top]); if (o.glow && r.ch(o.glow[0])) L.glow = pickDye(r, W, o.glow[1]); if (mask && L.mask === 'half' && L.glow === undefined && o.glow) L.glow = pickDye(r, W, o.glow[1]);
  if (o.gear) { const n = o.gear[0] >= 1 ? 1 + Math.floor(r.f() * 3) : r.ch(o.gear[0]) ? 1 + +r.ch(.3) : 0, g = new Set<string>(); for (let i = 0; i < n; i++) g.add(r.pick(o.gear[1])); if (g.size) L.gear = [...g]; } if (o.worn) L.worn = round(r.r(o.worn[0], o.worn[1])); if (r.ch(.12) && C.arm === 1 && !C.hem) L.rolled = true; if (r.ch(.2)) L.watch = true;
  const S = side ? W.sides?.[side] : undefined; if (S) { const c = r.pick(S.dyes); if (r.ch(.6)) L.top = c; else if (L.hat) L.hatCol = c; else { L.neck ||= 'kerchief'; L.neckCol = c; } if (S.second && r.ch(.7)) L.top2 = L.under = r.pick(S.second); L.gear = [...new Set([...(L.gear || []), 'armband:' + S.dyes[0], ...(S.gear || [])])]; }
  if (o.fix) Object.assign(L, o.fix); if (C.arm !== 1) delete L.rolled; for (const k in L) if ((L as any)[k] === undefined) delete (L as any)[k]; return L;
}
/** A whole person */
export function make(who: Who, W: Wardrobe): Look { const b = body(who, W), fem = (b.fig!.bust || 0) > 0, [, o] = outfitFor(who, W, fem, b.fig!.age!), q = o.hair || o.dyed || o.marks ? body({ ...who, body: fem ? 'f' : 'm' }, W, o) : b; if (q !== b) q.fig!.age = b.fig!.age; return clothe(q, o, W, who.seed, who.side); }

// ---------- nobody looks copied ----------
/** What one sees from across the street, 0 for twins, about 1 for strangers */
export function differ(a: Look, b: Look): number { const h = (l: Look) => (l.hat && !OPEN.has(l.hat) ? l.hat : l.fig?.cut || l.hairStyle), hc = (l: Look) => (l.hat && !OPEN.has(l.hat) ? l.hatCol || '#444444' : l.hair), c = (p: string, q: string) => Math.min(1, far(p, q) / .8); return .26 * c(a.top, b.top) + .12 * +(a.topKind !== b.topKind) + .16 * c(a.legs, b.legs) + .06 * +((a.legKind || '') !== (b.legKind || '')) + .14 * +(h(a) !== h(b)) + .14 * c(hc(a), hc(b)) + .08 * c(a.skin, b.skin) + .04 * +(!!(a.pack || a.bag || a.cape) !== !!(b.pack || b.bag || b.cape)) + .1 * Math.min(1, (Math.abs((a.build || 1) - (b.build || 1)) + Math.abs((a.height || 1) - (b.height || 1))) * 5); }
export const ALIKE = .24;
/** The number to make somebody from, so that they do not look like the ones in `others`: their own, or the next one that is different enough */
export function apart(who: Who, W: Wardrobe, others: Look[]): [look: Look, seed: number] { let best: [Look, number] | null = null, far = -1; for (let i = 0; i < 6; i++) { const seed = i ? Math.floor(hash(who.seed, i, 409) * 4e9) : who.seed, l = make({ ...who, seed }, W), d = others.reduce((m, q) => Math.min(m, differ(l, q)), 9); if (d >= ALIKE) return [l, seed]; if (d > far) { far = d; best = [l, seed]; } } return best!; }
/** Many people at once, none like another */ export function crowd(n: number, W: Wardrobe, who: (i: number) => Who): Look[] { const L: Look[] = []; for (let i = 0; i < n; i++) L.push(apart(who(i), W, L)[0]); return L; }

// ---------- weather ----------
/** what they would change for the weather: 0 nothing, 1 cold, 2 rain, 3 both */ export const skyOf = (s: Sky | null | undefined) => (s ? (s.cold > .5 || (s.snow || 0) > .15 ? 1 : 0) + (s.rain > .22 ? 2 : 0) : 0);
const hatless = (L: Look) => !L.hat || OPEN.has(L.hat), working = (L: Look) => !!CUTS[L.topKind]?.bib || ['uniform', 'armor', 'mail'].includes(L.topKind);
/** What they put on before they go out: a coat, a scarf, a hat over their own clothes. The same person always owns the same ones */
export function wrap(L: Look, seed: number, kind: number, W: Wardrobe): Look {
  if (!kind) return L; const r = new Rng(hash(seed, 31, 404)), o: Look = { ...L }, a = r.f(), b = r.f(), c = r.f(), d = r.f(), C = CUTS[L.topKind] || {}, over = (cuts: string[], ds: Dye[]) => { o.topKind = r.pick(cuts); o.under = L.top; o.top = pickDye(r, W, ds, [L.legs]); for (const k of ['top2', 'cloth', 'print', 'printCol', 'rolled', 'harness', 'cape'] as const) delete o[k]; }, light = !(C.fat && C.fat > 1.1) && !working(L) && !C.hem;
  if (kind & 1 && W.cold) { if (light && a < .85) over(W.cold.coats, W.cold.dyes); if (hatless(L) && b < .6) { o.hat = r.pick(W.cold.hats); o.hatCol = pickDye(r, W, W.cold.dyes, [o.top]); } if (!L.neck && c < .55) { o.neck = r.pick(W.cold.necks); o.neckCol = pickDye(r, W, W.cold.dyes, [o.top]); } if (!L.gloves && d < .6) o.gloves = pickDye(r, W, W.cold.dyes); if (o.legKind && ['shorts', 'capri', 'hotpants'].includes(o.legKind)) delete o.legKind; if (o.legKind && LEGS[o.legKind]?.skirt) o.socks ||= '#2c2c36'; if (o.shoeKind === 'sandal') o.shoeKind = 'boot'; }
  else if (kind & 2 && W.rain && light && !shaded(L, seed, W) && a < .55) over(W.rain.coats, W.rain.dyes);
  return o;
}
/** does this one own an umbrella? */ const shaded = (L: Look, seed: number, W: Wardrobe) => !!W.rain?.umbrellas.length && !L.mask && !working(L) && hash(seed, 33, 404) < W.rain.share;
/** What they do as soon as it rains on them: the hood goes up, or an umbrella opens if a hand is free */
export function shelter(L: Look, seed: number, W: Wardrobe, free = true): Look {
  if (free && shaded(L, seed, W)) return { ...L, umbrella: pickDye(new Rng(hash(seed, 34, 404)), W, W.rain!.umbrellas) }; if (CUTS[L.topKind]?.neck === 'hood' && !L.hood && hatless(L)) return { ...L, hood: true }; return L;
}

// ---------- from a plain look to a detailed one ----------
/** Gives a plain look a body and a face of its own and leaves its colours and clothes alone. mix: people who share one look, such as the guards of a gang, also get skin and hair of their own */
export function flesh(L: Look, seed: number, W: Wardrobe, mix = false): Look {
  if (L.fig) return L; const women = ['long', 'bun', 'pony'].includes(L.hairStyle), men = !!L.beard || ['mullet', 'thin', 'bald'].includes(L.hairStyle), grey = far(L.hair, '#b9b9bd') < .4, who: Who = { seed, body: mix ? undefined : women || L.topKind === 'dress' ? 'f' : men ? 'm' : undefined, age: mix ? undefined : grey ? 60 + hash(seed, 3, 405) * 22 : ['thin', 'bald'].includes(L.hairStyle) ? 36 + hash(seed, 3, 405) * 22 : 19 + hash(seed, 3, 405) * 32 }, b = body(who, W), r = new Rng(hash(seed, 41, 405)), o: Look = { ...L, fig: b.fig }, f = o.fig!;
  if (mix) Object.assign(o, { skin: b.skin, hair: b.hair, hairStyle: b.hairStyle, build: b.build, height: b.height }, b.beard ? { beard: b.beard } : { beard: undefined }); else { const fem = (f.bust || 0) > 0, same = { short: fem ? ['pixie', 'side', 'crop', 'bob', 'fringe'] : ['short', 'crop', 'side', 'messy', 'slick', 'undercut'], long: ['long', 'wavy', 'halfup'], bun: ['bun', 'topknot'], bald: ['bald'], curly: ['curly', 'afro', 'curly'], pony: ['pony', 'highpony', 'braid'], mullet: ['mullet'], thin: ['thin'] }[L.hairStyle] || ['short']; f.cut = r.pick(same); delete f.tip; o.build = round((L.build || 1) * (.94 + r.f() * .12)); o.height = round((L.height || 1) * (.94 + r.f() * .12)); if (L.beard) f.shave ||= r.pick(['full', 'full', 'goatee', 'stubble', 'long']); }
  if (L.belly) { f.gut = 1; delete o.belly; } if (!o.beard) { delete o.beard; delete f.shave; } if (!o.shoeKind) o.shoeKind = r.pick(['shoe', 'boot', 'sneaker']); if (o.shoeKind === 'shoe') delete o.shoeKind; if (!o.legKind && o.topKind !== 'dress' && r.ch(.45)) o.legKind = r.pick(['jeans', 'cargo', 'wide']); return o;
}
