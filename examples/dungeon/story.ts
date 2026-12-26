// Two people, one job and two endings. The format is explained in modules/story/README.md.
import type { Content } from '../../modules/story/types';
import { at } from './map';

export const content: Content = {
  places: { cart: at('maud'), cell: at('aldous'), crypt: { ...at('gate.crypt'), r: 5 }, cells: { ...at('gate.cells'), r: 5 }, down1: at('down.crypt'), down2: at('down.cells'), down3: at('down.vault'), bell: { ...at('bell'), r: 4 }, key: at('chest.crypt') },
  people: {
    maud: { name: 'Maud', at: 'cart', a: 2.2, safe: true, mark: 'plain', look: { skin: '#b98a66', hair: '#c9c4bc', hairStyle: 'bun', top: '#4a4238', top2: '#8a7a5a', topKind: 'coat', legs: '#3a342e', shoes: '#2e2620', hat: 'brim', hatCol: '#3a3028' } },
    aldous: { name: 'Brother Aldous', at: 'cell', a: 1.6, safe: true, mark: 'gold', look: { skin: '#bfe2ee', hair: '#dff0f6', hairStyle: 'thin', beard: '#dff0f6', top: '#8fb8cc', top2: '#cfe8f2', topKind: 'coat', legs: '#7fa6ba', shoes: '#a8cfdf' } },
  },
  begin: ['start bell'], code: ['bell.choice'],
  // what dungeon.ts tells the story, and what the story asks of it
  events: { 'dungeon.gate': (e) => 'gate ' + e.id, 'dungeon.boss': () => 'fallen keeper', level: (e) => 'floor ' + -e.to },
  effects: { ending: { words: 1, run: (g, [which]) => g.bus.emit('dungeon.end', { which }) } },
  jobs: {
    bell: {
      title: 'The bell below', first: 'descend',
      stages: {
        descend: { note: 'A bell rings under the ruined abbey every night, and the dead answer it.', goal: 'Go down into the crypt', at: 'down1', exits: [{ on: 'floor 1', to: 'crypt' }] },
        crypt: { note: 'The way on is behind an iron gate at the end of the crypt.', goal: 'Find the key to the iron gate', at: 'key', exits: [{ on: 'when has(ironkey) > 0', to: 'gate' }, { on: 'gate crypt', to: 'cells' }] },
        gate: { note: 'I have the key.', goal: 'Open the iron gate', at: 'crypt', exits: [{ on: 'gate crypt', to: 'cells' }] },
        cells: { note: 'Below the crypt there are cells, and frost on every wall. Two levers hold the next gate.', goal: 'Pull both levers in the cells', exits: [{ on: 'gate cells', to: 'warden' }] },
        warden: { note: 'The gate is open. Something heavy walks behind it.', goal: 'Get past the warden and go down', at: 'down3', exits: [{ on: 'floor 3', to: 'keeper' }] },
        keeper: { note: 'The vault. Whoever rings the bell is down here.', goal: 'Stop the keeper of the bell', exits: [{ on: 'fallen keeper', to: 'choice' }] },
        choice: { note: 'The keeper is gone. The bell still hangs there.', goal: 'Go to the bell', at: 'bell' },
      },
      outcomes: { broken: 'The bell is broken. Nobody will wake again, and nobody will be remembered.', rung: 'The bell rang one last time, for everybody by name.' },
    },
  },
  script: `
:: maud.hello who=maud once prio=5
maud: You heard it too, then. Nobody comes up here at night unless they heard it.
maud: Three hundred years that bell has been buried. Tonight it rings.
-> maud.ask

:: maud.ask
maud: Ask, if you want. The night is long.
> Who is ringing it? -> maud.who
> What is down there? -> maud.what
> What do you want for the things on your cart? -> maud.cart
> I will go and stop it. -> maud.go

:: maud.who
maud: The brothers had a keeper. When the abbey fell he went down to look after it, and he shut the gates behind him.
maud: I never heard that he came up.
-> maud.ask

:: maud.what
maud: The crypt first. Then the cells, where they put the ones who talked. Then the vault.
maud: Mind the ones in colour. They were stubborn when they were alive as well.
-> maud.ask

:: maud.cart
maud: Silver. The dead have no use for it, so I would not feel bad.
-> maud.ask

:: maud.go
maud: Then take these. And light the braziers on your way: whoever falls down there wakes up at the last fire they lit.
~ give bandage 2
~ give bolts 6
~ set told

:: maud.end who=maud prio=9 if="done(bell)"
[out(bell, broken)] maud: It stopped. I felt it in my teeth, and then it stopped.
[out(bell, rung)] maud: I heard names. I heard my grandmother's name, and I do not know how.
maud: Go home. I will sweep up.

:: aldous.hello who=aldous once prio=5
aldous: You are warm. Forgive me, I had forgotten what that is like.
aldous: I am Aldous. They locked me in here for saying that the bell should be broken.
> And should it? -> aldous.bell
> Who is behind the gate? -> aldous.warden
> I have to go on. -> aldous.levers

:: aldous.bell
aldous: It has every one of our names in it, cast into the bronze. When it rings, we have to answer.
aldous: Break it, and nobody is called again. But then nobody is called by name, either.
aldous: Or ring it once more, and read the names out. All of them, to the end. He never got to the end.
~ set names
> Who is behind the gate? -> aldous.warden
> I have to go on. -> aldous.levers

:: aldous.warden
aldous: The warden. Slow, and very cold. Fire and heavy blows are what he does not like.
> Tell me about the bell. -> aldous.bell
> I have to go on. -> aldous.levers

:: aldous.levers
aldous: Two levers, one at each end of the gallery. And take this. It fits something the founder left in the vault.
~ give bonekey 1

:: bell.choice
*: The bell hangs still. There are names on it, in rings, from the rim to the crown.
[names] *: Aldous is among them, near the top.
> Break it. #silence -> bell.broken
> Ring it once more, and read the names. #farewell -> bell.rung
> Not yet. -> end

:: bell.broken
*: You bring the hammer of the keeper down on the rim until it cracks.
~ end bell broken
~ ending broken

:: bell.rung
*: You pull the rope, and you read. It takes until the morning.
~ end bell rung
~ ending rung
`,
  barks: `
maud | done(bell) | Quiet, for once.
maud | | Silver first, then the goods.
maud | | If you smell incense, turn around.
aldous | done(bell) | Thank you.
aldous | | I can hear him walking. Up and down. Up and down.
aldous | | It is not so cold when somebody talks.
`,
};
