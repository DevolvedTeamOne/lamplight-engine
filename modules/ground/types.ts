// What a game can say about the ground. Everything can be left out.
/** who leaves a print: each has a ring of its own, so that a horde cannot push out the trail of the player */
export type Crowd = 'player' | 'people' | 'animals' | 'foes' | 'wheels' | 'loose';
/** what a print looks like */
export type Foot = 'boot' | 'bare' | 'paw' | 'hoof' | 'wheel' | 'bike';
/** how a ground takes prints. `hard` keeps only the scent; `lying` is snow that has fallen on whatever is below */
export type Soil = 'hard' | 'gravel' | 'grass' | 'sand' | 'dirt' | 'mud' | 'snow' | 'lying';
export interface Options {
  /** drops of blood from whoever is badly hurt. On, except in a peaceful game */ blood?: boolean;
  /** searching guards follow the player's prints, and hunters the scent (true) */ hunt?: boolean;
  /** who leaves prints besides the player (true) */ people?: boolean; animals?: boolean; foes?: boolean;
  /** bare paths where many walk (true) */ paths?: boolean;
  /** how much faster prints go in pouring rain: 7 is eight times as fast */ rain?: number;
  /** hours of dry weather a print lasts, by soil, and what is left on hard ground: see LIFE in trails.ts */ life?: Record<string, number>;
  /** how deep a foot sinks, 0 to 1, by the name of the surface in SURFACES: { sand: 0.7 } */ soft?: Record<string, number>;
  /** what an animal leaves, by kind, over FEET in index.ts. An empty text: nothing */ feet?: Record<string, Foot | ''>;
}
