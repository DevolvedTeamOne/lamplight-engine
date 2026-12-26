// What a look is made of: colours, typefaces, how panels are painted, icons, sounds and motion, all in one object. src/styles/ has ready-made ones.
// pix.ts asks the look in use for everything it draws, so a screen that is drawn with pix.ts, blocks.ts or menu() follows it without knowing.
// A game that names no look keeps the one from its own game/theme.ts, exactly as before. To choose one: boot({ menus: menus([neon]) }), see src/front/README.md.
type G2 = CanvasRenderingContext2D;

/** The colours under the names that pix.ts gives out. A panel (PAPER) carries INK and SOFT; everything that is not a panel is dark and carries CREAM and DIM. A look may have dark panels, then INK is light. */
export interface Colors {
  INK: string; SOFT: string; PAPER: string; PAPER2: string; NIGHT: string; LAMP: string; BITE: string; BONE: string; CREAM: string; DIM: string; TICKET: string; GOOD: string; BAD: string; HAIR: string;
  /** behind a list, over the picture */ BOARD: string; /** a row nobody chose, and an empty slot */ WELL: string; /** the chosen row, and the words on it */ PICK: string; PICKED: string; /** the outline of words over the picture */ EDGE: string;
}
export type FontKey = 'body' | 'head' | 'tiny' | 'big' | 'logo';
/** css name, size in base pixels, where the letters stand, the file */ export type Face = [string, number, number, string];
/** what a thing on the screen is doing right now */
export interface Mood { on?: boolean; off?: boolean; /** pressed a moment ago, 1 down to 0 */ hit?: number; t: number }

export interface Style {
  id: string; /** what the player reads in the settings */ name: string; colors: Partial<Colors>;
  fonts?: Partial<Record<FontKey, Face>>; /** line heights */ line?: Partial<Record<FontKey, number>>;
  /** signs that the typefaces of this look cannot draw. The ones of game/theme.ts are used for them. `npm test -- looks` names what is missing */ lacks?: string;
  /** how dark a pixel of a letter has to be to count, 0 to 255 */ bite?: Partial<Record<FontKey, number>>;
  /** more icons, or other drawings for the ones there are: nine rows of nine, a hash is a pixel */ icons?: Record<string, string>;
  /** sounds of the interface: the name the engine plays, and what is played instead. A name nobody has recorded is passed over */ sounds?: Record<string, { play: string; pitch?: number; vol?: number }>;
  /** how a screen comes in. Seconds, and the way. Players who asked for calm movement get a short fade */ enter?: { secs: number; by: 'rise' | 'drop' | 'slide' | 'unfold' | 'flicker' | 'fade' };

  // ---------- painters. Each one may be left out: then the plain one of pix.ts or blocks.ts is used ----------
  /** paints a panel into a picture of its own, once for each size. `kind`: paper for INK, board for CREAM, ticket for the tag of a weapon */ panel?(q: G2, w: number, h: number, c: string, kind: 'paper' | 'board' | 'ticket', seed: number): void;
  /** over the whole picture, behind a screen. `a` is how dark, 0 to 1 */ dim?(g: G2, W: number, H: number, a: number, t: number): void;
  /** the title of a screen. Returns the width */ head?(g: G2, s: string, x: number, y: number, t: number): number;
  row?(g: G2, x: number, y: number, w: number, h: number, m: Mood): void;
  tab?(g: G2, x: number, y: number, w: number, h: number, m: Mood): void;
  /** words on the chosen slot, when PICKED cannot be read there */ slotInk?: string;
  /** a place for a thing in the bag */ slot?(g: G2, x: number, y: number, w: number, h: number, m: Mood): void;
  meter?(g: G2, x: number, y: number, w: number, h: number, k: number, c: string): void;
  /** health and breath on the display. `ghost` is what was just lost. Returns the height used */ vital?(g: G2, x: number, y: number, what: 'health' | 'breath', k: number, o: { ghost: number; low: boolean; t: number; max: number }): number;
  cursor?(g: G2, x: number, y: number, press: boolean, t: number): void;
  logo?(g: G2, title: string[], x: number, y: number, t: number, align: 'left' | 'center'): void;
  /** something that lives on the title screen, behind the words */ scene?(g: G2, W: number, H: number, t: number): void;
  /** the map in the colours of the look: from its darkest spot to its lightest, and how much of the map's own colours goes, 0 to 1 */ map?: { ramp: string[]; k: number };
  /** where things stand on the title screen */ title?: { align: 'left' | 'center' };
}

/** the look in use; null is the one of game/theme.ts, drawn as it always was */
export const look: { now: Style | null } = { now: null };
