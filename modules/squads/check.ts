import { LINES, type Content, type Plan, type Slip } from './types';

/** finds what is wrong with the content of a game */
export function checkSquads(C: Content, item?: (k: string) => boolean): string[] {
  const bad: string[] = [], S: Slip[] = ['charge', 'shot', 'quit', 'side'], P: Plan[] = ['pincer', 'pin', 'hold', 'bait', 'rush']; if (!Object.values(C.traits).some((t) => t.w > 0)) bad.push('no trait can be picked');
  for (const [k, t] of Object.entries(C.traits)) { if (!(t.w >= 0)) bad.push(`trait ${k}: w must be 0 or more`); if (Math.abs(t.nerve) > 1 || t.push < 0 || t.push > 1 || t.bribe < 0 || t.bribe > 1) bad.push(`trait ${k}: a number is out of range`); for (const s of t.slips) if (!S.includes(s)) bad.push(`trait ${k}: there is no slip ${s}`); }
  for (const l of LINES) if (!C.says[l]?.length || C.says[l].some((s) => !s.trim())) bad.push(`nothing to say for ${l}`); for (const k of Object.keys(C.plans)) if (!P.includes(k as Plan)) bad.push(`there is no plan ${k}`); if (!P.some((p) => C.plans[p] > 0)) bad.push('no plan can be picked');
  if (C.bribe) { if (!(C.bribe.price > 0) || !(C.bribe.secs > 0)) bad.push('a bribe needs a price and seconds'); if (item && !item(C.bribe.pay)) bad.push(`a bribe is paid with ${C.bribe.pay}, which is no item`); } for (const [k, c] of Object.entries(C.camps || {})) if (c.plan && !P.includes(c.plan)) bad.push(`camp ${k}: there is no plan ${c.plan}`);
  return bad;
}
