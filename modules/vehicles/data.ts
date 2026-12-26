// Every vehicle and every part, as data. Numbers are metres, seconds and kilograms unless noted.
export type Kind = 'bicycle' | 'moto' | 'car';
export type Track = 'road' | 'dirt' | 'ram' | 'haul' | 'quiet';
export const TRACKS: Track[] = ['road', 'dirt', 'ram', 'haul', 'quiet'];
export const TRACK_INFO: Record<Track, { name: string; how: string; col: string }> = {
  road: { name: 'Road', how: 'Drive fast on pavement and take clean corners', col: '#2b3440' },
  dirt: { name: 'Dirt', how: 'Cross fields, mud and forest', col: '#8a5a2c' },
  ram: { name: 'Ram', how: 'Hit foes and break through fences', col: '#8c2f28' },
  haul: { name: 'Haul', how: 'Carry supplies and people over distance', col: '#3f6242' },
  quiet: { name: 'Quiet', how: 'Pass foes without waking them', col: '#4a4560' },
};
export type ModelId = 'bicycle' | 'dirtbike' | 'cruiser' | 'wagon' | 'pickup' | 'muscle' | 'camper' | 'jeep' | 'bus' | 'classic';
export interface VehicleDef {
  id: ModelId; name: string; line: string; kind: Kind; closed: boolean;
  L: number; W: number; wb: number; mass: number;
  top: number; accel: number; brake: number; grip: number; yaw: number; // m/s, m/s2, m/s2, sideways m/s2, how quickly it answers the wheel
  dirt: number;                 // 0 helpless off the road, 1 at home there
  noise: number;                // metres the engine carries at full throttle
  tank: number; burn: number;   // fuel units, and units a second at full throttle
  hp: number; cargo: number; seats: number; // cargo units; seats besides yours
  cols: [string, string][];     // body, second colour
  gears: number; rare?: boolean; make?: string; // the invented make typed on the registration card
}
const D = (d: VehicleDef) => d;
export const VEHICLES: Record<ModelId, VehicleDef> = {
  bicycle: D({ id: 'bicycle', name: 'Bicycle', line: 'Silent, needs no fuel, and goes over a fence with you.', kind: 'bicycle', closed: false, L: 1.75, W: .5, wb: 1.05, mass: 95, top: 8.6, accel: 3.6, brake: 7, grip: 9.2, yaw: 9, dirt: .55, noise: 0, tank: 0, burn: 0, hp: 60, cargo: 4, seats: 0, gears: 1, cols: [['#b02a34', '#7a4028'], ['#2f6f6a', '#7a4028'], ['#c98a2c', '#2b3440']] }),
  dirtbike: D({ id: 'dirtbike', name: 'Dirt bike', line: 'Best thing there is off the road. Loud, and one hit knocks you off.', kind: 'moto', closed: false, L: 2.05, W: .6, wb: 1.4, mass: 190, top: 19, accel: 9.5, brake: 10, grip: 10.4, yaw: 8, dirt: .96, noise: 36, tank: 20, burn: .045, hp: 80, cargo: 2, seats: 0, gears: 5, cols: [['#e2701c', '#e6cf9a'], ['#2f66ad', '#e8dcc0']] }),
  cruiser: D({ id: 'cruiser', name: 'Cruiser', line: 'Fastest thing on two wheels. Weaves through wrecks, hates mud.', kind: 'moto', closed: false, L: 2.35, W: .75, wb: 1.65, mass: 330, top: 26, accel: 9, brake: 10.5, grip: 11.0, yaw: 6, dirt: .22, noise: 34, tank: 26, burn: .054, hp: 110, cargo: 4, seats: 1, gears: 5, cols: [['#2b2b36', '#5e2f24'], ['#6a2433', '#5e2f24']] }),
  wagon: D({ id: 'wagon', name: 'Station wagon', line: 'Good at everything, best at nothing, and there is one on every street.', kind: 'car', closed: true, L: 4.8, W: 1.85, wb: 2.85, mass: 1500, top: 20, accel: 5.6, brake: 10, grip: 10.2, yaw: 5.5, dirt: .42, noise: 22, tank: 45, burn: .090, hp: 200, cargo: 14, seats: 3, gears: 4, cols: [['#7f2743', '#8b4a26'], ['#5f7350', '#7a5433'], ['#3f6288', '#8a5f38'], ['#bfa877', '#74502e']] }),
  pickup: D({ id: 'pickup', name: 'Pickup', make: 'Fieldmaster', line: 'Hauls anything, goes anywhere, drinks like it.', kind: 'car', closed: true, L: 5.1, W: 1.95, wb: 3.1, mass: 1800, top: 19, accel: 5.4, brake: 9, grip: 9.5, yaw: 4.8, dirt: .74, noise: 27, tank: 50, burn: .144, hp: 240, cargo: 26, seats: 1, gears: 4, cols: [['#2f68b0', '#e6d3ae'], ['#a8432a', '#e6d3ae'], ['#4f6a3a', '#d8d2c0']] }),
  muscle: D({ id: 'muscle', name: 'Muscle car', line: 'Speed and a hard nose. Useless off the road.', kind: 'car', closed: true, L: 4.75, W: 1.9, wb: 2.75, mass: 1600, top: 27, accel: 9.2, brake: 10.5, grip: 10.7, yaw: 5.8, dirt: .14, noise: 38, tank: 42, burn: .153, hp: 210, cargo: 7, seats: 1, gears: 4, cols: [['#eaa81e', '#25242c'], ['#8a2438', '#e0d3b0']] }),
  camper: D({ id: 'camper', name: 'Camper van', line: 'A small safehouse on wheels. Slow, and hard to turn.', kind: 'car', closed: true, L: 5.5, W: 2.05, wb: 3.2, mass: 2300, top: 15, accel: 3.6, brake: 8, grip: 8.1, yaw: 3.8, dirt: .3, noise: 25, tank: 60, burn: .135, hp: 240, cargo: 34, seats: 3, gears: 4, cols: [['#dcc9a4', '#4f7d3c'], ['#d9d4c2', '#3f7a86']] }),
  jeep: D({ id: 'jeep', name: 'Army jeep', line: 'Dirt and armor. Somebody will want it back.', kind: 'car', closed: true, L: 3.9, W: 1.8, wb: 2.4, mass: 1450, top: 18.5, accel: 6.8, brake: 10, grip: 9.8, yaw: 6, dirt: .93, noise: 27, tank: 46, burn: .108, hp: 280, cargo: 12, seats: 3, gears: 4, cols: [['#5c6640', '#454d30']] }),
  bus: D({ id: 'bus', name: 'City bus', line: 'Twelve seats, for moving a whole crew.', kind: 'car', closed: true, L: 8.6, W: 2.4, wb: 5.2, mass: 6500, top: 14.5, accel: 3, brake: 7.5, grip: 7.6, yaw: 2.8, dirt: .25, noise: 34, tank: 90, burn: .198, hp: 460, cargo: 40, seats: 12, gears: 5, cols: [['#eda31c', '#25242c']], rare: true }),
  classic: D({ id: 'classic', name: 'Restored classic', line: 'Somebody kept it under a sheet for years. The best car on the map.', kind: 'car', closed: true, L: 4.95, W: 1.92, wb: 2.9, mass: 1650, top: 29.5, accel: 10.4, brake: 11.5, grip: 11.5, yaw: 6, dirt: .2, noise: 34, tank: 50, burn: .135, hp: 260, cargo: 9, seats: 3, gears: 4, cols: [['#1f3a44', '#d8c79a']], rare: true }),
};

