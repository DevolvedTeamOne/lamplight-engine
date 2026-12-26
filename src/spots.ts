// Things on a screen that can be chosen, pressed, dragged and dropped, by mouse, keyboard and pad alike. A screen says in draw() where each one is
// and what it does, and calls update() with the input. The arrow keys and the stick go to the nearest thing in that direction, so any layout works.
import type { Game, Input } from './api';
import { clamp } from './util';

export interface Spot {
  id: string; x: number; y: number; w: number; h: number;
  /** A, Enter or a click */ go?(): void; /** X */ alt?(): void; /** Y */ alt2?(): void; /** left and right turn a value instead of moving on */ side?(d: number): void;
  /** can be picked up: with the mouse by dragging, else with spots.lift() */ carry?: unknown;
  /** takes what was picked up. Without `takes` it takes anything */ drop?(what: any, from: string): void; takes?(what: any, from: string): boolean;
  /** cannot be used now, and why: shown as a message when it is pressed */ off?: string;
  /** cannot be chosen with arrows or stick, only clicked. For places whose job has a button of its own */ mouseOnly?: boolean;
}
type Act = 'ok' | 'back' | 'alt' | 'alt2' | 'pageL' | 'pageR';

export class Spots {
  /** what is on the screen, as told by the last draw() */ list: Spot[] = []; private next: Spot[] = [];
  /** the chosen one */ at = ''; /** when something was pressed last, for a short sign of it */ hitAt = ''; hitT = 9; /** seconds the chosen one has been chosen */ since = 0;
  /** what is in the hand right now */ held: { what: unknown; from: string; mouse: boolean } | null = null;
  private down: { id: string; x: number; y: number } | null = null; private last = { x: 0, y: 0, w: 0, h: 0 }; private keys: { act: Act; x: number; y: number; w: number; h: number }[] = []; private nextKeys: typeof this.keys = [];
  /** pressed before the first draw(), when nothing had a place yet */ private early: { x: number; y: number; ok: boolean } | null = null; private drawn = false;
  constructor(private g: Game) {}

  /** first thing in draw() */ begin() { this.next = []; this.nextKeys = []; }
  /** Adds one. Returns true when it is the chosen one. */
  add(s: Spot): boolean { this.next.push(s); const on = s.id === this.at; if (on) { this.last = s; this.g.ui.focus?.(s.x, s.y, s.w, s.h); } return on; }
  /** a prompt such as "Esc Close" that can be clicked too. blocks.foot() does this */ key(act: string, x: number, y: number, w: number, h: number) { this.nextKeys.push({ act: act as Act, x, y, w, h }); }
  /** last thing in draw(). `first` is chosen when nothing is yet */
  end(first?: string) {
    this.list = this.next; this.keys = this.nextKeys; this.drawn = true; if (this.list.some((s) => s.id === this.at && !s.mouseOnly)) return; const L = this.list.filter((s) => !s.mouseOnly); if (!L.length) { this.at = ''; return; }
    if (!this.at) { this.at = (L.find((s) => s.id === first) || L[0]).id; return; } const { x, y } = this.last; this.at = L.reduce((a, b) => (Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a)).id; // what was chosen is gone: the nearest one
  }
  get now(): Spot | undefined { return this.list.find((s) => s.id === this.at); }
  /** 1 right after `id` was pressed, then down to 0 within a sixth of a second */ hit(id: string) { return id === this.hitAt ? clamp(1 - this.hitT * 6) : 0; }
  private under(i: Input) { for (let n = this.list.length - 1; n >= 0; n--) { const s = this.list[n]; if (i.mx >= s.x && i.mx < s.x + s.w && i.my >= s.y && i.my < s.y + s.h) return s; } return undefined; }
  can(s: Spot | undefined) { return !!(this.held && s?.drop && (!s.takes || s.takes(this.held.what, this.held.from))); }
  private say(name: string) { this.g.sound.play(name); }

  /** Picks up the chosen thing, for keys and pad. It is put down with A on another place, B takes it back. */
  lift() { const s = this.now; if (!s || s.carry === undefined || s.off) return false; this.held = { what: s.carry, from: s.id, mouse: false }; this.say('ui.lift'); return true; }
  private put(s: Spot | undefined) { const h = this.held!; this.held = null; if (s && s.id !== h.from && s.drop && (!s.takes || s.takes(h.what, h.from))) { this.at = s.id; this.press(s.id); this.say('ui.drop'); s.drop(h.what, h.from); return true; } this.say('ui.back'); return false; }
  private press(id: string) { this.hitAt = id; this.hitT = 0; }

