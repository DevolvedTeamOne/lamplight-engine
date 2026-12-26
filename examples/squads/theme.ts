// The same look as the demo, under a name of its own.
export * from '../../game/theme';
export const TITLE = ['The', 'Depot'], SUBTITLE = 'Guards that fight as a team', SAVE_KEY = 'retro-engine-depot';
export const START = {
  hour: 18.4, items: { bandage: 6, scrap: 200, rounds: 99, shells: 40, food: 2 }, weapons: [{ base: 'rifle' }, { base: 'shotgun' }],
  look: { skin: '#dba47c', hair: '#2a1d18', hairStyle: 'short' as const, beard: '#2a1d18', top: '#3f7f8f', top2: '#e8dcc0', topKind: 'jacket' as const, legs: '#39435a', shoes: '#4a3426', cloth: 'leather' as const, watch: true, pack: '#8a5a34' },
};