// ---------- parts ----------
/** Everything a part can change. Fractions unless noted; all are added up over fitted parts. */
export interface Mods { top: number; accel: number; brake: number; gripRoad: number; dirt: number; dirtPull: number; turn: number; noise: number; coastNoise: number; nightNoise: number; armor: number; scenery: number; hp: number; ramSpeed: number; ramDmg: number; clog: number; blades: number; tank: number; burn: number; cargo: number; seats: number; loadPen: number; ice: number; repair: number; decoy: number; melee: number; light: number }
export type Slot = 'tires' | 'engine' | 'brakes' | 'suspension' | 'intake' | 'gearbox' | 'belly' | 'front' | 'sides' | 'wheels' | 'frame' | 'roof' | 'tank' | 'seats' | 'box' | 'exhaust' | 'lights' | 'clutch' | 'horn' | 'clip';
export const SLOT_NAME: Record<Slot, string> = { tires: 'Tires', engine: 'Engine', brakes: 'Brakes', suspension: 'Suspension', intake: 'Intake', gearbox: 'Gearbox', belly: 'Underside', front: 'Front', sides: 'Sides', wheels: 'Wheels', frame: 'Frame', roof: 'Luggage', tank: 'Tank', seats: 'Seats', box: 'Tool box', exhaust: 'Exhaust', lights: 'Lights', clutch: 'Clutch', horn: 'Horn', clip: 'Handlebar' };
export type Twist = 'rainline' | 'kick' | 'tuck' | 'slide' | 'freewheel' | 'mud' | 'hop' | 'firsthit' | 'crawl' | 'icegrip' | 'bowl' | 'seatbelt' | 'spikes' | 'bleed' | 'train' | 'stubborn' | 'longswing' | 'strapped' | 'reserve' | 'rest' | 'heavyhit' | 'mend' | 'creep' | 'dark' | 'glide' | 'callout' | 'softstep' | 'breathe' | 'glare';
export interface PartDef { id: string; name: string; slot: Slot; track: Track; kinds: Kind[]; mods: Partial<Mods>; twist: Twist; twistText: string; look: string }
const C: Kind[] = ['car'], M: Kind[] = ['moto'], B: Kind[] = ['bicycle'], CM: Kind[] = ['car', 'moto'], MB: Kind[] = ['moto', 'bicycle'], ALL: Kind[] = ['car', 'moto', 'bicycle'];
const P = (id: string, name: string, slot: Slot, track: Track, kinds: Kind[], mods: Partial<Mods>, twist: Twist, twistText: string, look: string): PartDef => ({ id, name, slot, track, kinds, mods, twist, twistText, look });
/** mods are per Mk: a Mk II part counts twice, a Mk III three times and adds its twist. */
export const PARTS: PartDef[] = [
  // road
  P('street', 'Street tires', 'tires', 'road', ALL, { gripRoad: .08, dirt: -.04 }, 'rainline', 'Wet roads grip like dry ones', 'White lettering on smooth black tires'),
  P('tuned', 'Tuned engine', 'engine', 'road', CM, { top: .05, accel: .08, noise: .05 }, 'kick', 'A clean corner gives 2 seconds of extra pull', 'An air scoop through the hood'),
  P('chainring', 'Big chainring', 'engine', 'road', B, { top: .06, accel: .05 }, 'kick', 'A clean corner gives 2 seconds of extra pull', 'A brass chainring the size of a plate'),
  P('brakes', 'Better brakes', 'brakes', 'road', ALL, { brake: .15 }, 'tuck', 'Braking in a turn makes it tighter', 'Red calipers'),
  P('lowered', 'Low springs', 'suspension', 'road', C, { gripRoad: .05, turn: .07, dirt: -.03 }, 'slide', 'Handbrake slides keep your speed', 'Sits lower on its wheels'),
  P('bars', 'Drop bars', 'suspension', 'road', MB, { gripRoad: .05, turn: .07 }, 'slide', 'Handbrake slides keep your speed', 'Low handlebars'),
  P('longgears', 'Long gears', 'gearbox', 'road', ALL, { top: .04, burn: -.09 }, 'freewheel', 'Coasting burns nothing and holds your speed', 'A chrome shifter'),
  // dirt
  P('knobby', 'Knobby tires', 'tires', 'dirt', ALL, { dirt: .12, gripRoad: -.03 }, 'mud', 'Mud no longer slows you', 'Thick tires with deep tread'),
  P('lift', 'Lift kit', 'suspension', 'dirt', C, { dirt: .08, scenery: .05 }, 'hop', 'Rolls over low fences and leaves them standing', 'Sits higher on its wheels'),
  P('fork', 'Long forks', 'suspension', 'dirt', MB, { dirt: .09, scenery: .05 }, 'hop', 'Rolls over low fences and leaves them standing', 'Longer front forks'),
  P('skid', 'Skid plate', 'belly', 'dirt', CM, { scenery: .16, dirt: .02 }, 'firsthit', 'The first crash each minute does no damage', 'A steel plate under the nose'),
  P('lowgear', 'Low gears', 'gearbox', 'dirt', ALL, { dirtPull: .16, dirt: .04 }, 'crawl', 'Pulls 60% harder from a crawl off the road', 'A second shift lever'),
  P('chains', 'Snow chains', 'tires', 'dirt', C, { ice: .22, dirt: .07, noise: .04 }, 'icegrip', 'Frozen ground grips like dry road', 'Chains around the tires'),
  P('snorkel', 'Raised intake', 'intake', 'dirt', C, { dirtPull: .1, accel: .03 }, 'breathe', 'Burns half the fuel off the road', 'A tall intake pipe beside the windshield'),
  P('lamps', 'Lamp rack', 'lights', 'dirt', C, { light: .2 }, 'glare', 'At night with the lights on, it hits foes 40% harder', 'A row of amber lamps over the cab'),
  // ram
  P('cattle', 'Cattle bar', 'front', 'ram', C, { ramSpeed: .15, armor: .05, ramDmg: .1 }, 'bowl', 'Foes you hit knock down the ones behind them', 'A steel bar across the nose'),
  P('plow', 'Plow wedge', 'front', 'ram', C, { clog: .24, ramSpeed: .07 }, 'train', 'A crowd can slow it but never stop it', 'A bolted steel wedge'),
  P('crash', 'Crash bars', 'front', 'ram', M, { armor: .08, ramSpeed: .1 }, 'seatbelt', 'A hit no longer knocks you off', 'Steel hoops around the engine'),
  P('doors', 'Door plates', 'sides', 'ram', C, { armor: .1, top: -.01 }, 'spikes', 'Foes hurt themselves beating on the doors', 'Steel plates riveted down the sides'),
  P('blades', 'Wheel blades', 'wheels', 'ram', C, { blades: 1 }, 'bleed', 'The blades leave foes bleeding', 'Mower blades on the hubs'),
  P('braced', 'Braced frame', 'frame', 'ram', ALL, { hp: .18, ramDmg: .04 }, 'stubborn', 'At zero health it runs 20 more seconds', 'Welded braces at the corners'),
  P('batclip', 'Bat clip', 'clip', 'ram', MB, { melee: 10 }, 'longswing', 'Swings from the saddle reach 30% further', 'A taped clip on the handlebar'),
  // haul
  P('rack', 'Roof rack', 'roof', 'haul', C, { cargo: .3 }, 'strapped', 'A full load no longer slows you', 'A rack with rope and a tarp'),
  P('panniers', 'Saddle bags', 'roof', 'haul', MB, { cargo: .5 }, 'strapped', 'A full load no longer slows you', 'Canvas bags over the back wheel'),
  P('bigtank', 'Bigger tank', 'tank', 'haul', CM, { tank: .25 }, 'reserve', 'Running dry leaves 40 seconds of reserve', 'A jerry can strapped on the back'),
  P('bench', 'Bench seats', 'seats', 'haul', C, { seats: 1, cargo: .05 }, 'rest', 'You heal slowly while driving', 'Plaid blankets in the back window'),
  P('springs', 'Heavy springs', 'suspension', 'haul', C, { loadPen: .25, ramDmg: .05 }, 'heavyhit', 'The fuller the load, the harder it hits', 'Yellow coils at the wheels'),
  P('toolroll', 'Tool box', 'box', 'haul', ALL, { repair: .2 }, 'mend', 'Parked, it mends itself up to half health', 'A red tool box'),
  // quiet
  P('muffler', 'Muffler', 'exhaust', 'quiet', CM, { noise: -.15 }, 'creep', 'Makes no sound below a third of its top speed', 'A fat new tailpipe'),
  P('blackout', 'Blackout lights', 'lights', 'quiet', ALL, { nightNoise: -.1 }, 'dark', 'With the lights off at night, noise carries half as far', 'Taped headlights with a thin slit'),
  P('clutch', 'Soft clutch', 'clutch', 'quiet', CM, { coastNoise: -.25, noise: -.03 }, 'glide', 'Coasting is silent', 'A felt-wrapped lever'),
  P('decoy', 'Decoy horn', 'horn', 'quiet', CM, { decoy: 8 }, 'callout', 'The horn carries twice as far', 'A trumpet horn on the fender'),
  P('bell', 'Thrown bell', 'horn', 'quiet', B, { decoy: 7 }, 'callout', 'The bell carries twice as far', 'A big brass bell'),
  P('softtires', 'Soft tires', 'tires', 'quiet', B, { gripRoad: .04, dirt: .06 }, 'softstep', 'Gravel and leaves make no sound under you', 'Fat cream tires'),
];
export const PART: Record<string, PartDef> = Object.fromEntries(PARTS.map(p => [p.id, p]));
export const MAX_UPGRADES = 12;
export const MK = ['', 'Mk I', 'Mk II', 'Mk III'];

