// Plays the steps of one scene, one after the other or together. Watching a scene, skipping it, and loading a save from the middle of it all lead to the same world.
import type { Scene, Step } from './script';

export interface Host {
  /** Starts a step. The function it returns is asked every frame and says true when the step is over. Null when it was over at once. */ begin(s: Step): ((dt: number) => boolean) | null;
  /** Goes straight to how the world is after the step. Nothing is heard and nobody waits. */ apply(s: Step): void;
  test(cond: string): boolean;
}
/** Where a scene stood when the game was saved: the next step, and the ones that were left out because of their condition. */
export interface Mark { id: string; i: number; off: number[] }

export class Run {
  i = 0; off: number[] = []; private held: { s: Step; f: (dt: number) => boolean } | null = null; private side: { s: Step; f: (dt: number) => boolean }[] = [];
  constructor(public scene: Scene, private host: Host, mark?: Mark) {
    if (!mark) return; this.i = Math.min(mark.i, scene.steps.length); this.off = mark.off.slice();
    scene.steps.slice(0, this.i).forEach((s, k) => { if (s.op !== 'do' && !this.off.includes(k)) host.apply(s); }); // effects are in the save already
  }
  /** Goes on for dt seconds. true when the scene is over. */
  update(dt: number): boolean {
    this.side = this.side.filter((q) => !q.f(dt)); if (this.held && this.held.f(dt)) this.held = null;
    while (!this.held && this.i < this.scene.steps.length) {
      const s = this.scene.steps[this.i]; if (s.op === 'together') { if (this.side.length) return false; this.i++; continue; }
      this.i++; if (s.if && !this.host.test(s.if)) { this.off.push(this.i - 1); continue; }
      const f = this.host.begin(s); if (!f) continue; if (s.and) this.side.push({ s, f }); else this.held = { s, f };
    }
    return !this.held && !this.side.length;
  }
  /** Skips what is left. */
  finish() {
    const open = [...this.side, ...(this.held ? [this.held] : [])].sort((a, b) => a.s.line - b.s.line); this.side = []; this.held = null; for (const q of open) this.host.apply(q.s);
    while (this.i < this.scene.steps.length) { const s = this.scene.steps[this.i++]; if (s.op === 'together') continue; if (s.if && !this.host.test(s.if)) this.off.push(this.i - 1); else this.host.apply(s); }
  }
  /** the step the scene waits for */ get now(): Step | null { return this.held?.s || null; }
  /** For a save. A step that is still going on counts as done: loading puts everybody where they were heading. A line is said again. */
  mark(): Mark { return { id: this.scene.id, i: this.held?.s.op === 'say' || this.held?.s.op === 'title' ? this.i - 1 : this.i, off: this.off.slice() }; }
}
