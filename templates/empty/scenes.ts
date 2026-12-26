// Cutscenes, written as plain text: the camera moves, people walk, speak and gesture. The format is in modules/cutscenes/README.md.
import type { Content } from '../modules/cutscenes/index';
import { content as story } from './story';

export const scenes: Content = {
  people: story.people,
  places: { ...story.places },
  script: `
:: opening on=newGame
fade out 0
title A new world | One house and a lot of grass &
fade in 2
`,
};
