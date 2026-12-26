// Four people, five small jobs, one after the other or side by side. The format is explained in modules/story/README.md.
import type { Content } from '../../modules/story/types';
import { AT } from './map';

export const content: Content = {
  places: { quay: { ...AT.quay, r: 6 }, osk: AT.osk, shop: AT.marit, green: AT.pia, tower: AT.tove, pond: { ...AT.pond, r: 12 }, beach: { x: AT.osk.x - 26, y: AT.osk.y + 1, r: 8 }, chest: AT.chest, point: { x: AT.tower.x, y: AT.tower.y + 9, r: 6 } },
  people: {
    osk: { name: 'Osk', at: 'osk', a: 1.6, safe: true, mark: 'plain', look: { skin: '#c98f68', hair: '#d8d4cc', hairStyle: 'thin', beard: '#e4e0d8', top: '#3f5f78', top2: '#f0e8d4', topKind: 'coat', legs: '#3a3f48', shoes: '#2f3a34', hat: 'beanie', hatCol: '#b8483a' } },
    marit: { name: 'Marit', at: 'shop', a: 1.6, safe: true, mark: 'plain', look: { skin: '#8a5638', hair: '#2a1d1a', hairStyle: 'bun', top: '#e8dcc0', top2: '#c8503a', topKind: 'apron', legs: '#4a5a6a', shoes: '#5a4030' } },
    pia: { name: 'Pia', at: 'green', a: .8, safe: true, mark: 'plain', look: { skin: '#f0c8a0', hair: '#c8602a', hairStyle: 'pony', top: '#5aa088', top2: '#f4e8c8', topKind: 'dress', legs: '#d8c8a8', shoes: '#c8483a', height: .78, build: .86 } },
    tove: { name: 'Tove', at: 'tower', a: 2, safe: true, mark: 'plain', look: { skin: '#d8a888', hair: '#8a8a90', hairStyle: 'long', top: '#4a4a6a', top2: '#e8d8a8', topKind: 'coat', legs: '#3a3a48', shoes: '#2a2a30', glasses: true } },
  },
  begin: ['start first'],
  // engine events and our own become signals a job can wait for
  events: { 'fish.caught': (e) => 'caught ' + e.id },
  values: { kinds: (g) => Object.keys((g as any).mods.find((m: any) => m.id === 'fishing').log()).length },
  effects: { stage: { words: 1, run: (g, [n]) => g.setStage(+n) }, scene: { words: 1, run: (g, [id]) => (g as any).scenes.play(id) } },
  jobs: {
    first: {
      title: 'A line in the water', first: 'meet',
      stages: {
        meet: { note: 'You have a cabin by the sea and no idea how to fish. Osk does.', goal: 'Talk to Osk on the quay', at: 'osk', exits: [] },
        catch: { note: 'Osk gave you a rod. Go to the water and cast.', goal: 'Catch a fish', at: 'quay', exits: [{ on: 'when kinds > 0', to: 'tell' }] },
        tell: { note: 'A real fish! Osk should see it.', goal: 'Show Osk your fish', at: 'osk', exits: [] },
      },
      outcomes: { done: 'Osk says you have the hands for it.' },
    },
    supper: {
      title: 'Supper on the quay', first: 'catch',
      stages: {
        catch: { note: 'Marit cooks for the whole village. She needs three herring from the sea and a perch from the pond in the woods.', goal: 'Bring Marit three herring and a perch', at: 'pond', exits: [{ on: 'when has(herring) >= 3 && has(perch) >= 1', to: 'bring' }] },
        bring: { note: 'Three herring and a perch, all for the pot.', goal: 'Bring the fish to Marit', at: 'shop', exits: [{ on: 'when has(herring) < 3 || has(perch) < 1', to: 'catch' }] },
      },
      outcomes: { done: 'The soup was good, and there was none left.' },
    },
    model: {
      title: 'A fish that holds still', first: 'catch',
      stages: {
        catch: { note: 'Pia wants to draw a flounder. They lie on the sand, off the beach west of the quay.', goal: 'Catch a flounder for Pia', at: 'beach', exits: [{ on: 'when has(flounder) >= 1', to: 'bring' }] },
        bring: { note: 'It looks annoyed. Pia will love it.', goal: 'Show Pia the flounder', at: 'green', exits: [{ on: 'when has(flounder) < 1', to: 'catch' }] },
      },
      outcomes: { done: 'Pia drew it and let it go. She gave you a rusty key for it.' },
    },
    lamp: {
      title: 'The dark lighthouse', first: 'find',
      stages: {
        find: { note: 'The lighthouse needs a great bulb. The last spare lies in the boathouse, in a locked chest. Things that are lost here end up with Pia.', goal: 'Find the great bulb', at: 'chest', exits: [{ on: 'when has(bulb) > 0', to: 'bring' }] },
        bring: { note: 'The bulb is as big as a pumpkin. Do not trip.', goal: 'Carry the bulb to Tove', at: 'tower', exits: [] },
      },
      outcomes: { done: 'The light turns again.' },
    },
    moon: {
      title: 'The moonfin', first: 'catch',
      stages: {
        catch: { note: 'Tove says the moonfin came to the light every night, below the lighthouse. Wait for the dark, by a fire if you like. A better rod would help.', goal: 'Fish below the lighthouse after dark', at: 'point', exits: [{ on: 'caught moonfin', to: 'show' }] },
        show: { note: 'You have it. Osk told everybody for forty years, and nobody believed him.', goal: 'Show Osk the moonfin', at: 'osk', exits: [] },
      },
      outcomes: { free: 'You let it go, and the whole village watched it swim.', kept: 'It hangs in the Bait Box now, and people come from far away to look at it.' },
    },
  },
  script: `
:: osk.hello who=osk once prio=9 if="at(first, meet)"
osk: So you are the one who took the empty cabin. Can you fish?
> Not at all. -> osk.rod
> How hard can it be? -> osk.rod

:: osk.rod
osk: Ha. Here. This was my first rod, and it has forgotten more than you know.
~ give rod
~ give worm 10
~ go first catch
osk: Cast, and wait. When it bites, strike. Then reel, but let go when it darts, or the line snaps.
osk: Out of worms? The bucket next to me is for everybody.

:: osk.first who=osk prio=8 if="at(first, tell)"
osk: Look at that. It is a fish, and it is on the right end of the line!
~ give coin 10
~ end first done
osk: Marit in the Bait Box buys what you catch. She could use some help, too.

:: osk.moon who=osk prio=9 if="at(moon, show) && has(moonfin) > 0"
osk: That is it. That is the one. Forty years, and it has not aged a day.
osk: I had it on the line once, when the light still turned. They all laughed.
> Let us put it back, together. #let it go -> osk.free
> Marit should hang it on her wall. #keep it -> osk.kept

:: osk.free
osk: Yes. Yes, I think that is right. Call the others.
~ take moonfin 1
~ end moon free
~ scene free

:: osk.kept
osk: So they can never say again that I made it up. Call the others.
~ take moonfin 1
~ give coin 200
~ end moon kept
~ scene kept

:: marit.hello who=marit once prio=5 if="!at(first, meet)"
marit: Fresh faces and fresh fish, my two favourites. I buy, I sell, I cook.
marit: I am making soup for everybody. Three herring from the sea, one perch from the pond in the woods. Can you?
~ start supper
> For soup? Always. -> end
> Where is that pond? -> marit.pond

:: marit.pond
marit: Up the path behind your cabin, between the pines. Mornings are good there.

:: marit.soup who=marit prio=8 if="active(supper) && has(herring) >= 3 && has(perch) >= 1"
marit: Three herring and a perch! Sit down, sit down.
~ take herring 3
~ take perch 1
~ give coin 40
~ give cutbait 4
~ end supper done
marit: Take this, and some of my cut bait. The shy ones come for it. Any herring makes more of it.

:: pia.hello who=pia once prio=5 if="!at(first, meet)"
pia: I draw fish. The problem is that they never hold still.
pia: Except flounders. A flounder is a fish that has given up. Can you get me one?
~ start model
> One bored fish, coming up. -> end

:: pia.done who=pia prio=8 if="active(model) && has(flounder) >= 1"
pia: Look at its face! Wait. Wait. Done. Off you go, little pancake.
~ take flounder 1
~ give key
~ end model done
pia: You can have this. I found it on the beach. It has a ribbon, so it must be important.

:: tove.hello who=tove once prio=5 if="!at(first, meet)"
tove: Mind the step. It has been dark up there for forty years.
tove: The great bulb burned out. There was a spare, locked away in the boathouse, and then somebody lost the key.
~ start lamp
> Who finds things around here? -> tove.who
> I will look around. -> end

:: tove.who
tove: Ask Pia. That child has found two of my own hats.

:: tove.bulb who=tove prio=8 if="active(lamp) && has(bulb) > 0"
tove: Where did you... no. Do not tell me. Hold the ladder.
~ take bulb 1
~ stage 1
~ end lamp done
~ start moon
tove: There. When it is dark it will turn again. And maybe the moonfin comes back to it.
~ scene lit
`,
  barks: `
osk | out(moon, free) | It looked back at me. You saw that, too.
osk | out(moon, kept) | I say good morning to it, every day.
osk | active(moon) && !night | It only came at night. Sit by the fire until it is dark.
osk | rain | Rain! The eels will be out.
osk | | Let go when it darts. That is the whole secret.
osk | | The end of the pier is the good spot in the evening.
marit | done(moon) | Soup is on the house today.
marit | rain | Come in, you are dripping on the worms.
marit | | A good rod is not cheap, and a cheap rod is not good.
marit | | One herring makes three pieces of bait. You can cut it anywhere.
pia | done(moon) | I drew the moonfin. I needed three pages.
pia | | I am drawing the sea. It is mostly blue.
pia | | Did you know that squid have three hearts?
tove | done(lamp) && night | Look at it turn.
tove | done(lamp) | I sleep in the daytime now, like I used to.
tove | | The gulls think the tower is theirs.
`,
};
