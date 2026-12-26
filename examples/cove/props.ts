// Things only this village has. A def() line can stand in any file of a game, as long as the map imports it.
// Boxes are "x y z width depth height colour [surface] [glow]" in metres, and +y is the front.
import { def } from '../../src/props';

const HULL = '#9a4a3a', IN = '#6a4a34', RIM = '#efe4cc', W = '#8a6a48';
for (const [k, c] of [['rowboat', HULL], ['rowboat2', '#3f7a8a'], ['rowboat3', '#d8a840']])
  def(k, .75, 1.7, .7, `0 0 .02 1.1 2.5 .34 ${c} planks, 0 1.45 .06 .74 .5 .32 ${c} planks, 0 1.8 .12 .36 .3 .28 ${c} planks, 0 -1.36 .04 .92 .26 .34 ${c} planks, 0 0 .3 .9 2.3 .08 ${IN} planks, -.56 0 .34 .08 2.6 .12 ${RIM}, .56 0 .34 .08 2.6 .12 ${RIM}, 0 -1.44 .34 .96 .1 .12 ${RIM}, 0 1.5 .36 .7 .5 .08 ${RIM}, 0 -.5 .4 1 .26 .06 ${W}, 0 .5 .4 1 .26 .06 ${W}, .3 0 .47 .05 2.1 .05 ${W}`);
def('fishrack', 1.1, .25, 1.7, `-1 0 0 .1 .1 1.7 ${W} bark, 1 0 0 .1 .1 1.7 ${W} bark, 0 0 1.6 2.2 .06 .06 ${W}, -.7 0 1.1 .12 .05 .48 #7f9aa8 metal, -.4 0 1.16 .12 .05 .42 #a8b8b8 metal, -.1 0 1.08 .12 .05 .5 #7f9aa8 metal, .2 0 1.2 .12 .05 .38 #b8a078 metal, .5 0 1.12 .12 .05 .46 #7f9aa8 metal, .78 0 1.18 .1 .05 .4 #a8b8b8 metal`);
def('pots', .6, .45, .9, `-.28 0 0 .5 .7 .4 #a8804a chainlink, .3 .05 0 .5 .7 .4 #9a7444 chainlink, 0 0 .4 .5 .7 .4 #b08a52 chainlink, -.28 .36 .1 .3 .02 .2 #4a3626 plain, .3 .41 .1 .3 .02 .2 #4a3626 plain`);
def('bucket', .22, .22, .4, `0 0 0 .3 .36 .34 #5f8a9a metal, 0 0 0 .36 .3 .34 #5f8a9a metal, 0 0 .3 .28 .28 .05 #5a3c2c plain`);
def('post', .1, .1, .7, `0 0 0 .18 .18 .7 ${W} bark, 0 0 .5 .24 .24 .08 #e0d4b0 cloth`);
const tower = [0, 1, 2, 3, 4].map((n) => { const s = 3.4 - n * .34, c = n % 2 ? '#c8503f' : '#f0ead8'; return `0 0 ${n * 2.1} ${s} ${s * .62} 2.1 ${c} plaster, 0 0 ${n * 2.1} ${s * .62} ${s} 2.1 ${c} plaster, 0 0 ${n * 2.1} ${s * .86} ${s * .86} 2.1 ${c} plaster`; }).join(', ');
/** once dark, once with its lamp. Which one stands there depends on g.stage, see map.ts */
const house = (glow: string) => `${tower}, 0 1.6 0 .9 .3 1.9 #5a3c2c planks, 0 0 10.5 2.6 2.6 .2 #39424c metal, 0 0 10.7 1.5 1.5 1.5 ${glow}, 0 0 12.2 2 2 .25 #c8503f metal, 0 0 12.45 1.2 1.2 .4 #c8503f metal, 1.25 0 10.7 .05 2.5 .6 #39424c chainlink, 0 1.25 10.7 2.5 .05 .6 #39424c chainlink`;
def('lighthouse', 1.6, 1.6, 12, house('#5a6a74 glass'), { big: 1 });
def('lighthouselit', 1.6, 1.6, 12, house('#fff0b8 plain 1'), { big: 1, light: { z: 9, r: 26, c: [1, .86, .55], i: 2.6, kind: 'fire' } });
