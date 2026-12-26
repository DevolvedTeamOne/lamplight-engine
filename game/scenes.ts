// The demo's cutscenes: one when a new game starts, one when the player first comes to the yard, and one that a conversation asks for.
// The format is explained in modules/cutscenes/README.md. Replace everything here for a new game.
import type { Content } from '../modules/cutscenes/index';
import { HOME_AT, SHOP_AT, YARD_AT } from './map';
import { content as story } from './story';

const at = (o: { x: number; y: number }, x: number, y: number, more = {}) => ({ x: o.x + x, y: o.y + y, ...more });
export const scenes: Content = {
  people: story.people,
  places: {
    ...story.places, tower: at(SHOP_AT, 19, 22), corner2: at(SHOP_AT, 2, 56), porch: at(HOME_AT, 29.5, 39), path: at(HOME_AT, 28, 42.5), street: at(HOME_AT, 29.5, 57), beside: at(HOME_AT, 27.3, 45.4),
    outside: at(YARD_AT, 32, 64, { r: 22 }), gate: at(YARD_AT, 32, 46), bell: at(YARD_AT, 36, 30), generator: at(YARD_AT, 45, 19),
  },
  cast: { nell: { name: 'Nell', look: { skin: '#d9a57c', hair: '#8a3a24', hairStyle: 'pony', top: '#c8503a', top2: '#f0e6d0', topKind: 'jacket', legs: '#2f3d55', shoes: '#e8e2d4', bag: '#4a5a3a' } } },
  script: `
:: arrival on=newGame needs=robin
cut tower zoom 0.7
fade out 0
title Lamplight Engine | One street, to try everything on &
fade in 1.5
pan corner2 zoom 0.8 4
pan porch zoom 1.4 4
walk robin path &
*: Late afternoon. The street has been quiet for an hour.
together
face robin player &
face player robin
pose robin wave
robin: You are up! Come and see me when you have found your feet.
pose robin point
robin: The yard up the road is the one to look at. Later.
walk robin corner

:: yard at=outside if="at(yard, take)"
pan gate zoom 1.2 1.5
*: The yard. Four people, one gate, and they are not expecting anybody.
pan bell zoom 1.6 2
*: The alarm bell. Somebody who cuts it can make noise later.
pan generator zoom 1.6 2
*: The generator. No power, no light.

:: tools needs=robin
pan corner zoom 1.5 1
put nell street
walk nell beside run &
wait 0.8
face robin nell
together
face nell robin
nell: Is it true? The yard is open?
robin: To everybody. Ask the one with the porch.
face nell player
pose nell cheer
shake 0.15
nell: You just made a lot of friends.
fade out 0.8
`,
};
