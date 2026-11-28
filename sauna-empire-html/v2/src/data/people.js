// Names, looks and the gus master candidates you can hire.
import { RNG } from '../core/rng.js';
import { MUSIC, MASTER_STYLES } from './gus.js';
import { LOOKS } from './looks.js';

const FIRST = ['Freja', 'Ida', 'Signe', 'Astrid', 'Maja', 'Nora', 'Karla', 'Liv', 'Asta', 'Ella', 'Sofie', 'Agnes', 'Alma', 'Clara', 'Johanne', 'Mette', 'Hanne', 'Lærke', 'Amira', 'Yasmin', 'Leila', 'Mei', 'Aiko', 'Priya', 'Sanna', 'Aino', 'Helmi', 'Inga', 'Rosa', 'Vera',
  'Mads', 'Emil', 'Oskar', 'Viggo', 'Aksel', 'Magnus', 'Frederik', 'Anton', 'Elias', 'Johan', 'Carl', 'Lars', 'Søren', 'Bent', 'Niels', 'Omar', 'Ali', 'Kenji', 'Mateo', 'Luca', 'Arvid', 'Eero', 'Tapio', 'Bjørn', 'Rasmus', 'Kasper', 'Theo', 'Noah', 'Ivan', 'Jonas'];
const LAST_INITIAL = 'ABCDEFGHJKLMNOPRSTVW';

const QUIRKS = [
  'Hums old sea shanties between rounds.',
  'Swears by fresh birch leaves.',
  'A former theatre actor. It shows.',
  'Can fold a towel into a swan.',
  'Never misses a beat.',
  'Speaks softly and pours precisely.',
  'Wears the same lucky felt hat every day.',
  'Brings homemade honey for the guests.',
  'Counts every breath out loud.',
  'Tells a little story in every round.',
  'Was a champion swimmer once.',
  'Grows their own herbs at home.',
  'Laughs louder than the stove hisses.',
  'Trained in Germany at a gus school.',
  'Loves a dramatic pause.',
  'Plays the drum with their free hand.',
];

export const STYLE_LINES = {
  Traditional: 'Classic towel work and clean, honest heat.',
  Meditative: 'Calm, slow and quietly magical.',
  Energetic: 'Gets the whole room clapping along.',
  Theatrical: 'Every gus is a show with a story.',
};

export function personName(rng) {
  return `${rng.pick(FIRST)} ${rng.pick(LAST_INITIAL.split(''))}.`;
}

export function randomLook(rng, extra = {}) {
  return {
    skin: rng.pick(LOOKS.skin),
    hair: rng.pick(LOOKS.hair),
    top: rng.pick(LOOKS.top),
    bottom: rng.pick(LOOKS.bottom),
    hairStyle: rng.pick(['short', 'short', 'bun', 'long', 'long', 'none']),
    sleeves: rng.chance(0.6),
    hat: rng.chance(0.12),
    hatColor: rng.pick(LOOKS.hat),
    height: rng.range(.94,1.08),
    build: rng.range(.88,1.2),
    beard: rng.chance(.25),
    glasses: rng.chance(.18),
    ...extra,
  };
}

export const TOWEL_COLORS = ['#d9694f', '#e3b24c', '#5fb3a8', '#5b77a8', '#f2ede4', '#a85d6b', '#7a9a5a', '#2f3a40'];

