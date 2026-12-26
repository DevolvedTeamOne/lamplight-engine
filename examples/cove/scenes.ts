// Four short cutscenes: the arrival, the light, and the two ends. The format is explained in modules/cutscenes/README.md.
import type { Content } from '../../modules/cutscenes/index';
import { AT } from './map';
import { content as story } from './story';

const near = (o: { x: number; y: number }, x: number, y: number) => ({ x: o.x + x, y: o.y + y });
/** both ends begin and finish the same way */
const end = (middle: string, last: string) => `
fade out .8
time 20.6
cut pier zoom 1.3
put osk pier1
put marit pier2
put pia pier3
put tove pier4
put player pier5
face osk sea &
face marit sea &
face pia sea &
face tove sea &
face player sea &
fade in 1.2
${middle}
pan tower zoom .8 4
title The end | ${last} &
wait 5
fade out 1.2
put osk osk
put marit shop
put pia green
put tove tower2
put player osk2
`;
export const scenes: Content = {
  people: story.people,
  places: { ...story.places, far: near(AT.tower, 0, 6), village: AT.quay, cabin: AT.start, pier: near(AT.pier, 0, -1), pier1: near(AT.pier, -1, 1), pier2: near(AT.pier, 2.2, 1), pier3: near(AT.pier, .6, 1.6), pier4: near(AT.pier, -2.8, .8), pier5: near(AT.pier, 3.9, .4), sea: near(AT.pier, .5, 9), tower: near(AT.tower, 0, 3), tower2: AT.tove, osk2: near(AT.osk, 1.6, -1.2) },
  script: `
:: arrival on=newGame
cut far zoom .7
fade out 0
title Pebble Cove | Population: four, and a lot of fish &
fade in 1.5
pan village zoom .8 5
pan cabin zoom 1.3 3
*: Your first morning by the sea.

:: lit
fade out .8
time 21.5
cut tower zoom .7
fade in 1.5
sound goal.done
*: For the first time in forty years, the light turns.
wait 2
fade out .8

:: free
${end(`pia: It is glowing!
osk: Off with you, old friend.
sound step.water
pose pia wave
*: It turned once below the pier, as if to look at them, and was gone.`, 'Thank you for playing. The sea is still full of fish')}

:: kept
${end(`marit: It will need a bigger wall.
osk: I told you. I told all of you.
pose pia cheer
tove: You did, Osk. For forty years.`, 'Thank you for playing. The sea is still full of fish')}
`,
};
