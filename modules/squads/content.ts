// What squads say and how they are, unless a game says something else. Every line is in src/lang.
import type { Content } from './types';

export const DEFAULT: Content = {
  traits: {
    steady: { w: 4, nerve: 0.1, push: 0.4, ears: 1, bribe: 0.05, slips: [] },
    brave: { w: 3, nerve: 0.35, push: 0.9, ears: 1.2, bribe: 0, slips: [] },
    careful: { w: 3, nerve: -0.05, push: 0.15, ears: 0.8, bribe: 0.1, slips: [] },
    hothead: { w: 2, nerve: 0.2, push: 0.8, ears: 1.3, bribe: 0, slips: ['charge', 'side'] },
    jumpy: { w: 2, nerve: -0.3, push: 0.3, ears: 1.5, bribe: 0.15, slips: ['shot', 'side'] },
    lazy: { w: 2, nerve: -0.1, push: 0.1, ears: 0.4, bribe: 0.3, slips: ['quit'] },
    greedy: { w: 1.5, nerve: -0.1, push: 0.3, ears: 0.9, bribe: 1, slips: [] },
    loyal: { w: 2, nerve: 0.3, push: 0.5, ears: 1, bribe: 0, slips: [] },
  },
  plans: { pincer: 3, pin: 3, hold: 1.5, bait: 1.5, rush: 1.5 },
  bribe: { pay: 'scrap', price: 20, secs: 45 },
  says: {
    left: ['Going left!', 'I’ll take the left!'], right: ['Going right!', 'I’ll take the right!'], round: ['I’ll go around!', 'Circling around them!'],
    keep: ['Keep their head down!', 'I’ve got them pinned!'], close: ['I’m in position!', 'I can see their back!'], now: ['Now! All together!'], all: ['All at once! Go!'], lure: ['Back up! Let them come to us!'],
    back: ['Fall back! Cover each other!'], cover: ['Go! I’ll cover you!', 'Your turn! Move!'], broken: ['It’s over! Get out of here!'],
    man: ['One of us is down!', 'Get them out of there!'], help: ['I’m down! Help!', 'Don’t leave me here!'], aid: ['Hold on, I’ve got you!', 'I’m coming! Cover me!'], up: ['I’m good. I’m good.', 'Back on my feet!'],
    headless: ['They got the boss!', 'Who gives the orders now?'], takes: ['Listen to me now!', 'I’m in charge. On me!'],
    charge: ['I’ll finish this myself!', 'Enough! I’m going in!'], wrong: ['No, the other side!'], shot: ['There! Oh. Never mind.'], quit: ['Nobody here. I’m done looking.'],
    check: ['I’ll go and look.', 'Stay here, I’ll check that.'], watch: ['Go and look. We watch the other side.'], spread: ['Split up! Check every corner!'], clear: ['Clear!', 'Not here!'], gone: ['They’re gone. Back to your posts.'], stay: ['I’ll stay here a while.'],
    douse: ['Fire! Put it out!'], beast: ['Something is loose! Everybody over here!'],
    offer: ['Pay up, and I never saw you.'], paid: ['Be quick. I’m looking the other way.'], refused: ['Wrong answer. Over here!'], come: ['They need us! Come on!', 'Half of you, with me!'],
  },
};