// A gus master candidate. tier 0 = beginner .. 3 = star.
export function makeMaster(seed, tier = 1) {
  const rng = new RNG(seed);
  const style = rng.pick(Object.keys(MASTER_STYLES));
  const base = [2, 3, 5, 7][tier];
  const spread = () => Math.max(0, Math.min(10, base + rng.int(-1, 2)));
  const crafts = { heat: spread(), aroma: spread(), perf: spread() };
  if (style === 'Traditional') crafts.heat = Math.min(10, crafts.heat + 1);
  if (style === 'Meditative') crafts.aroma = Math.min(10, crafts.aroma + 1);
  if (style === 'Energetic' || style === 'Theatrical') crafts.perf = Math.min(10, crafts.perf + 1);
  const musicPool = {
    Traditional: ['Acoustic & Folk', 'Silence & Natural Sound', 'Ritual Percussion', 'Classical & Instrumental'],
    Meditative: ['Ambient', 'Silence & Natural Sound', 'Classical & Instrumental', 'Soul & Jazz'],
    Energetic: ['Pop & Disco', 'Electronic & Techno', 'Soul & Jazz', 'Rock & Metal'],
    Theatrical: ['Film Scores', 'Rock & Metal', 'Ritual Percussion', 'Classical & Instrumental'],
  }[style];
  const music = rng.shuffle(musicPool).slice(0, rng.chance(0.4) ? 2 : 1);
  const total = crafts.heat + crafts.aroma + crafts.perf;
  const wage = Math.round((420 + total * 48 + (tier >= 3 ? 260 : 0)) / 10) * 10;
  const look = randomLook(rng, {
    top: rng.pick(['#2f3a40', '#3b3532', '#4a4f55', '#1f2a2a', '#5a3e3a']),
    bottom: rng.pick(['#2f3a40', '#3b3532', '#f2efe8']),
    skirt: rng.chance(0.6) ? '#f2efe8' : null,
    sleeves: false,
    hat: rng.chance(0.55),
    hatColor: rng.pick(['#d8cbb0', '#7a5a3e', '#c9654a', '#5b77a8', '#e8e2d4']),
    towel: rng.pick(TOWEL_COLORS),
    staff: true,
  });
  return {
    id: 'm' + seed.toString(36),
    role: 'master',
    name: personName(rng),
    age: rng.int(23, 61),
    style,
    ...crafts,
    music,
    quirk: rng.pick(QUIRKS),
    wage,
    look,
    equipment: {},
    xp: { heat: 0, aroma: 0, perf: 0 },
    tier,
  };
}

export function makeHelper(seed, role) {
  const rng = new RNG(seed);
  const skill = rng.int(1, 3);
  const look = randomLook(rng, role === 'host'
    ? { top: '#e3b24c', bottom: '#3e4a5c', staff: true, sleeves: true }
    : { top: '#5f7d52', bottom: '#5f7d52', staff: true, sleeves: true, hat: true, hatColor: '#4a5a3e' });
  return {
    id: (role === 'host' ? 'h' : 'c') + seed.toString(36),
    role,
    name: personName(rng),
    age: rng.int(19, 64),
    skill,
    wage: role === 'host' ? 380 + skill * 50 : 340 + skill * 45,
    quirk: rng.pick(role === 'host' ? ['Remembers every regular by name.', 'Makes the best coffee in town.', 'Always has a joke ready.', 'Speaks four languages.'] : ['Rakes the paths into perfect lines.', 'Can fix anything with string.', 'Loves a spotless floor.', 'Whistles while working.']),
    look,
  };
}

export function makeCandidates(seed, standing = 0) {
  const rng = new RNG(seed);
  const tiers = [rng.pick([0, 1]), rng.pick([1, 1, 2]), standing >= 2 ? rng.pick([2, 3]) : rng.pick([1, 2])];
  const masters = tiers.map(t => makeMaster(rng.int(1, 2 ** 30), t));
  return [...masters, makeHelper(rng.int(1, 2 ** 30), 'host'), makeHelper(rng.int(1, 2 ** 30), 'caretaker')];
}

export function guestLook(rng) {
  return randomLook(rng, { robe: rng.chance(0.85) ? '#f2efe8' : rng.pick(['#e8dccb', '#d6e4e4', '#ecd9d2']),towel:rng.chance(.35)?rng.pick(['#d1c7af','#789b94','#ad745b']):null });
}

export function guestName(rng) { return personName(rng); }

export { MUSIC };
