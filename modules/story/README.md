# Story module

Conversations with choices, jobs with several ways through and several ends, consequences that arrive later, calls, short lines for passers-by, and a journal. All of it is plain data in `game/story.ts`, and all of it is saved, also in the middle of a sentence.

| File | What it holds |
|---|---|
| `game/story.ts` | The content: people, places, jobs, script, barks. Rewrite this one for a new game |
| `types.ts` | The shape of that content. Read it first |
| `script.ts` | The writing format |
| `expr.ts` | Conditions |
| `engine.ts` | The rules. Needs no browser |
| `effects.ts`, `values.ts` | What scripts can do to the game, and what conditions can read from it |
| `index.ts`, `screen.ts` | The module: people to talk to, marks, goals, calls, the conversation and the journal |
| `check.ts` | Reads a story and lists what is wrong with it |

## Writing

```
:: baker.hello who=baker once prio=5 if="active(bread) && !night"
baker: You came about the flour.
[trust.baker > 2] baker: Good to see you.
~ set told
> I will get it. -> baker.thanks
[has(scrap) >= 5] > Take this instead. #trade -> baker.trade
> Not today. -> end
```

- `::` starts a node. With `who=` it opens when the player talks to that person, the highest `prio` first. With `call=` it rings, waits until it is answered in the journal, and with an `if=` it rings by itself. With neither it is only reached from elsewhere.
- `name: text` is a line, `*: text` is something the player notices, `~` is an effect, `>` a choice, `->` a jump. `-> end` closes. `#word` after a choice is a small label at its right.
- `[condition]` in front makes any of them depend on something.
- `once` nodes never come back. A node named `after.<person>` runs eight hours after that person died.
- A conversation cannot be walked away from, so no effect in it is ever skipped.
- Barks are one per line: `person | condition | text`. Each is said once before any repeats.

**Conditions** read what the story has `set`, `trust.<person>`, `refused.<job>`, everything in `values.ts` and the game's own `values`. Functions: `alive here met` (person), `unheard heard active done` (job), `at(job, stage)`, `out(job, outcome)`, `seen(node)`, `has(item)` for how many, `flag(name)` for `g.flags`.

**Effects**: `set x [n]`, `add x n`, `trust who n`, `hear refuse start` a job, `go job stage`, `end job outcome`, `later hours node`, `run node`, `place who spot`, `leave who`, `dead who`, and from `effects.ts` `give take xp heal flag toast sound mode`. A game adds its own in `effects`. One that puts something into the world says `keep: true` and runs again after loading, until an effect that `clears` it.

## Jobs

A job has stages, and each stage has ways out. The first one whose trigger happens and whose `if` holds is taken. Triggers:

- `reach place`, `after hours`, `when condition`, `died person`
- anything else is a signal of the game. Turn engine events into signals with `events: { campClear: (e) => 'clear ' + e.camp }`, or send one from a module with `tale.now.signal('use lever')`.

`gone` says where a stage goes when somebody it needs dies or leaves. `doors` lets the player stumble into a job. `other` is what happens when nobody takes care of it. `goal` and `at` put a line and an arrow on the screen.

## In the game

`story(content)` in `game/main.ts` makes the module. `.now` on it is the running story, for your own modules: `state(job)`, `get(value)`, `test(condition)`, `fx(effect)` (name the nodes you start with it in `code`, so that the checker knows them), `here(person)`. It also sends `story.start story.stage story.done story.heard story.call story.open story.line story.close story.say` over the bus.

A person with a `look` and a place is put into the world and taken out of it. Without a `look` the game does that itself, and only the talking happens here.

`trust.<person>` is the one number for how somebody feels about the player. A companion system should read and change that one.

## Changing a story that people already play

Add jobs, nodes and people freely: they appear in old saves too. A stage that was removed restarts its job from the beginning, a job that was removed is forgotten, and a conversation that was rewritten while it was open closes.

`npm test -- unit story` runs `check.ts` on `game/story.ts`, the rules, and the demo's story in the browser.
