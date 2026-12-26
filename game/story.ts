// The demo's story: one neighbour and one job, enough to show how conversations, jobs, calls and barks are written.
// The format is explained in modules/story/README.md. Replace everything here for a new game.
import type { Content } from '../modules/story/types';
import { HOME_AT, YARD_AT } from './map';

export const content: Content = {
  places: { corner: { x: HOME_AT.x + 25, y: HOME_AT.y + 46 }, bikes: { x: HOME_AT.x + 33, y: HOME_AT.y + 47 }, yard: { x: YARD_AT.x + 32, y: YARD_AT.y + 46, r: 14 } },
  people: {
    robin: { name: 'Robin', at: 'corner', a: 0.4, safe: true, mark: 'plain', look: { skin: '#8a5a3c', hair: '#1c181c', hairStyle: 'curly', top: '#d8a040', top2: '#2c3444', topKind: 'coat', legs: '#3a4458', shoes: '#241f24', glasses: true } },
    // no look here: modules/companions puts Tamsin in the world, and only the talking happens in the story
    tamsin: { name: 'Tamsin', at: 'bikes' },
  },
  begin: ['start yard'],
  // "~ scene tools" plays a cutscene from scenes.ts after the conversation
  effects: { scene: { words: 1, run: (g, [id]) => (g as any).scenes.play(id) } },
  // the yard is guarded by people of the engine. When the last one is gone it sends campClear
  events: { campClear: (e) => 'clear ' + e.camp },
  jobs: {
    yard: {
      title: 'The yard up the road', first: 'take',
      stages: {
        take: { note: 'Some people hold the yard up the road, and they do not share.', goal: 'Take the yard, any way you like', at: 'yard', exits: [{ on: 'clear yard', to: 'tell' }, { on: 'when flag(street.goal) == 2', to: 'tell' }] },
        tell: { note: 'The yard is empty now. Robin will want to know.', goal: 'Tell Robin about the yard', at: 'corner', exits: [{ on: 'after 24', do: ['later 1 robin.call'], to: 'end:kept' }] },
      },
      outcomes: { shared: 'Robin and you share the tools.', kept: 'The tools are yours, and Robin heard it from somebody else.' },
    },
  },
  script: `
:: robin.hello who=robin once prio=5 if="active(yard)"
robin: You are the one from the house with the porch. I am Robin.
-> robin.ask

:: robin.yard who=robin if="at(yard, take)"
robin: Still standing. Good.
-> robin.ask

:: robin.ask
robin: The yard up the road has the good tools. The people in there do not share.
> How many are they? -> robin.many
> Any tips? -> robin.tips
[!cut] > Do you want a share of it? -> robin.share
> I will have a look. -> end

:: robin.many
robin: Four that I counted. The one with the rifle gives the orders.
-> robin.ask

:: robin.tips
robin: Cut their alarm first. Trust me on that one.
[night] robin: And it is dark. They see about as well as you do.
[!night] robin: Or wait until it is dark.
-> robin.ask

:: robin.share
robin: If you are offering. I can pay in bandages.
~ set cut
~ trust robin 1
> Deal. -> end

:: robin.done who=robin prio=9 if="at(yard, tell)"
[flag(street.quiet)] robin: Not one alarm. I sat right here and heard nothing.
[!flag(street.quiet)] robin: I think they heard that two towns over.
> The tools are yours too. #share -> robin.shared
> I am keeping the tools. #keep -> robin.kept

:: robin.shared
[cut] robin: You kept your word. Here, as promised.
[!cut] robin: I did not expect that. Here, take these.
~ give bandage 4
~ trust robin 2
~ end yard shared
~ scene tools

:: robin.kept
robin: Fair enough. You did the work.
~ trust robin -1
~ end yard kept

:: robin.call call=robin once
robin: I hear the yard is empty. You could have said something.
~ trust robin -1

:: tamsin.hello who=tamsin once
tamsin: You are the porch. I mean, you live at the one with the porch.
tamsin: I fix bikes. When there are bikes.
> I will keep an eye out for parts. -> tamsin.parts
> Good luck with that. -> end

:: tamsin.parts
tamsin: That is the nicest thing anybody said this week.
~ trust tamsin 1
`,
  barks: `
robin | trust.robin > 1 | Come by for coffee some time.
robin | rain | Good for the garden, at least.
robin | | Your car should still start. Press gently.
robin | | Quiet day. I will take it.
`,
};
