// What conditions can read from the engine, besides what the story sets itself. A game adds its own in Content.values.
import type { Game } from '../../src/api';

export const VALUES: Record<string, (g: Game) => number> = {
  hour: (g) => g.hour, day: (g) => g.day, night: (g) => +(g.night > 0.5), rain: (g) => +(g.weather.rain > 0.15), fog: (g) => +(g.weather.fog > 0.3), power: (g) => +g.power,
  stage: (g) => g.stage, level: (g) => g.player.level, driving: (g) => +!!g.player.vehicle, indoors: (g) => +(g.player.inside > 0),
};
