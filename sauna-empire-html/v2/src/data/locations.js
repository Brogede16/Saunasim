// The three kinds of site the player can start on. Each run generates a fresh offer per kind:
// a different plot, different buildings already standing, different rent.
import { RNG } from '../core/rng.js';

export const LOCATIONS = {
  forest: {
    id: 'forest',
    kicker: 'Forest lake',
    names: ['Pine Lake', 'Mossy Lake', 'Birch Hollow', 'Stillwater Glade', 'Fern Lake'],
    blurb: 'A clearing between tall trees, with a still lake for cold dips.',
    clues: [
      'People will drive out here for a calm, well-made ritual.',
      'Quiet on weekdays. Weekends fill up.',
      'Low rent, but few people just walk past.',
    ],
    mix: { rest: 0.3, ritual: 0.28, social: 0.12, routine: 0.1, premium: 0.2 },
    footfall: 10,
    weekend: 1.55,
    priceTolerance: 1.05,
    rent: [980, 1240],
    deposit: [6500, 8500],
    water: 'lake',
    waterWord: 'lake',
    hours: 'Forest folk love mornings and long weekends.',
    tags: ['Calm', 'Grounded', 'Ritual', 'Fresh'],
    saunaPick: { barrel: 3, cabin: 2, tent: 2 },
    // starting cold dips are never the weak outdoor shower: a first plot should not be a trap
    coolPick: { jetty: 4, plunge: 1 },
    restPick: { firepit: 2, hammock: 2, deck: 1, bench: 1 },
    extraPick: { lantern: 2, flowers: 1, bench: 1, kiosk: 1 },
  },
  beach: {
    id: 'beach',
    kicker: 'Beach',
    names: ['Dune Cove', 'Amber Bay', 'Saltgrass Beach', 'Seagull Point', 'Marram Strand'],
    blurb: 'Soft dunes and a sandy cove. The sea does the cooling.',
    clues: [
      'Lively, social evenings and happy summer crowds.',
      'Strong weekends, steady weekdays.',
      'Guests expect a swim in the sea.',
    ],
    mix: { rest: 0.18, ritual: 0.14, social: 0.36, routine: 0.14, premium: 0.18 },
    footfall: 12,
    weekend: 1.45,
    priceTolerance: 1,
    rent: [1180, 1460],
    deposit: [7000, 9000],
    water: 'sea',
    waterWord: 'sea',
    hours: 'Beach guests come late and stay for the sunset.',
    tags: ['Social', 'Fresh', 'Playful'],
    saunaPick: { tent: 3, barrel: 3, cabin: 1 },
    coolPick: { jetty: 3, plunge: 1 },
    restPick: { hammock: 2, firepit: 2, deck: 1 },
    extraPick: { kiosk: 2, bunting: 2, shower: 2, bench: 1 },
  },
  harbour: {
    id: 'harbour',
    kicker: 'City harbour',
    names: ['Old Harbour', 'Ropewalk Quay', 'Ferry Dock Yard', 'Lantern Wharf', 'Copper Quay'],
    blurb: 'A grassy old shipyard on the harbour front, right by the city.',
    clues: [
      'Lots of after-work regulars who come every week.',
      'High rent, but guests spend well.',
      'Busy every day of the week.',
    ],
    mix: { rest: 0.14, ritual: 0.12, social: 0.3, routine: 0.3, premium: 0.14 },
    footfall: 14,
    weekend: 1.15,
    priceTolerance: 1.12,
    rent: [1650, 2050],
    deposit: [9500, 12000],
    water: 'harbour',
    waterWord: 'harbour',
    hours: 'City guests come after work and late in the evening.',
    tags: ['Social', 'Bold', 'Rhythmic'],
    saunaPick: { barrel: 2, cabin: 2, tent: 1 },
    coolPick: { plunge: 3, jetty: 1 },
    restPick: { deck: 2, firepit: 2, bench: 1 },
    extraPick: { kiosk: 2, lantern: 2, bunting: 1, changing: 1 },
  },
};

export const LOCATION_ORDER = ['forest', 'beach', 'harbour'];

// An offer is a description; the world generator turns its seed into the actual plot.
export function makeOffer(locationId, seed) {
  const loc = LOCATIONS[locationId];
  const rng = new RNG(seed);
  const name = rng.pick(loc.names);
  const rent = Math.round(rng.range(loc.rent[0], loc.rent[1]) / 10) * 10;
  const deposit = Math.round(rng.range(loc.deposit[0], loc.deposit[1]) / 100) * 100;
  // every plot can run from day one: a sauna, somewhere to cool off and somewhere to rest
  const sauna = rng.weighted(loc.saunaPick);
  // a simple tent needs a great dip beside it: tent + plunge tub was the weakest start by far
  const cool = rng.weighted(loc.coolPick);
  const extras = [sauna === 'tent' ? 'jetty' : cool, rng.weighted(loc.restPick)];
  if (rng.chance(0.6)) {
    const pick = rng.weighted(loc.extraPick);
    if (!extras.includes(pick)) extras.push(pick);
  }
  const market = {
    footfall: rng.range(0.9, 1.12),
    weekend: rng.range(0.95, 1.08),
    price: rng.range(0.95, 1.08),
    tilt: rng.pick(['rest', 'ritual', 'social', 'routine', 'premium']),
  };
  const tiltClue = {
    rest: 'Many here are looking for real rest.',
    ritual: 'Traditional sauna culture runs deep around here.',
    social: 'Friends love to come here in groups.',
    routine: 'Plenty of regulars who want a quick, easy visit.',
    premium: 'Some guests happily pay for something special.',
  }[market.tilt];
  const clues = [...loc.clues.slice(0, 2), tiltClue];
  if (market.footfall > 1.06) clues.push('More passers-by than usual for a spot like this.');
  return { locationId, seed, name, rent, deposit, sauna, extras, market, clues };
}

export function makeOffers(baseSeed) {
  const rng = new RNG(baseSeed);
  return LOCATION_ORDER.map(id => makeOffer(id, rng.int(1, 2 ** 30)));
}
