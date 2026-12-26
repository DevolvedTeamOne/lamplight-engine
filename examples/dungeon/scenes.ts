// Four short scenes: the arrival, the keeper, and the two endings. The format is explained in modules/cutscenes/README.md.
import type { Content } from '../../modules/cutscenes/index';
import { at } from './map';
import { content as story } from './story';

const near = (name: string, x: number, y: number, more = {}) => ({ ...at(name), x: at(name).x + x, y: at(name).y + y, ...more });
export const scenes: Content = {
  people: story.people,
  places: { ...story.places, chapel: near('down.crypt', 0, 3), beside: near('maud', -3, 1.5), vault: { ...at('keeper'), r: 13 }, throne: at('keeper'), rope: near('bell', 0, 2.6), dawn: at('dawn') },
  script: `
:: opening on=newGame needs=maud
cut chapel zoom 0.7
fade out 0
title The Bell Below | One night under an old abbey &
fade in 2
wait 1.5
sound bell.church
shake 0.3
*: The bell again. It comes from under the floor.
pan cart zoom 1.2 3
maud: You there! With the sword! Come here a moment.

:: keeper at=vault if="at(bell, keeper)" any
pan bell zoom 0.9 2
sound bell.church
shake 0.4
*: Somebody stands under the bell, and has stood there for a very long time.
pan throne zoom 1.5 1.5
*: He does not look up. He counts the strokes.

:: broken
fade out 1
cut bell zoom 1
fade in 1
sound frost.shatter
shake 0.8
wait 1
*: It takes nine blows. After the ninth there is no sound at all.
fade out 1.5
put player dawn
time 6.5
cut dawn zoom 0.8
title Silence | The dead stay where they are
fade in 2
wait 2

:: rung
fade out 1
cut bell zoom 1
fade in 1
sound bell.church
shake 0.4
*: Anselm. Cuthbert. Odo. Lambert.
sound bell.church
*: Aldous.
wait 1
fade out 1.5
put player dawn
time 6.5
cut dawn zoom 0.8
title Every name | They answered, and then they went
fade in 2
wait 2
`,
};
