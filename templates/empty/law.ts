// The law: who comes when somebody sees a crime, from which station, and in which part of the map. With nothing in it, nobody comes.
// modules/law/README.md shows a sheriff in a dozen lines, and the engine's demo has a town with constables.
import type { Content } from '../modules/law/types';

export const content: Content = { pay: 'scrap', crimes: [], forces: [], stations: [], areas: [] };