  /** Call it from update(). Returns true when it used the input, so the screen looks at the rest only when it says false. */
  update(i: Input, dt: number): boolean {
    this.hitT += dt; this.since += dt; const was = this.at, e = this.early; let used = false;
    if (!this.drawn) { if (i.nav.x || i.nav.y || i.ok) { this.early = { x: i.nav.x, y: i.nav.y, ok: i.ok }; return true; } return false; }
    if (e) { this.early = null; i.nav.x ||= e.x; i.nav.y ||= e.y; i.ok ||= e.ok; }
    if (!i.pad && (i.click || (i.hit('Mouse0') && !this.held))) { const k = this.keys.find((q) => i.mx >= q.x && i.mx < q.x + q.w && i.my >= q.y && i.my < q.y + q.h); if (k) { (i as any)[k.act] = true; i.click = false; } }
    // the mouse
    if (!i.pad) {
      const s = this.under(i);
      if (this.held?.mouse) { if (s && !s.mouseOnly) this.at = s.id; if (i.back) { this.held = null; this.down = null; this.say('ui.back'); return true; } if (!i.down('Mouse0')) { this.put(s); this.down = null; } if (this.at !== was) this.since = 0; return true; }
      if (i.click) { this.down = s ? { id: s.id, x: i.mx, y: i.my } : null; if (s) { if (!s.mouseOnly) this.at = s.id; if (this.held) { this.put(s); return true; } if (s.carry === undefined) { this.down = null; this.fire(s); return true; } } }
      else if (this.down) { const s0 = this.list.find((q) => q.id === this.down!.id); if (!s0) this.down = null; else if (!i.down('Mouse0')) { this.down = null; if (s === s0) this.fire(s0); return true; } else if (Math.hypot(i.mx - this.down.x, i.my - this.down.y) > 4 && !s0.off) { this.held = { what: s0.carry, from: s0.id, mouse: true }; this.say('ui.lift'); return true; } }
      else if ((i.mvx || i.mvy) && s && !s.mouseOnly) this.at = s.id;
    }
    // keys and pad
    const c = this.now; if (i.nav.x && c?.side && !this.held) { c.side(i.nav.x); this.press(c.id); this.say('ui.move'); return true; }
    if (i.nav.x || i.nav.y) { this.move(i.nav.x, i.nav.y); used = true; }
    if (this.at !== was) { this.since = 0; this.say('ui.move'); }
    if (this.held) { if (i.ok) { this.put(this.now); return true; } if (i.back) { this.held = null; this.say('ui.back'); return true; } return used; }
    const s = this.now; if (s) { if (i.ok && s.go) { this.fire(s); return true; } if (i.alt && s.alt) { this.fire(s, 'alt'); return true; } if (i.alt2 && s.alt2) { this.fire(s, 'alt2'); return true; } } return used;
  }
  private fire(s: Spot, how: 'go' | 'alt' | 'alt2' = 'go') { if (!s[how]) return; this.press(s.id); if (s.off) { this.say('ui.back'); this.g.ui.toast(s.off); return; } this.say('ui.ok'); s[how]!(); }
  /** the nearest one that way. What stands in line counts as nearer. At the edge it goes round to the other side of the same line. */
  private move(dx: number, dy: number) {
    const a = this.now || this.last, ax = a.x + a.w / 2, ay = a.y + a.h / 2; let best: Spot | null = null, far = 1e9;
    /** the gap between two stretches; 0 when they overlap */ const gap = (p: number, pw: number, q: number, qw: number) => Math.max(0, q - (p + pw), p - (q + qw));
    for (const s of this.list) { if (s.id === this.at || s.mouseOnly) continue; const along = dx ? (dx > 0 ? s.x - (a.x + a.w) : a.x - (s.x + s.w)) : dy > 0 ? s.y - (a.y + a.h) : a.y - (s.y + s.h), mid = dx ? (s.x + s.w / 2 - ax) * dx : (s.y + s.h / 2 - ay) * dy; if (mid <= 1 || along < -Math.min(a.w, a.h, s.w, s.h) * .6) continue;
      const off = dx ? gap(a.y, a.h, s.y, s.h) : gap(a.x, a.w, s.x, s.w), side = dx ? Math.abs(s.y - a.y) : Math.abs(s.x - a.x), d = Math.max(0, along) + off * 3 + side * .15; if (d < far) { far = d; best = s; } }
    if (!best) for (const s of this.list) { if (s.id === this.at || s.mouseOnly) continue; const off = dx ? gap(a.y, a.h, s.y, s.h) : gap(a.x, a.w, s.x, s.w); if (off) continue; const d = dx ? s.x * dx : s.y * dy; if (d < far) { far = d; best = s; } }
    if (best) this.at = best.id;
  }
}
