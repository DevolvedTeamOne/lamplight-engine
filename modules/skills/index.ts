// The skill web and the skill cards: points, sockets, slots, recharging and saving. What the nodes and cards are is in game/skills.ts.
import type { Game, Module } from '../../src/api';
import type { Rng } from '../../src/util';
import { CARDS, CURSE, LINKS, NODES, NodeDef, RARITY_ODDS, RARITY_POWER } from '../../game/skills';
import { WebScreen } from './screen';
export { cardArt, drawSlots } from './screen';

/** A card the player carries. id names its entry in CARDS. */
export interface Card { kind: 'skill'; uid: number; id: string; region: string; rarity: string; name: string; cd?: number; cdMax?: number }
export const ROOM = 24, SLOTS = 4;

let G: Game | null = null, screen: WebScreen | null = null, uid = 1;
/** nodes the player owns, cards pinned in sockets by node id, cards not in use, and the four slots */
export const owned = new Set<string>(['core']);
export const pins: Record<string, Card> = {};
export const loose: Card[] = [];
export const slots: (Card | null)[] = [null, null, null, null];
export const byId = new Map<string, NodeDef>(NODES.map((n) => [n.id, n]));
export const linked = new Map<string, string[]>(NODES.map((n) => [n.id, []]));
for (const [a, b] of LINKS) { linked.get(a)!.push(b); linked.get(b)!.push(a); }

// ---------- what the engine asks for ----------
export const powerOf = (c: Card) => RARITY_POWER[c.rarity] || 1;
/** what a card gives while it is pinned */
export function pinStats(c: Card): Record<string, number> {
  const o: Record<string, number> = {}; for (const s in CARDS[c.id].pin) o[s] = Math.round(CARDS[c.id].pin[s] * powerOf(c)); return o;
}
let sums: Record<string, number> | null = null;
function changed() { sums = null; if (G) (G as any).statC = {}; }
/** Everything the web and the cards add to one stat or rule. game.stat() calls this. */
export function total(k: string): number {
  if (!sums) {
    sums = {}; const add = (s?: Record<string, number>) => { for (const q in s) sums![q] = (sums![q] || 0) + s![q]; };
    for (const id of owned) { const n = byId.get(id)!; add(n.stats); for (const r of n.rules || []) sums[r] = 1; }
    for (const id in pins) { add(pinStats(pins[id])); if (pins[id].rarity === 'cursed') add(CURSE); }
    for (const c of slots) if (c?.rarity === 'cursed') add(CURSE);
  }
  return sums[k] || 0;
}
/** false when there is no room left */
export function addCard(c: Card): boolean {
  const free = slots.indexOf(null); if (free >= 0 && !slots.some((s) => s?.id === c.id)) { slots[free] = c; changed(); return true; }
  if (loose.length >= ROOM) return false; loose.push(c); return true;
}
/** A new card, more often from the given school. luck runs from 0 to 3. */
export function rollCard(region: string, luck: number, R: Rng): Card {
  const ids = Object.keys(CARDS), id = R.weighted(ids.map((k) => [k, CARDS[k].school === region ? 6 : 1] as [string, number]));
  const rarity = R.weighted(RARITY_ODDS.map(([r, w, l]) => [r, Math.max(1, w + l * luck)] as [string, number]));
  return { kind: 'skill', uid: uid++, id, region: CARDS[id].school, rarity, name: CARDS[id].name };
}
/** Plays the card in slot 0 to 3. */
export function play(i: number): boolean {
  const c = slots[i]; if (!G || !c || (c.cd || 0) > 0) return false;
  if (CARDS[c.id].play(G, powerOf(c)) === false) return false;
  c.cd = c.cdMax = CARDS[c.id].cd; G.sound.play('card.play'); G.bus.emit('cardPlayed', { card: c }); return true;
}
export function openWeb() { if (G && screen) G.ui.open(screen); }

// ---------- growing the web ----------
export const canBuy = (id: string) => !!G && G.player.points > 0 && !owned.has(id) && linked.get(id)!.some((q) => owned.has(q));
export function buy(id: string): boolean {
  if (!canBuy(id)) return false; const n = byId.get(id)!; G!.player.points--; owned.add(id); changed();
  G!.bus.emit('nodeBought', { id, school: n.school, size: n.size }); return true;
}
/** Points come back at home or at a campfire, as long as everything else stays joined to the core. */
export function canRefund(id: string): boolean {
  if (!G || id === 'core' || !owned.has(id) || pins[id] || !(G.isHome() || G.atCamp())) return false;
  const seen = new Set(['core']), todo = ['core']; while (todo.length) for (const q of linked.get(todo.pop()!)!) if (q !== id && owned.has(q) && !seen.has(q)) { seen.add(q); todo.push(q); }
  return seen.size === owned.size - 1;
}
export function refund(id: string): boolean { if (!canRefund(id)) return false; owned.delete(id); G!.player.points++; changed(); return true; }

// ---------- moving cards ----------
/** Puts a loose card into a socket the player owns. The one that was there comes back. */
export function pin(c: Card, node: string): boolean {
  const i = loose.indexOf(c); if (i < 0 || !owned.has(node) || byId.get(node)!.size !== 'socket') return false;
  loose.splice(i, 1); if (pins[node]) loose.push(pins[node]); pins[node] = c; changed(); G?.bus.emit('cardPinned', { card: c, node }); return true;
}
export function unpin(node: string): boolean { if (!pins[node] || loose.length >= ROOM) return false; loose.push(pins[node]); delete pins[node]; changed(); return true; }
export function equip(c: Card, slot: number): boolean {
  const i = loose.indexOf(c); if (i < 0) return false; loose.splice(i, 1); const old = slots[slot]; if (old) loose.push(old); slots[slot] = c; changed(); return true;
}
export function unequip(slot: number): boolean { const c = slots[slot]; if (!c || loose.length >= ROOM) return false; loose.push(c); slots[slot] = null; changed(); return true; }
export function scrapCard(c: Card): boolean { const i = loose.indexOf(c); if (i < 0) return false; loose.splice(i, 1); G?.give('scrap', 1 + Object.keys(RARITY_POWER).indexOf(c.rarity)); return true; }

const mod: Module = {
  id: 'skills',
  init(g) { G = g; screen = new WebScreen(g); changed(); },
  update(g, dt) {
    const byFire = g.atCamp() || g.isHome(), rate = (1 + g.stat('cd') / 100) * (g.stat('fireCooldown') ? (byFire ? 2 : 0.75) : 1);
    for (const c of slots) if (c?.cd) c.cd = Math.max(0, c.cd - dt * rate);
  },
  save: () => ({ v: 1, uid, owned: [...owned], pins, loose, slots }),
  load(d) {
    uid = d?.uid || 1; owned.clear(); owned.add('core'); for (const id of d?.owned || []) if (byId.has(id)) owned.add(id);
    const ok = (c: any) => c && CARDS[c.id]; for (const k in pins) delete pins[k]; for (const k in d?.pins || {}) if (ok(d.pins[k]) && byId.has(k)) pins[k] = d.pins[k];
    loose.length = 0; loose.push(...(d?.loose || []).filter(ok)); for (let i = 0; i < SLOTS; i++) slots[i] = ok(d?.slots?.[i]) ? d.slots[i] : null; changed();
  },
};
export default mod;
