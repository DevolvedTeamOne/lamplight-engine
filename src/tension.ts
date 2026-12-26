// How tense it is, from numbers alone: no renderer, no world, nothing of this engine's games. pulse.ts feeds it for games made with the engine; another game can feed it with a combat level, police or weather of its own.
import { clamp, damp } from './util';
export class Meter {
  /** what threatens the player right now. Rises within a second, falls within three */ danger = 0;
  /** what has built up: fights, wounds and scares push it, some minutes of peace let it sink */ tension = 0;
  /** how badly off the player is */ need = 0;
  /** seconds since the last scare */ quiet = 600;
  /** Something scared the player. 0.1 is a good start. */
  shock(n: number) { if (!(n > 0)) return; this.tension = clamp(this.tension + n * (1 - this.tension * 0.6)); if (n >= 0.04) this.quiet = 0; }
  /** Some time goes by. threat adds up everything that is after the player, about 0.4 for one enemy close by. health and need go from 0 to 1. */
  step(dt: number, now: { threat: number; need?: number; health?: number }) {
    const want = 1 - Math.exp(-now.threat * (1 + 0.8 * (1 - (now.health ?? 1)))); this.need = clamp(now.need ?? 0); this.danger = damp(this.danger, want, want > this.danger ? 4 : 0.9, dt); this.quiet = want > 0.3 ? 0 : this.quiet + dt;
    // a fight fills it within half a minute. It waits some seconds before it sinks, and then takes two minutes from the top
    if (this.danger > 0.12) this.tension = clamp(this.tension + this.danger * dt * 0.05 * (1 - this.tension * 0.5)); else if (this.quiet > 8) this.tension = Math.max(0, this.tension - dt / 120); if (this.tension < this.danger * 0.5) this.tension = damp(this.tension, this.danger * 0.5, 1, dt);
  }
}
