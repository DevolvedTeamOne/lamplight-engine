// What each kind of water looks like. A game changes one of these, or adds its own, before boot():
//   LOOKS.lagoon = { ...LOOKS.sea, name: 'Lagoon', clear: 9 };   and then water({ look: (x, y) => 'lagoon' })
// `tile` below is the name of a ground picture (src/tex.ts).

export interface WaterLook {
  name: string;
  /** the colour deep water has in white light. Null takes the colour the game gives its water tiles */ deep: string | null;
  /** how fast red, green and blue are lost on the way down, per metre: red goes first in clean water */ fade: [number, number, number];
  /** how strongly it mirrors when it is flat, 0 to 1 */ mirror: number;
  /** height of the small waves, 0 a mirror, 1 a windy lake */ ripple: number;
  /** how much of the big swell reaches it, 0 to 1 */ swell: number;
  /** how readily it foams, 0 to 1.5 */ foam: number;
  /** strength of the moving light on the bottom */ caustic: number;
  /** the bottom: a ground picture and its colour */ bed: string; bedTint: string; /** how much grows there, 0 to 1 */ weed: number;
  /** what floats on it, how much of the surface it covers (0 to 1), and its colour */ scum: number; scumTint: string;
  /** light it gives off by itself, for something that is not water */ glow?: string;
}
export const LOOKS: Record<string, WaterLook> = {
  lake: { name: 'Lake', deep: null, fade: [0.85, 0.36, 0.3], mirror: 0.27, ripple: 0.5, swell: 1, foam: 0.6, caustic: 1.15, bed: 'dirt', bedTint: '#b8a274', weed: 0.55, scum: 0, scumTint: '#7f9a3c' },
  river: { name: 'River', deep: '#3f7470', fade: [0.8, 0.42, 0.46], mirror: 0.28, ripple: 0.75, swell: 0.25, foam: 0.9, caustic: 0.8, bed: 'gravel', bedTint: '#9c8a6c', weed: 0.3, scum: 0, scumTint: '#7f9a3c' },
  sea: { name: 'Sea', deep: '#1c6f8e', fade: [0.62, 0.17, 0.13], mirror: 0.3, ripple: 0.85, swell: 1.3, foam: 1.25, caustic: 1.25, bed: 'dirt', bedTint: '#e2cd9a', weed: 0.12, scum: 0, scumTint: '#7f9a3c' },
  swamp: { name: 'Swamp', deep: '#3a4a26', fade: [1.5, 1.25, 2.3], mirror: 0.42, ripple: 0.12, swell: 0, foam: 0.1, caustic: 0.25, bed: 'mud', bedTint: '#6a5a3a', weed: 0.8, scum: 0.44, scumTint: '#5f8232' },
  flood: { name: 'Flood water', deep: '#8a7450', fade: [1.5, 1.9, 2.7], mirror: 0.24, ripple: 0.6, swell: 0.3, foam: 0.7, caustic: 0.35, bed: 'mud', bedTint: '#8a7450', weed: 0, scum: 0, scumTint: '#6a5a3a' },
  cellar: { name: 'Flooded cellar', deep: '#27403f', fade: [1.5, 0.95, 1.05], mirror: 0.5, ripple: 0.1, swell: 0, foam: 0.15, caustic: 0.7, bed: 'concrete', bedTint: '#7c8078', weed: 0, scum: 0.06, scumTint: '#5d6b52' },
  pool: { name: 'Pool', deep: '#2fa6c4', fade: [0.5, 0.1, 0.07], mirror: 0.24, ripple: 0.4, swell: 0, foam: 0.1, caustic: 1.7, bed: 'tile', bedTint: '#cfeef2', weed: 0, scum: 0, scumTint: '#7f9a3c' },
  toxic: { name: 'Toxic sludge', deep: '#4f8a1c', fade: [2.2, 1.0, 3.2], mirror: 0.3, ripple: 0.3, swell: 0, foam: 0.5, caustic: 0.2, bed: 'mud', bedTint: '#6a6a3a', weed: 0, scum: 0.3, scumTint: '#c8f04a', glow: '#5ad81c' },
};
/** the number of a kind in the field, 1 for the first. 0 is dry */
export const kindOf = (name: string) => { const i = Object.keys(LOOKS).indexOf(name); return i < 0 ? 1 : i + 1; };
/** at most this many kinds reach the graphics card */ export const MAXLOOKS = 16;
