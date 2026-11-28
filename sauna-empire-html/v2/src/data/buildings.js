// The building catalogue. Every building can be placed on every site; water buildings
// only need water and a shore. Sizes are in metres (local x = width, local z = depth, +z = front).

export const STANDINGS = [
  { level: 0, name: 'Unknown', min: 0, blurb: 'Hardly anyone has heard of you yet.' },
  { level: 1, name: 'Getting known', min: 20, blurb: 'Locals have started talking about you.' },
  { level: 2, name: 'Well regarded', min: 45, blurb: 'People recommend you to their friends.' },
  { level: 3, name: 'Local favourite', min: 66, blurb: 'The place everyone around here loves.' },
  { level: 4, name: 'Destination', min: 86, blurb: 'Guests travel a long way to visit you.' },
];

export const CATEGORIES = [
  { id: 'heat', name: 'Saunas', icon: 'flame', hint: 'Where the heat and the gus happen.' },
  { id: 'cool', name: 'Cooling', icon: 'drop', hint: 'Guests need to cool off after the heat.' },
  { id: 'rest', name: 'Relax', icon: 'leaf', hint: 'Somewhere to land between rounds.' },
  { id: 'service', name: 'Services', icon: 'cup', hint: 'Lockers, snacks and drinks.' },
  { id: 'decor', name: 'Nature', icon: 'flower', hint: 'Plants and lights make the place feel special.' },
];

// fit: how much each guest motivation enjoys this place (1 = normal).
const FIT = (rest, ritual, social, routine, premium) => ({ rest, ritual, social, routine, premium });

const circle = (n, r, pose, extra = {}) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, pose, face: 'center', ...extra };
  });