const pc = (v: number) => Math.round(Math.abs(v) * 100) + '%';
/** What a part does at a given Mk, in the words the player reads. */
const TEXT: Record<keyof Mods, (v: number) => string> = {
  top: v => `${pc(v)} ${v > 0 ? 'more' : 'less'} top speed`, accel: v => `${pc(v)} harder pull`, brake: v => `${pc(v)} stronger brakes`, gripRoad: v => `${pc(v)} ${v > 0 ? 'more' : 'less'} road grip`,
  dirt: v => `${pc(v)} ${v > 0 ? 'better' : 'worse'} off the road`, dirtPull: v => `${pc(v)} harder pull off the road`, turn: v => `Turns ${pc(v)} sharper`,
  noise: v => `Engine carries ${pc(v)} ${v > 0 ? 'further' : 'less far'}`, coastNoise: v => `Coasting carries ${pc(v)} less far`, nightNoise: v => `At night, noise carries ${pc(v)} less far`,
  armor: v => `${pc(v)} less damage taken`, scenery: v => `${pc(v)} less crash damage`, hp: v => `${pc(v)} more health`, ramSpeed: v => `Lose ${pc(v)} less speed hitting foes`, ramDmg: v => `${pc(v)} harder hits`,
  clog: v => `Crowds drag you down ${pc(v)} less`, blades: v => `Cuts foes within ${(.3 + v * .25).toFixed(1)} m of the wheels`, tank: v => `Holds ${pc(v)} more fuel`, burn: v => `Burns ${pc(v)} less fuel`, cargo: v => `Carries ${pc(v)} more`,
  seats: v => `${v} more ${v === 1 ? 'seat' : 'seats'}`, loadPen: v => `A load slows you ${pc(v)} less`, ice: v => `${pc(v)} more grip on frost`, repair: v => `Repairs fix ${pc(v)} more`, decoy: v => `The horn sounds ${v + 6} m ahead of you`, melee: v => `${v}% melee damage while riding`, light: v => `Headlights reach ${pc(v)} further`,
};
export function partLines(id: string, mk: number): string[] {
  const p = PART[id], out = (Object.keys(p.mods) as (keyof Mods)[]).map(k => TEXT[k](p.mods[k]! * mk));
  if (mk >= 3) out.push(p.twistText); return out;
}

// ---------- ground ----------
/** soft: how much it holds a road vehicle back. grip: tire hold. pay: Dirt track points per metre, 0 = pavement. loud: gravel crunch in metres for a bicycle. */
export interface Ground { grip: number; soft: number; pay: number; loud: number; dust?: string; mud?: number }
const G = (grip: number, soft: number, pay: number, loud = 0, dust?: string, mud = 0): Ground => ({ grip, soft, pay, loud, dust, mud });
export const PAVED = G(1, 0, 0);
export const GROUND: Record<string, Ground> = {
  grass: G(.74, .5, 1, 0, '#6d7048', .15), dirt: G(.78, .35, .8, 2, '#8a6b48', .3), leaflitter: G(.7, .55, 1.1, 5, '#8a6236', .15), gravel: G(.82, .22, .5, 6, '#8d8a80', .1), crop: G(.68, .72, 1.2, 6, '#a98f55', .2),
  mud: G(.52, .95, 1.7, 2, '#5a4632', 1), water: G(.5, 1.25, 1.2, 4, '#7f95a3', -1), frost: G(.4, .3, 1.5, 3, '#cfdde4'), char: G(.8, .4, .8, 3, '#3a3634', .2),
};
