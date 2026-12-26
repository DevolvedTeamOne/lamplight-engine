// The furniture of the dungeon. def() is all it takes: the map editor lists every one of them under "More".
// "x y z width depth height colour [surface] [glow]", in metres. z is the bottom and +y the front.
import { def } from '../../src/props';

const STONE = '#7d7f88', PALE = '#a3a4a8', DARK = '#4a4c57', IRON = '#3a3d47', WAX = '#e6dcc0', FLAME = '#ffb45a', BONE = '#d8d2ba', WOOD = '#5a4030', BRONZE = '#9a7440';
/** Light that needs no power. The kind "candle" only flickers, "fire" throws flames and embers as well */
const flame = (z: number, r: number, i: number, c = [1, 0.58, 0.26], kind = 'candle') => ({ light: { z, r, c, i, kind } });

// ---------- light ----------
def('torch', 0.12, 0.12, 2, `0 0 0 .3 .3 .1 ${IRON} metal, 0 0 .1 .08 .08 1.3 ${IRON} metal, 0 0 1.35 .22 .22 .16 ${IRON} metal, 0 0 1.5 .16 .16 .26 ${FLAME} plain 1, 0 0 1.72 .08 .08 .18 #ffe2a0 plain 1`, flame(1.8, 9, 1.7));
def('candles', 0.25, 0.2, 0.5, `-.12 0 0 .1 .1 .3 ${WAX}, .1 .06 0 .1 .1 .42 ${WAX}, .04 -.1 0 .08 .08 .2 ${WAX}, -.12 0 .3 .04 .04 .08 ${FLAME} plain 1, .1 .06 .42 .04 .04 .08 ${FLAME} plain 1, .04 -.1 .2 .04 .04 .08 ${FLAME} plain 1`, { ...flame(0.7, 5, 1.1), soft: 1 });
def('coldlight', 0.2, 0.2, 1.2, `0 0 0 .4 .4 .3 ${STONE} stone, 0 0 .3 .24 .24 .7 #8fd4ee plain .9, 0 0 1 .14 .14 .3 #c8f0ff plain 1`, flame(1.2, 8, 1.5, [0.42, 0.74, 1]));

def('brazier', 0.4, 0.4, 1.1, `-.26 -.26 0 .08 .08 .8 ${IRON} metal, .26 -.26 0 .08 .08 .8 ${IRON} metal, -.26 .26 0 .08 .08 .8 ${IRON} metal, .26 .26 0 .08 .08 .8 ${IRON} metal, 0 0 .7 .8 .8 .22 ${IRON} metal, 0 0 .9 .6 .6 .1 ${FLAME} plain 1, .06 0 1 .3 .26 .22 #ffd88a plain 1`, flame(1.3, 11, 2.1, [1, 0.58, 0.26], 'fire'));

// ---------- graves ----------
def('coffin', 0.42, 1, 0.65, `0 0 0 .8 1.96 .5 ${STONE} stone, 0 0 .5 .9 2.06 .14 ${PALE} stone, 0 -.3 .64 .12 .9 .04 ${DARK}, 0 -.45 .64 .44 .12 .04 ${DARK}`, { cont: 'coffin', name: 'Coffin' });
def('niche', 0.6, 0.25, 2, `0 -.2 0 1.2 .1 2 ${DARK} stone, -.56 0 0 .08 .5 2 ${STONE} stone, .56 0 0 .08 .5 2 ${STONE} stone, 0 0 .5 1.1 .46 .08 ${STONE} stone, 0 0 1.2 1.1 .46 .08 ${STONE} stone, 0 0 1.92 1.2 .5 .1 ${PALE} stone, -.2 .02 .58 .24 .24 .22 ${BONE}, .2 0 .58 .4 .1 .08 ${BONE}, .2 .02 1.28 .24 .24 .22 ${BONE}, -.15 0 1.28 .4 .1 .08 ${BONE}`, { cont: 'niche', name: 'Niche' });
def('bones', 0.35, 0.3, 0.2, `-.1 0 0 .22 .2 .18 ${BONE}, .18 .1 0 .36 .06 .06 ${BONE}, .1 -.14 0 .06 .3 .06 ${BONE}, -.24 .16 0 .2 .06 .05 ${BONE}`, { soft: 1 });

// ---------- walls, doors and what opens them ----------
def('pillar', 0.5, 0.5, 3, `0 0 0 1.1 1.1 .3 ${STONE} stone, 0 0 .3 .8 .8 2.3 ${PALE} stone, 0 0 2.6 1.1 1.1 .4 ${STONE} stone`);
def('portcullis', 1.5, 0.12, 2.6, [-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35].map((x) => `${x} 0 0 .1 .1 2.6 ${IRON} metal`).join(', ') + `, 0 0 .5 3 .08 .1 ${IRON} metal, 0 0 1.3 3 .08 .1 ${IRON} metal, 0 0 2.1 3 .08 .1 ${IRON} metal, 0 0 2.5 3 .24 .2 ${DARK} stone`);
def('lever', 0.25, 0.2, 1.3, `0 0 0 .5 .4 .7 ${STONE} stone, 0 0 .7 .12 .3 .06 ${IRON} metal, 0 -.12 .72 .08 .08 .6 ${BRONZE} metal, 0 -.12 1.3 .16 .16 .14 #b8453c`);

// ---------- the chapel ----------
def('altar', 1, 0.45, 1, `0 0 0 1.8 .8 .85 ${STONE} stone, 0 0 .85 2.1 .95 .14 ${PALE} stone, 0 .1 .99 .5 .8 .02 #7a2f3c cloth`);
def('pew', 0.95, 0.3, 0.9, `0 .08 .4 1.9 .4 .06 ${WOOD} planks, 0 -.2 .4 1.9 .06 .5 ${WOOD} planks, -.85 0 0 .08 .5 .5 ${WOOD}, .85 0 0 .08 .5 .5 ${WOOD}`);
def('ruin', 0.7, 0.45, 1.3, `0 0 0 1.3 .8 .5 ${STONE} stone, -.2 0 .5 .8 .7 .4 ${PALE} stone, -.35 0 .9 .45 .6 .4 ${STONE} stone, .6 .3 0 .3 .3 .25 ${STONE} stone`);
def('greatbell', 1.3, 1.3, 3.4, `-1.35 0 0 .24 .3 3.2 ${WOOD}, 1.35 0 0 .24 .3 3.2 ${WOOD}, 0 0 3.1 3 .34 .3 ${WOOD}, 0 0 2.7 .3 .3 .45 ${IRON} metal, 0 0 2.2 .9 .9 .6 ${BRONZE} metal, 0 0 1.5 1.3 1.3 .75 ${BRONZE} metal, 0 0 1.1 1.7 1.7 .45 ${BRONZE} metal, 0 0 1.02 1.9 1.9 .12 #c89a58 metal, 0 0 .75 .28 .28 .4 ${IRON} metal`);