export const BUILDINGS = {
  // ——— Services ———
  reception: {
    name: 'Reception', cat: 'service', kind: 'reception', cost: 0, upkeep: 40, build: 0,
    fp: [5.4, 3.8], door: [0, 2.4], place: 'land', unique: true, fixed: true,
    lockers: 20, quality: 1, atmosphere: 1, fit: FIT(1, 1, 1, 1, 1), tags: ['Grounded'],
    desc: 'Guests pay, change and get their towel here. Lockers decide how many guests fit at once.',
    levels: [
      { label: 'Reception', lockers: 20 },
      { label: 'Locker wing', cost: 6000, lockers: 30, note: 'A real side extension with 10 more lockers' },
      { label: 'Towel & robe wing', cost: 16000, lockers: 40, quality: 0.15, note: 'A second compact wing, 10 lockers and robe service' },
      { label: 'Full arrival house', cost: 26000, lockers: 50, quality: 0.1, note: 'Rear service room, 10 lockers and a complete arrival facade' },
    ],
  },
  changing: {
    name: 'Changing House', cat: 'service', kind: 'changing', cost: 5200, upkeep: 60, build: 60,
    fp: [5.6, 3.6], door: [0, 2.3], place: 'land', lockers: 20, quality: 1, atmosphere: 1,
    fit: FIT(1, 1, 1, 1.1, 1), tags: ['Grounded'], unlock: 0,
    desc: 'More lockers and showers, so more guests can visit at the same time.',
    levels: [
      { label: 'Changing House', lockers: 20 },
      { label: 'Changing wing', cost: 4500, lockers: 30, note: 'A compact extension, benches and 10 lockers' },
      { label: 'Spa changing rooms', cost: 11000, lockers: 40, quality: 0.1, note: 'Second changing wing, robe service and 10 lockers' },
      { label: 'Complete bathhouse', cost: 20000, lockers: 50, quality: 0.1, note: 'Rear drying room, ventilation and 10 lockers' },
    ],
  },
  kiosk: {
    name: 'Snack Kiosk', cat: 'service', kind: 'shop', cost: 3200, upkeep: 35, build: 30,
    fp: [2.8, 2.2], door: [0, 1.7], place: 'land', spend: 32, margin: 0.6, quality: 1, atmosphere: 1,
    fit: FIT(1, 0.9, 1.15, 1.15, 0.9), tags: ['Social', 'Playful'], unlock: 0,
    slots: [{ x: -0.6, z: 1.45, pose: 'stand', face: 'back' }, { x: 0.6, z: 1.45, pose: 'stand', face: 'back' }],
    desc: 'Cold drinks and snacks. Most guests buy something on their way out.',
    levels: [
      { label: 'Snack Kiosk', spend: 32 },
      { label: 'Coffee machine', cost: 2800, spend: 44, quality: 0.1, note: 'Guests spend more' },
      { label: 'Homemade ice cream', cost: 6500, spend: 58, quality: 0.2, note: 'Guests spend even more' },
    ],
  },
  cafe: {
    name: 'Juice Bar', cat: 'service', kind: 'shop', cost: 15000, upkeep: 140, build: 90,
    fp: [6, 4.8], door: [0, 2.7], place: 'land', spend: 70, margin: 0.55, quality: 1.15, atmosphere: 3,
    fit: FIT(1.1, 0.9, 1.4, 1, 1.25), tags: ['Social', 'Warm'], unlock: 1,
    slots: [
      { x: -1.9, z: 1.3, pose: 'sit', face: 'right' }, { x: -0.9, z: 1.3, pose: 'sit', face: 'left' },
      { x: 0.9, z: 1.3, pose: 'sit', face: 'right' }, { x: 1.9, z: 1.3, pose: 'sit', face: 'left' },
      { x: -1.4, z: 2.3, pose: 'sit', face: 'front' }, { x: 1.4, z: 2.3, pose: 'sit', face: 'front' },
    ],
    desc: 'Fresh juice, coffee and buns. Guests linger, chat and spend.',
    levels: [
      { label: 'Juice Bar', spend: 70 },
      { label: 'Brunch menu', cost: 9000, spend: 90, quality: 0.1, note: 'Guests spend more' },
      { label: 'Evening bar', cost: 18000, spend: 115, quality: 0.2, note: 'Guests spend much more' },
    ],
  },

  // ——— Saunas ———
  tent: {
    name: 'Tent Sauna', cat: 'heat', kind: 'sauna', cost: 3200, upkeep: 50, build: 40,
    fp: [3.4, 3.4], door: [0, 1.9], place: 'land', seats: 6, quality: 0.92, atmosphere: 1,
    fit: FIT(0.85, 0.8, 1.15, 1, 0.65), tags: ['Playful', 'Grounded'], unlock: 0, character: 'intimate',
    desc: 'A canvas tent with a wood stove. Cheap, cosy and a bit wild.',
    levels: [
      { label: 'Tent Sauna', seats: 6 },
      { label: 'Wooden floor', cost: 1800, seats: 8, quality: 0.08, note: '+2 seats' },
      { label: 'Double-layer canvas', cost: 3600, seats: 10, quality: 0.15, note: '+2 seats, steadier heat' },
    ],
  },
  barrel: {
    name: 'Barrel Sauna', cat: 'heat', kind: 'sauna', cost: 6500, upkeep: 80, build: 60,
    fp: [2.6, 4.6], door: [0, 2.6], place: 'land', seats: 8, quality: 1, atmosphere: 2,
    fit: FIT(1, 1, 0.95, 1.1, 0.8), tags: ['Grounded', 'Warm'], unlock: 0, character: 'intimate',
    desc: 'A classic wood-fired barrel. Honest heat for eight guests.',
    levels: [
      { label: 'Barrel Sauna', seats: 8 },
      { label: 'Longer barrel', cost: 3500, seats: 10, quality: 0.08, note: '+2 seats' },
      { label: 'Thermowood finish', cost: 7000, seats: 12, quality: 0.15, note: '+2 seats, softer heat' },
    ],
  },
  pod: {
    name: 'Pod Sauna', cat: 'heat', kind: 'sauna', cost: 8800, upkeep: 95, build: 70,
    fp: [3.2, 3.2], door: [0, 1.9], place: 'land', seats: 7, quality: 1.05, atmosphere: 3,
    fit: FIT(0.95, 0.8, 1.2, 1, 1.1), tags: ['Playful', 'Fresh'], unlock: 1, character: 'playful',
    desc: 'A compact cedar pod with a curved roof and a framed window. A warm retreat for a small group.',
    levels: [
      { label: 'Pod Sauna', seats: 7 },
      { label: 'Wider benches', cost: 4500, seats: 9, quality: 0.08, note: '+2 seats' },
      { label: 'Glow ring', cost: 9000, seats: 10, quality: 0.15, note: '+1 seat, a ring of light' },
    ],
  },
  container: {
    name: 'Container Sauna', cat: 'heat', kind: 'sauna', cost: 12500, upkeep: 115, build: 100,
    fp: [6.0, 3.9], door: [1.2, 2.25], place: 'land', seats: 8, quality: 1.05, atmosphere: 3,
    fit: FIT(.95,1.2,1.25,1.1,.85), tags: ['Bold','Grounded','Social'], unlock: 1, character: 'ritual',
    desc: 'Raw corrugated steel, cargo doors and a warm timber room. A compact industrial sauna.',
    levels: [
      {label:'Steel sauna', seats:8},
      {label:'Service pod',cost:6500,seats:10,quality:.1,note:'A compact rear preparation pod and longer benches'},
      {label:'Glazed industrial retreat',cost:13000,seats:12,quality:.15,note:'A wider steel room, long glazing and integrated evening light'},
    ],
  },
  cabin: {
    name: 'Cabin Sauna', cat: 'heat', kind: 'sauna', cost: 14000, upkeep: 130, build: 110,
    fp: [4.6, 4.4], door: [0, 2.5], place: 'land', seats: 12, quality: 1.1, atmosphere: 3,
    fit: FIT(1, 1.15, 1, 1, 0.95), tags: ['Ritual', 'Warm'], unlock: 0, character: 'ritual',
    desc: 'A timber cabin with a porch. A proper room for proper gus sessions.',
    levels: [
      { label: 'Cabin Sauna', seats: 12 },
      { label: 'Upper bench tier', cost: 7000, seats: 15, quality: 0.08, note: '+3 seats' },
      { label: 'Aspen interior', cost: 14000, seats: 18, quality: 0.15, note: '+3 seats, a calmer room' },
    ],
  },
  floating: {
    name: 'Floating Sauna', cat: 'heat', kind: 'sauna', cost: 24000, upkeep: 190, build: 120,
    fp: [5, 5], door: [0, 2.9], place: 'water', seats: 10, quality: 1.15, atmosphere: 5,
    fit: FIT(1.2, 1.3, 1.1, 0.8, 1.3), tags: ['Fresh', 'Ritual'], unlock: 1, character: 'water',
    dip: { slots: 5, quality: 1.25 },
    desc: 'A sauna on a raft. Step out of the heat and straight into the water.',
    levels: [
      { label: 'Floating Sauna', seats: 10 },
      { label: 'Wider raft', cost: 12000, seats: 12, quality: 0.08, note: '+2 seats' },
      { label: 'Panorama window', cost: 22000, seats: 14, quality: 0.15, note: '+2 seats and a view' },
    ],
  },
  smoke: {
    name: 'Smoke Sauna', cat: 'heat', kind: 'sauna', cost: 22000, upkeep: 210, build: 150,
    fp: [4.4, 4.4], door: [0, 2.5], place: 'land', seats: 10, quality: 1.3, atmosphere: 4,
    fit: FIT(1, 1.5, 0.85, 0.8, 1.2), tags: ['Ritual', 'Ceremonial', 'Grounded'], unlock: 2, character: 'ritual',
    desc: 'Dark logs and a turf roof. The oldest and softest heat there is.',
    levels: [
      { label: 'Smoke Sauna', seats: 10 },
      { label: 'Bigger stone stove', cost: 11000, seats: 12, quality: 0.08, note: '+2 seats' },
      { label: 'Ancestral ritual room', cost: 22000, seats: 14, quality: 0.15, note: '+2 seats, legendary heat' },
    ],
  },
  panorama: {
    name: 'Panorama Sauna', cat: 'heat', kind: 'sauna', cost: 32000, upkeep: 250, build: 150,
    fp: [6.2, 4.4], door: [2.2, 2.5], place: 'land', seats: 16, quality: 1.25, atmosphere: 5,
    fit: FIT(1.3, 1, 1, 0.9, 1.4), tags: ['Calm', 'Fresh'], unlock: 2, character: 'premium',
    desc: 'A modern sauna with a huge window. Guests sweat with a view.',
    levels: [
      { label: 'Panorama Sauna', seats: 16 },
      { label: 'Second bench row', cost: 16000, seats: 20, quality: 0.08, note: '+4 seats' },
      { label: 'Sky lights', cost: 30000, seats: 24, quality: 0.15, note: '+4 seats, starlit evenings' },
    ],
  },
  arena: {
    name: 'Gus Arena', cat: 'heat', kind: 'sauna', cost: 65000, upkeep: 480, build: 240,
    fp: [8.6, 8.6], door: [0, 4.6], place: 'land', seats: 34, quality: 1.3, atmosphere: 6,
    fit: FIT(0.85, 1.1, 1.45, 0.9, 1.25), tags: ['Bold', 'Social', 'Ceremonial'], unlock: 3, character: 'show',
    show: true,
    desc: 'A big round hall made for show gus. Big audiences, big moments.',
    levels: [
      { label: 'Gus Arena', seats: 34 },
      { label: 'Stage lights', cost: 30000, seats: 40, quality: 0.08, note: '+6 seats' },
      { label: 'Grand amphitheatre', cost: 60000, seats: 48, quality: 0.15, note: '+8 seats' },
    ],
  },

  // ——— Cool down ———
  shower: {
    name: 'Rain Shower', cat: 'cool', kind: 'cool', cost: 1500, upkeep: 15, build: 20,
    fp: [1.9, 1.7], door: [0, 1.3], place: 'land', quality: 0.88, atmosphere: 1, duration: 3,
    fit: FIT(0.95, 0.9, 1, 1.1, 0.85), tags: ['Fresh'], unlock: 0, finish: 'Outdoor Shower',
    slots: [{ x: -0.42, z: 0.05, pose: 'stand', face: 'front' }, { x: 0.42, z: 0.05, pose: 'stand', face: 'front' }],
    desc: 'A quick cold rinse. Simple, cheap and always welcome.',
    levels: [
      { label: 'Rain Shower', },
      { label: 'Bucket shower', cost: 1200, quality: 0.15, note: 'Pull the rope, scream a little' },
      { label: 'Ice-water bucket', cost: 2600, quality: 0.25, note: 'Even colder' },
    ],
  },
  plunge: {
    name: 'Cold Plunge Tub', cat: 'cool', kind: 'cool', cost: 4200, upkeep: 40, build: 40,
    fp: [2.3, 2.3], door: [0, 1.6], place: 'land', quality: 1, atmosphere: 2, duration: 4,
    fit: FIT(1, 1.1, 1, 1, 0.95), tags: ['Fresh', 'Bold'], unlock: 0, finish: 'Cold Plunge',
    slots: [{ x: -0.42, z: -0.22, pose: 'tub', face: 'center' }, { x: 0.42, z: -0.22, pose: 'tub', face: 'center' }, { x: 0, z: 0.36, pose: 'tub', face: 'center' }],
    desc: 'A wooden tub of ice-cold water. The best feeling after the heat.',
    levels: [
      { label: 'Cold Plunge Tub' },
      { label: 'Steps and handrail', cost: 2500, quality: 0.15, note: 'Easier to get in' },
      { label: 'Chiller', cost: 5500, quality: 0.25, note: 'Perfectly cold all day' },
    ],
  },
  jetty: {
    name: 'Bathing Jetty', cat: 'cool', kind: 'cool', cost: 7200, upkeep: 45, build: 60,
    fp: [1.9, 9.4], door: [0, 4.9], place: 'shore', quality: 1.25, atmosphere: 3, duration: 5,
    fit: FIT(1.3, 1.4, 1.1, 0.9, 1.2), tags: ['Fresh', 'Ritual', 'Calm'], unlock: 0, finish: 'Natural Water Dip',
    slots: [
      { x: -1.7, z: -5.7, pose: 'swim' }, { x: 1.7, z: -5.6, pose: 'swim' }, { x: 0, z: -6.7, pose: 'swim' },
      { x: -1.3, z: -7.6, pose: 'swim' }, { x: 1.4, z: -7.5, pose: 'swim' },
    ],
    jumpFrom: { x: 0, z: -4.2 },
    desc: 'A wooden jetty into open water. Nothing beats a real cold dip.',
    levels: [
      { label: 'Bathing Jetty' },
      { label: 'Swim ladder', cost: 3500, quality: 0.12, note: 'Easier way back up' },
      { label: 'Diving platform', cost: 7500, quality: 0.22, note: 'For the brave ones' },
    ],
  },
  icepool: {
    name: 'Ice Pool', cat: 'cool', kind: 'cool', cost: 16000, upkeep: 130, build: 90,
    fp: [4.4, 3.4], door: [0, 2.1], place: 'land', quality: 1.15, atmosphere: 3, duration: 4,
    fit: FIT(1, 1.1, 1.2, 0.95, 1.3), tags: ['Bold', 'Fresh'], unlock: 2, finish: 'Cold Plunge',
    slots: [
      { x: -1.3, z: -0.55, pose: 'tub' }, { x: 0, z: -0.6, pose: 'tub' }, { x: 1.3, z: -0.55, pose: 'tub' },
      { x: -1.3, z: 0.5, pose: 'tub' }, { x: 0, z: 0.55, pose: 'tub' }, { x: 1.3, z: 0.5, pose: 'tub' },
    ],
    desc: 'A stone pool with ice floating in it. Room for six brave guests.',
    levels: [
      { label: 'Ice Pool' },
      { label: 'Underwater lights', cost: 8000, quality: 0.12, note: 'Glows at night' },
      { label: 'Ice cave arch', cost: 15000, quality: 0.22, note: 'A dramatic entrance' },
    ],
  },

  // ——— Relax ———
  bench: {
    name: 'Bench', cat: 'rest', kind: 'rest', cost: 350, upkeep: 0, build: 0,
    fp: [1.9, 0.8], door: [0, 1], place: 'land', quality: 0.8, atmosphere: 0.5, duration: 9,
    fit: FIT(0.8, 0.8, 0.85, 1, 0.6), tags: ['Calm'], unlock: 0, finish: 'Rest Deck',
    slots: [{ x: -0.45, z: 0.08, pose: 'sit', face: 'front' }, { x: 0.45, z: 0.08, pose: 'sit', face: 'front' }],
    desc: 'A simple wooden bench. Somewhere to sit and breathe.',
  },
  hammock: {
    name: 'Hammocks', cat: 'rest', kind: 'rest', cost: 1300, upkeep: 5, build: 10,
    fp: [3.8, 2.8], door: [0, 1.7], place: 'land', quality: 1, atmosphere: 2, duration: 14,
    fit: FIT(1.3, 0.95, 0.85, 0.95, 0.95), tags: ['Calm', 'Playful'], unlock: 0, finish: 'Rest Deck',
    slots: [{ x: 0, z: -0.62, pose: 'lie', face: 'right' }, { x: 0, z: 0.62, pose: 'lie', face: 'right' }],
    desc: 'Two hammocks between posts. Guests drift off for a while.',
    levels: [
      { label: 'Hammocks' },
      { label: 'Wool blankets', cost: 900, quality: 0.15, note: 'Extra cosy' },
      { label: 'Lounge frames & tea table', cost: 2200, quality: 0.25, note: 'Reinforced frames, soft pillows and a side table' },
    ],
  },
  deck: {
    name: 'Rest Deck', cat: 'rest', kind: 'rest', cost: 3600, upkeep: 20, build: 30,
    fp: [5.2, 3.6], door: [0, 2.1], place: 'land', quality: 0.95, atmosphere: 2, duration: 12,
    fit: FIT(1.15, 1, 0.95, 1, 1), tags: ['Calm'], unlock: 0, finish: 'Rest Deck',
    slots: [
      { x: -1.8, z: -0.25, pose: 'lie', face: 'front' }, { x: -0.6, z: -0.25, pose: 'lie', face: 'front' },
      { x: 0.6, z: -0.25, pose: 'lie', face: 'front' }, { x: 1.8, z: -0.25, pose: 'lie', face: 'front' },
    ],
    desc: 'A timber deck with loungers. The calm landing after a cold dip.',
    levels: [
      { label: 'Rest Deck' },
      { label: 'Cushions & blankets', cost: 2000, quality: 0.12, note: 'Softer landing' },
      { label: 'Private view deck', cost: 5000, quality: 0.22, note: 'Low timber screening and planted edges, with an open view' },
    ],
  },
  firepit: {
    name: 'Fire Pit', cat: 'rest', kind: 'rest', cost: 2800, upkeep: 30, build: 20,
    fp: [4.8, 4.8], door: [0, 2.7], place: 'land', quality: 0.95, atmosphere: 3, duration: 14,
    fit: FIT(0.9, 1.1, 1.4, 0.95, 1), tags: ['Social', 'Warm'], unlock: 0, finish: 'Rest Deck', evening: true,
    slots: circle(6, 1.75, 'sit'),
    desc: 'A crackling fire with log seats. Guests gather, chat and warm up.',
    levels: [
      { label: 'Fire Pit' },
      { label: 'Circle of benches', cost: 1500, quality: 0.12, note: 'Proper timber benches and a larger fire' },
      { label: 'Stone fire ring', cost: 4000, quality: 0.22, note: 'A bigger, warmer fire' },
    ],
  },
  hottub: {
    name: 'Hot Tub', cat: 'rest', kind: 'rest', cost: 12000, upkeep: 110, build: 60,
    fp: [2.9, 2.9], door: [0, 1.8], place: 'land', quality: 1.25, atmosphere: 3, duration: 12,
    fit: FIT(1.1, 0.9, 1.3, 0.95, 1.4), tags: ['Warm', 'Social'], unlock: 1, finish: 'Rest Deck',
    slots: circle(5, 0.82, 'tub'),
    desc: 'A wood-fired hot tub under the open sky. Warm, social and a little fancy.',
    levels: [
      { label: 'Hot Tub' },
      { label: 'Herbal water', cost: 5000, quality: 0.12, note: 'Smells of birch and mint' },
      { label: 'Starlight bathing', cost: 11000, quality: 0.22, note: 'Working warm lights frame the open-air tub' },
    ],
  },
  lounge: {
    name: 'Glass Lounge', cat: 'rest', kind: 'rest', cost: 24000, upkeep: 170, build: 120,
    fp: [6.2, 4.6], door: [0, 2.6], place: 'land', quality: 1.35, atmosphere: 5, duration: 16,
    fit: FIT(1.4, 1.05, 1, 0.95, 1.5), tags: ['Calm', 'Fresh'], unlock: 2, finish: 'Rest Deck',
    slots: [
      { x: -2, z: -0.9, pose: 'lie', face: 'front' }, { x: -0.7, z: -0.9, pose: 'lie', face: 'front' },
      { x: 0.7, z: -0.9, pose: 'lie', face: 'front' }, { x: 2, z: -0.9, pose: 'lie', face: 'front' },
      { x: -1.6, z: 0.9, pose: 'sit', face: 'front' }, { x: -0.5, z: 0.9, pose: 'sit', face: 'front' },
      { x: 0.6, z: 0.9, pose: 'sit', face: 'front' }, { x: 1.7, z: 0.9, pose: 'sit', face: 'front' },
    ],
    desc: 'A greenhouse full of plants and loungers. Pure, quiet luxury.',
    levels: [
      { label: 'Glass Lounge' },
      { label: 'Tea service', cost: 9000, quality: 0.12, note: 'Free herbal tea' },
      { label: 'Orangery', cost: 18000, quality: 0.22, note: 'Lemon trees and silence' },
    ],
  },

  // ——— Nature & decor ———
  lantern: { name: 'Lantern', cat: 'decor', kind: 'decor', cost: 150, build: 0, fp: [0.6, 0.6], place: 'land', atmosphere: 1.2, night: true, desc: 'A warm light for the evening paths.' },
  flowers: { name: 'Flower Bed', cat: 'decor', kind: 'decor', cost: 220, build: 0, fp: [1.9, 1.1], place: 'land', atmosphere: 1.5, desc: 'Wild flowers in a timber bed.' },
  birch: { name: 'Birch Tree', cat: 'decor', kind: 'decor', cost: 280, build: 0, fp: [1, 1], place: 'land', atmosphere: 2, desc: 'A young birch. Leaves for the vihta, shade for the guests.' },
  pine: { name: 'Pine Tree', cat: 'decor', kind: 'decor', cost: 280, build: 0, fp: [1.2, 1.2], place: 'land', atmosphere: 2, desc: 'An evergreen pine. Smells like a sauna should.' },
  rocks: { name: 'Mossy Boulders', cat: 'decor', kind: 'decor', cost: 180, build: 0, fp: [1.8, 1.6], place: 'land', atmosphere: 1, desc: 'A few big stones, soft with moss.' },
  bunting: { name: 'Fabric Pennant Garland', cat: 'decor', kind: 'decor', cost: 320, build: 0, fp: [4.4, 0.6], place: 'land', atmosphere: 1.5, social: true, desc: 'Flat linen pennants on a hanging cord. Optional decoration for social evenings.' },
  planter: {name:'Timber Planter',cat:'decor',kind:'decor',cost:340,build:0,fp:[1.85,.7],place:'land',atmosphere:1.5,desc:'A compact timber box with grasses and Nordic greenery.'},
  planterSteel: {name:'Weathered Steel Planter',cat:'decor',kind:'decor',cost:460,build:0,fp:[1.85,.7],place:'land',atmosphere:1.5,desc:'A raw steel planter with grasses. Suits a container yard or harbour.'},
  planterGalvanized: {name:'Galvanized Planter',cat:'decor',kind:'decor',cost:380,build:0,fp:[1.85,.7],place:'land',atmosphere:1.5,desc:'Quiet zinc-grey steel and Nordic grasses.'},
  planterBench: {name:'Planter Bench',cat:'rest',kind:'rest',cost:950,upkeep:2,build:10,fp:[2.6,1.4],door:[0,1.1],place:'land',quality:.95,atmosphere:1.8,duration:7,fit:FIT(1.15,1,1.1,1,1),tags:['Calm','Grounded'],finish:'Rest Deck',slots:[{x:-.55,z:.4,y:.52,pose:'sit',face:'front'},{x:.55,z:.4,y:.52,pose:'sit',face:'front'}],desc:'Two real seats with a planted timber back. A small place to pause between rounds.'},
  woodstore: {name:'Stacked Wood Store',cat:'decor',kind:'decor',cost:420,build:0,fp:[1.7,.8],place:'land',atmosphere:1,desc:'Neatly stacked split logs in a steel frame.'},
  windscreen: {name:'Timber Privacy Screen',cat:'decor',kind:'decor',cost:550,build:0,fp:[2.3,.4],place:'land',atmosphere:1.2,desc:'A slatted screen to frame a quiet corner and break up long sight lines.'},
  waterstation: {name:'Water Station',cat:'service',kind:'shop',cost:1200,upkeep:10,build:15,fp:[1.2,1],door:[0,1],place:'land',spend:0,margin:0,quality:1.05,atmosphere:1,fit:FIT(1.1,1,1,1.2,1),tags:['Fresh'],slots:[{x:0,z:.65,pose:'stand',face:'back'}],desc:'Free water between rounds. Guests can actually stop here for a drink.'},
  roberack: {name:'Robe & Towel Rail',cat:'decor',kind:'decor',cost:280,build:0,fp:[1.6,.6],place:'land',atmosphere:1,desc:'A simple timber rail with folded towels and hanging robes.'},
  sign: { name: 'Roadside Sign', cat: 'decor', kind: 'decor', cost: 900, build: 0, fp: [1.9, 0.6], place: 'land', atmosphere: 1, unique: true, awareness: true, desc: 'Your name in big letters. More people walk in.' },
};

