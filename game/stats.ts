// Every number that skills, weapons, cards and buffs can change. The text here is what the player reads, so a node can never promise something the game does not do.
// kind: p = percent added (12 means +12%), n = flat number. "{v}" is the value.
export const STATS: Record<string, string> = {
  hp: '{v} health', stam: '{v} stamina', regen: '{v} health a second out of fights', stamRegen: '{v}% stamina recovery', speed: '{v}% movement speed', armor: '{v}% less damage taken',
  dmg: '{v}% damage', melee: '{v}% melee damage', gun: '{v}% gun damage', skill: '{v}% skill damage', atkSpeed: '{v}% attack speed', crit: '{v}% critical chance', critDmg: '{v}% critical damage', heavy: '{v}% heavy attack damage', reach: '{v}% melee reach', arc: '{v}% wider swings',
  noise: '{v}% less noise', loot: '{v}% better loot', xp: '{v}% experience', scrap: '{v}% scrap found', shove: '{v}% shove power', knock: '{v}% knockback', stagger: '{v}% stagger', reload: '{v}% faster reloads', cd: '{v}% faster card recovery', healPow: '{v}% healing', thorns: '{v} damage to anything that hits you', dodge: '{v}% cheaper dodges', swingCost: '{v}% cheaper swings',
  // conditions
  vsBurn: '{v}% damage to burning foes', vsChill: '{v}% damage to chilled or frozen foes', vsPoison: '{v}% damage to poisoned foes', vsBleed: '{v}% damage to bleeding foes', vsStun: '{v}% damage to staggered foes', vsFull: '{v}% damage to unhurt foes', vsLow: '{v}% damage to nearly finished foes', vsRank: '{v}% damage to stronger ranks', lowHp: '{v}% damage while under half health', afterDodge: '{v}% damage for 2 s after a dodge', afterKill: '{v}% damage for 4 s after a kill', crowd: '{v}% damage with three or more foes close by', alone: '{v}% damage to a lone target', night: '{v}% damage at night', sneak: '{v}% damage from hiding', still: '{v}% damage standing still', moving: '{v}% damage on the move', far: '{v}% damage beyond 6 m',
  // fire
  igniteCh: '{v}% chance on hit to ignite', burnDmg: '{v}% burn damage', burnDur: '{v}% longer burns', burnSpread: '{v}% chance a burning kill spreads its fire', fireRes: '{v}% less fire damage taken', burnShove: 'Shoving a burning foe spreads its fire', fireStep: 'Sprinting leaves fire that burns for {v} a second', blastKill: '{v}% chance a burning kill bursts',
  // frost
  chillCh: '{v}% chance on hit to chill', freezeCh: '{v}% chance on hit to freeze', chillPow: '{v}% stronger chill', freezeDur: '{v}% longer freezes', shatter: 'Frozen foes shatter for {v}% of their health', coldAura: 'Foes near you slow by {v}%', brittle: '{v}% critical chance against frozen foes',
  // toxin
  poisonCh: '{v}% chance on hit to poison', poisonDmg: '{v}% poison damage', poisonDur: '{v}% longer poison', poisonSpread: '{v}% chance a poisoned kill leaves a cloud', weaken: 'Poisoned foes hit {v}% softer', gas: 'Toxin clouds catch fire and burst for {v}% more', leech: 'Heal {v} when a poisoned foe dies',
  // power
  quake: 'Heavy hits crack the ground for {v}% of the damage around you', cleave: '{v} more targets per swing', unstop: '{v}% less slowdown from being hit', shoveDmg: 'Shoves deal {v} damage', slamStun: 'Heavy hits stun for {v}% longer', grit: 'Below a third health, take {v}% less damage', breaker: '{v}% damage to doors, walls and barricades',
  // blade
  bleedCh: '{v}% chance on hit to bleed', bleedDmg: '{v}% bleed damage', bleedDur: '{v}% longer bleeds', reopen: '{v}% chance a finished wound opens again', twin: 'Every third light hit strikes twice for {v}%', flurry: '{v}% attack speed for 3 s after a critical hit', lifesteal: 'Heal {v} on a bleeding kill',
  // guns
  mag: '{v} rounds in the magazine', pierce: 'Shots pass through {v} more foes', gunNoise: '{v}% quieter guns', blast: '{v}% blast and trap damage', blastR: '{v}% blast radius', lastRound: 'The last round hits for {v}% more', ricochet: '{v}% chance a shot jumps to another target', quickdraw: 'First shot after a swap hits for {v}% more', scavenge: '{v}% chance to keep a round',
  // stealth
  unseen: '{v}% harder to notice', crouchSpeed: '{v}% crouch speed', vanish: 'Kills from hiding make you unseen for {v} s', soft: 'Footsteps carry {v}% less', decoyDur: '{v}% longer decoys', nightEye: '{v}% better sight in the dark',
  // support
  bandage: 'Bandages heal {v} more', wellFed: 'Food keeps you going {v}% longer', lamp: 'Take {v}% less damage in the light', compDmg: '{v}% companion damage', compHp: '{v}% companion health', kindle: 'Resting at a fire heals {v}% more', wardDur: '{v}% longer wards', secondWind: 'Once a night, survive a killing blow with {v} health',
  // wild
  calm: 'Animals let you {v}% closer', beastDmg: '{v}% damage from animals that fight for you', packSize: '{v} more in the pack', packDur: '{v}% longer calls', scent: 'Sense foes through walls within {v} m', herd: '{v}% movement speed near living animals', hunter: 'Animals give {v}% more experience', claws: 'Unarmed hits deal {v} more',
  // powers
  ailDur: '{v}% longer ails from your powers', comboPow: '{v}% stronger combinations',
  // vehicles
  drive: '{v}% vehicle speed', ram: '{v}% ramming damage', fuel: '{v}% less fuel burned',
};
/** Keystones and bridges may also switch these on. Value 1 = on. */
export const RULES: Record<string, string> = {
  meleeIgnites: 'Every melee hit ignites. You can no longer chill or freeze.', fireHeals: 'Fire heals you instead of hurting. Rain halves your stamina recovery.', longFires: 'Fires you start last twice as long. They burn you too.',
  chillFreezes: 'Chill always becomes a freeze. Your attacks are 15% slower.', stillFreeze: 'Standing still for a second freezes the ground around you. You cannot sprint.', critShatters: 'Critical hits shatter. You take 20% more damage.',
  endlessPoison: 'Poison never wears off. Your hits deal 25% less.', cloudsHeal: 'Poison clouds heal you. Bandages do nothing.', poisonKillsSpread: 'Every poisoned kill spreads. You are always lightly poisoned.',
  oneHanded: 'Two-handed weapons swing like one-handed ones. You cannot use guns.', unmovable: 'You cannot be knocked down or grabbed by fewer than four. You cannot dodge.', lowHpPower: 'The less health you have, the harder you hit. Healing is halved.',
  stackBleed: 'Bleeding stacks without limit. Your hits cannot stagger.', critUnhurt: 'Critical hits always land on unhurt foes. Heavy attacks are gone.', bleedKillsHeal: 'Bleeding foes heal you when they die. You lose 25% of your health.',
  singleRound: 'Magazines hold one round. It hits five times as hard.', safeBlasts: 'Your blasts never hurt you. Guns are 40% louder.', autoAim: 'Shots from ready stance never miss the nearest target. You move 15% slower with a gun.',
  shadowAlly: 'Your shadow fights beside you at night. You have 30% less health by day.', quickForget: 'Foes forget you after two seconds. You deal 20% less damage when seen.', nightSight: 'Night is your day: full sight, 20% speed. Daylight dims everything.',
  fireCooldown: 'Cards recover twice as fast by a fire, and slower everywhere else.', immortalAllies: 'Companions cannot be killed while you stand. They take half their wounds from you.', wideHome: 'Safehouses reach twice as far. You cannot heal outside one except with bandages.',
  noPredators: 'Predators never attack you. Foes can smell you from further away.', heavyFists: 'Unarmed hits count as heavy. You cannot hold weapons.', dogPower: 'Your dog hits as hard as you do. You hit 25% softer.',
  // bridges, one line each
  heavyShatters: 'Heavy hits shatter anything frozen', burnShatters: 'Igniting a frozen foe deals its freeze as burst damage', poisonExplodes: 'Fire makes poisoned foes explode', heavyFire: 'Heavy hits set the ground alight', burnBleeds: 'Bleeding foes that catch fire take the rest of the bleed at once', shotgunFire: 'Shotguns set what they hit on fire', dodgeFrost: 'Dodging leaves frost behind you', chillPoison: 'Poison spreads faster through chilled foes', bleedPoisons: 'Bleeding also poisons', bulletsPoison: 'Bullets poison', poisonSilences: 'Poisoned foes cannot get up or call', heavyBleeds: 'Heavy hits always cause bleeding', sprintShoves: 'Sprinting shoves whatever is in the way', blastKnockdown: 'Traps and blasts knock everything down', silentKills: 'Kills from hiding make no sound', bleedBlinds: 'Bleeding foes lose track of you', silentFirst: 'The first shot from hiding is silent', quietBlasts: 'Your blasts do not wake the street', lightHides: 'Light no longer gives you away', bandageCures: 'Bandages also cure poison and fire', animalsWarn: 'Animals warn you of foes nearby', foodFeedsAllies: 'Food also heals your companion and your dog', fireScares: 'Campfires keep foes away', animalsAssist: 'Animals attack what you hit', animalArmor: 'Each animal nearby makes you tougher',
};
export const RULE_KEYS = Object.keys(RULES);
const TURNED: Record<string, string> = { less: 'more', harder: 'easier', cheaper: 'costlier', quieter: 'louder', longer: 'shorter', faster: 'slower', stronger: 'weaker', better: 'worse', wider: 'narrower' };
export function statText(k: string, v: number): string {
  if (RULES[k]) return RULES[k]; let t = STATS[k]; if (!t) return '??' + k; const m = v < 0 && t.match(/^\{v\}% (less|harder|cheaper|quieter|longer|faster|stronger|better|wider)/); if (m) { t = t.replace(m[1], TURNED[m[1]]); v = -v; } // "5% more noise", never "-5% less noise"
  const s = (!m && t.startsWith('{v}') && !/^\{v\}% (chance|critical chance|less|harder|cheaper|quieter|longer|faster|stronger|better|wider)/.test(t) ? (v > 0 ? '+' : '') : '') + (Math.round(v * 10) / 10);
  return t.replace('{v}', s);
}