for (const [id, b] of Object.entries(BUILDINGS)) {
  b.id = id;
  if (!b.levels) b.levels = [{ label: b.name }];
  b.unlock = b.unlock ?? 0;
}

export const BUILD_LIST = Object.values(BUILDINGS).filter(b => !b.fixed);

// fp is the compact, maximum reservation at every tier. Only occupied ground is rendered.
// These growth strips never expand beyond the original catalogue plot or reveal future models.
export function occupiedFootprint(def,level=1){
  if(def.id==='reception'||def.id==='changing'){
    const ratio=[.78,.9,1,1][Math.min(level-1,3)];
    return [def.fp[0]*ratio,def.fp[1]*(level>=4?1:.92)];
  }
  return def.fp;
}

export function buildingName(b){return BUILDINGS[b.type].name+(b.parentId?' Annex':'');}

export function levelInfo(def, level) {
  // Cumulative stats for a building at a given level (1-based).
  const info = { seats: def.seats || 0, lockers: def.lockers || 0, quality: def.quality || 1, spend: def.spend || 0 };
  for (let i = 1; i < Math.min(level, def.levels.length); i++) {
    const L = def.levels[i];
    if (L.seats) info.seats = L.seats;
    if (L.lockers) info.lockers = L.lockers;
    if (L.spend) info.spend = L.spend;
    if (L.quality) info.quality += L.quality;
  }
  return info;
}

export const FINISH_FACILITY = {
  'No Added Finish': null,
  'Outdoor Shower': ['shower'],
  'Cold Plunge': ['plunge', 'icepool'],
  'Natural Water Dip': ['jetty', 'floating'],
  'Rest Deck': ['deck', 'hammock', 'lounge', 'bench', 'firepit', 'hottub','planterBench'],
  'Refreshment Finish': ['kiosk', 'cafe','waterstation'],
};
