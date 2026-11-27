// Gus (Aufguss) content and composition rules. Based on aufguss-system, aufguss-combination-model,
// aufguss-material-library and aufguss-ultimate-patterns in the design docs.
import { clamp } from '../core/util.js';
import { hashString } from '../core/rng.js';

export const TAGS = ['Calm', 'Fresh', 'Grounded', 'Warm', 'Ritual', 'Social', 'Rhythmic', 'Bold', 'Playful', 'Ceremonial'];

export const INTENTS = {
  'Classic Ritual': { short: 'Classic', line: 'A respectful, traditional gus. Clear heat, natural scents, good towel work.', want: ['Ritual', 'Grounded', 'Warm', 'Ceremonial'], avoid: ['Playful', 'Rhythmic'], motive: 'ritual', style: 'Traditional', icon: 'towel' },
  'Quiet Recovery': { short: 'Quiet', line: 'A calm, gentle gus for resting body and mind.', want: ['Calm', 'Fresh', 'Grounded'], avoid: ['Bold', 'Rhythmic', 'Social', 'Playful'], motive: 'rest', style: 'Meditative', icon: 'moon' },
  'Social Energy': { short: 'Social', line: 'A lively, upbeat gus that guests share together.', want: ['Social', 'Rhythmic', 'Playful', 'Fresh'], avoid: ['Ceremonial', 'Calm'], motive: 'social', style: 'Energetic', icon: 'spark' },
  'Show Journey': { short: 'Show', line: 'A full show with a story, a build-up and a big finale.', want: ['Bold', 'Ceremonial', 'Rhythmic', 'Playful'], avoid: ['Calm'], motive: 'premium', style: 'Theatrical', icon: 'star' },
};

export const HEATS = {
  'Gentle Build': { line: 'Soft warmth that rises slowly. Kind to everyone.', tags: ['Calm', 'Fresh'], demand: 2, min: 0 },
  'Steady Heat': { line: 'An even, dependable heat from start to finish.', tags: ['Grounded', 'Calm'], demand: 3, min: 1 },
  'Progressive Rounds': { line: 'Each round a little hotter than the last.', tags: ['Ritual', 'Warm'], demand: 5, min: 2 },
  'Rhythmic Pulses': { line: 'Waves of heat that follow the beat.', tags: ['Rhythmic', 'Social'], demand: 5, min: 2 },
  'High-Heat Finale': { line: 'A big, hot ending. Needs time to build up.', tags: ['Bold', 'Ceremonial'], demand: 7, min: 3 },
};

export const FORMATS = {
  Short: { line: 'About 10 minutes. Easy to fit in, easy to repeat.', tags: ['Fresh'], minutes: 8 },
  Standard: { line: 'About 15 minutes. Room for a proper arc.', tags: ['Grounded'], minutes: 12 },
  Long: { line: 'About 20 minutes or more. A real journey.', tags: ['Ritual', 'Ceremonial'], minutes: 17 },
};

export const PERFORMANCES = {
  'Classic Towelwork': { line: 'Strong, controlled towel waves. The heart of a classic gus.', tags: ['Ritual', 'Grounded'], demand: 3 },
  'Quiet Ritual': { line: 'Slow movements, soft words and calm pauses.', tags: ['Calm', 'Ritual'], demand: 2 },
  'Rhythmic Flow': { line: 'Towel moves that ride the rhythm of the music.', tags: ['Rhythmic', 'Social'], demand: 5 },
  'Choreographed Show': { line: 'Planned tricks, spins and big moments.', tags: ['Bold', 'Playful'], demand: 7 },
  'Story-led Performance': { line: 'A beginning, a middle and an end, told with heat.', tags: ['Ceremonial', 'Bold'], demand: 6 },
};

export const MUSIC = {
  'Silence & Natural Sound': { short: 'Silence', line: 'Only the hiss of the stones and the wind.', tags: ['Calm', 'Grounded'], tempo: 0 },
  Ambient: { line: 'Soft, floating sound. Slows everything down.', tags: ['Calm', 'Fresh'], tempo: 1 },
  'Acoustic & Folk': { short: 'Folk', line: 'Guitars, fiddles and old songs.', tags: ['Grounded', 'Warm', 'Ritual'], tempo: 1 },
  'Classical & Instrumental': { short: 'Classical', line: 'Strings and piano with a clear structure.', tags: ['Ceremonial', 'Calm'], tempo: 1 },
  'Soul & Jazz': { short: 'Jazz', line: 'Warm, relaxed grooves for the evening.', tags: ['Warm', 'Social'], tempo: 1 },
  'Pop & Disco': { short: 'Disco', line: 'Big hooks everyone can hum along to.', tags: ['Playful', 'Social'], tempo: 2 },
  'Electronic & Techno': { short: 'Techno', line: 'Steady beats for precise towel work.', tags: ['Rhythmic', 'Bold'], tempo: 2 },
  'Rock & Metal': { short: 'Metal', line: 'Loud, heavy and full of drama.', tags: ['Bold', 'Rhythmic'], tempo: 2 },
  'Ritual Percussion': { short: 'Drums', line: 'Deep drums that guide the breath.', tags: ['Ritual', 'Rhythmic', 'Ceremonial'], tempo: 1 },
  'Film Scores': { short: 'Cinematic', line: 'Swelling soundtracks for a story.', tags: ['Ceremonial', 'Bold'], tempo: 1 },
};

export const FINISHES = {
  'No Added Finish': { short: 'None', line: 'Guests carry on with their visit as they like.', tags: [], minutes: 0 },
  'Outdoor Shower': { short: 'Shower', line: 'A quick cold rinse right after the heat.', tags: ['Fresh'], minutes: 4 },
  'Cold Plunge': { short: 'Plunge', line: 'Straight into ice-cold water. Big contrast.', tags: ['Fresh', 'Bold'], minutes: 7 },
  'Natural Water Dip': { short: 'Dip', line: 'A swim in the lake or sea. The classic Nordic finish.', tags: ['Fresh', 'Ritual'], minutes: 8 },
  'Rest Deck': { short: 'Rest', line: 'A calm landing on a lounger or in a hammock.', tags: ['Calm'], minutes: 10 },
  'Refreshment Finish': { short: 'Drink', line: 'Water, tea or juice to round things off.', tags: ['Social', 'Warm'], minutes: 5 },
};

// cls: Everyday | Craft | Premium | Event. color: the steam accent.
export const MATERIALS = {
  Eucalyptus: { cls: 'Everyday', tags: ['Fresh'], color: '#cfe8d8', short: 'Eucalyptus', line: 'Crisp and cooling. A safe classic.' },
  Peppermint: { cls: 'Everyday', tags: ['Fresh', 'Playful'], color: '#c4f0dc', short: 'Mint', line: 'Bright and sharp. Wakes everyone up.' },
  Lemon: { cls: 'Everyday', tags: ['Fresh', 'Social'], color: '#fff1a8', short: 'Lemon', line: 'Light, sunny citrus.' },
  Orange: { cls: 'Everyday', tags: ['Warm', 'Social'], color: '#ffd29a', short: 'Orange', line: 'Round, warm citrus for good company.' },
  'Nordic Birch': { cls: 'Craft', tags: ['Fresh', 'Ritual'], color: '#d8f0b8', short: 'Birch', line: 'Green and clean. The smell of a Nordic summer.' },
  Spruce: { cls: 'Craft', tags: ['Grounded', 'Fresh'], color: '#b8d8b0', short: 'Spruce', line: 'Resin and forest air.' },
  'Scots Pine': { cls: 'Craft', tags: ['Grounded', 'Ritual'], color: '#c8d8a8', short: 'Pine', line: 'Dry, woody and traditional.' },
  Fir: { cls: 'Craft', tags: ['Calm', 'Grounded'], color: '#b8d4cc', short: 'Fir', line: 'Soft, balsamic forest.' },
  Rosemary: { cls: 'Craft', tags: ['Fresh', 'Rhythmic'], color: '#c8dcc0', short: 'Rosemary', line: 'Herbal and focused.' },
  Sage: { cls: 'Craft', tags: ['Calm', 'Grounded'], color: '#ccd8c8', short: 'Sage', line: 'Soft and earthy. Slows things down.' },
  Thyme: { cls: 'Craft', tags: ['Warm', 'Ritual'], color: '#d4d8b0', short: 'Thyme', line: 'Warm, green and concentrated.' },
  Lavender: { cls: 'Craft', tags: ['Calm'], color: '#dcd0f0', short: 'Lavender', line: 'Floral and calm. Made for quiet evenings.' },
  Hayflower: { cls: 'Craft', tags: ['Warm', 'Calm'], color: '#f0e0a8', short: 'Hay', line: 'A sunny meadow in a bucket.' },
  'Green Tea': { cls: 'Craft', tags: ['Calm', 'Fresh'], color: '#d8ecc0', short: 'Green Tea', line: 'Clean, green and lightly bitter.' },
  'Sea Buckthorn': { cls: 'Craft', tags: ['Fresh', 'Bold'], color: '#ffc890', short: 'Buckthorn', line: 'Tart coastal berries.' },
  Cardamom: { cls: 'Craft', tags: ['Warm', 'Social'], color: '#f0dcb0', short: 'Cardamom', line: 'Warm spice for winter evenings.' },
  Juniper: { cls: 'Premium', tags: ['Ritual', 'Grounded'], color: '#b8c8e0', short: 'Juniper', line: 'Dry, aromatic and very Nordic.' },
  'Mountain Pine': { cls: 'Premium', tags: ['Bold', 'Grounded'], color: '#c8d0a0', short: 'Mountain Pine', line: 'Intense highland resin.' },
  Cedarwood: { cls: 'Premium', tags: ['Warm', 'Calm'], color: '#e8c8a0', short: 'Cedar', line: 'Deep, dry and warm wood.' },
  'Birch Tar': { cls: 'Premium', tags: ['Ritual', 'Ceremonial'], color: '#e0c090', short: 'Birch Tar', line: 'Smoky and ancient. Handle with care.' },
  Hinoki: { cls: 'Premium', tags: ['Calm', 'Ceremonial'], color: '#f0e0c0', short: 'Hinoki', line: 'Refined, calm cypress wood.' },
  Coffee: { cls: 'Premium', tags: ['Warm', 'Bold'], color: '#d8b898', short: 'Coffee', line: 'Roasted and dark. A morning wake-up.' },
  'Beer & Hops': { cls: 'Event', tags: ['Social', 'Playful'], color: '#e8d890', short: 'Hops', line: 'Malty and bitter-green. An after-work favourite.' },
  'Chilli Orange': { cls: 'Event', tags: ['Bold', 'Warm'], color: '#ffb080', short: 'Chilli Orange', line: 'Hot citrus with a kick.' },
  'Dark Chocolate & Mint': { cls: 'Event', tags: ['Playful', 'Fresh'], color: '#d8c8b8', short: 'Choc Mint', line: 'Sweet and cool. Pure theatre.' },
  Cappuccino: { cls: 'Event', tags: ['Warm', 'Playful'], color: '#e8d0b8', short: 'Cappuccino', line: 'Creamy and roasted.' },
  Whisky: { cls: 'Event', tags: ['Warm', 'Ceremonial'], color: '#f0c890', short: 'Whisky', line: 'Oak and warmth for late evenings.' },
  Myrrh: { cls: 'Event', tags: ['Ceremonial', 'Ritual'], color: '#e8d8b0', short: 'Myrrh', line: 'Dark, balsamic and ceremonial.' },
  Seaweed: { cls: 'Event', tags: ['Fresh', 'Bold'], color: '#b0e0d0', short: 'Seaweed', line: 'Salty and unusual. The sea in steam.' },
  'Curry Spice': { cls: 'Event', tags: ['Bold', 'Playful'], color: '#f8d080', short: 'Curry', line: 'Warm and complex. Guests will talk about it.' },
};

export const MATERIAL_COST = { Everyday: 12, Craft: 26, Premium: 48, Event: 70 };

export const DELIVERIES = {
  'Water Pour': { line: 'The standard round: scented water on hot stones.', tags: ['Grounded'], minutes: 0, cost: 0, aroma: 0 },
  'Scented Ice Round': { line: 'A ball of scented ice melts slowly on the stones.', tags: ['Fresh', 'Calm'], minutes: 2, cost: 10, aroma: 1, tool: 'kit' },
  'Herbal Infusion': { line: 'Fresh herbs steeped in hot water.', tags: ['Ritual', 'Grounded'], minutes: 2, cost: 16, aroma: 1.5, tool: 'kit' },
  'Botanical Water': { line: 'Plant water for a softer, natural scent.', tags: ['Calm', 'Fresh'], minutes: 1, cost: 8, aroma: 1, tool: 'kit' },
  'Rain Pour': { line: 'A wide rain of water for a big steam wave.', tags: ['Bold', 'Fresh'], minutes: 1, cost: 10, aroma: 1, tool: 'ladle', needsTool: true },
  'Fresh Birch Vihta': { line: 'A bundle of fresh birch twigs, used to spread the heat.', tags: ['Ritual', 'Ceremonial'], minutes: 2, cost: 26, aroma: 2 },
};

export const MASTER_STYLES = {
  Traditional: { intent: 'Classic Ritual', line: 'Loves a clean, classic gus.' },
  Meditative: { intent: 'Quiet Recovery', line: 'Brings calm into any room.' },
  Energetic: { intent: 'Social Energy', line: 'Gets the whole room going.' },
  Theatrical: { intent: 'Show Journey', line: 'Lives for the big show.' },
};

export const EQUIPMENT = {
  towel: { name: 'Pro Towel Set', cost: 1800, line: 'Heavier towels for bigger, cleaner waves.', boost: { perf: 1, heat: 0.5 } },
  fan: { name: 'Hand Fan', cost: 2400, line: 'Directs heat precisely for pulses and finales.', boost: { heat: 1 } },
  kit: { name: 'Infusion Kit', cost: 2600, line: 'Bowls, ladles and ice moulds for aroma rounds.', boost: { aroma: 1 } },
  ladle: { name: 'Rain Ladle', cost: 3200, line: 'Makes the Rain Pour possible and impressive.', boost: { heat: 0.5 } },
};

export const ULTIMATES = [
  { name: 'Birchwater Rest', hint: 'A classic birch ritual that ends in open water.', p: { intent: 'Classic Ritual', heat: 'Progressive Rounds', format: 'Standard', rounds: [['Nordic Birch', 'Water Pour'], ['Green Tea', 'Botanical Water']], performance: 'Classic Towelwork', music: 'Acoustic & Folk', finish: 'Natural Water Dip' } },
  { name: 'Citrus Current', hint: 'Citrus, ice and a beat, then a cold plunge.', p: { intent: 'Social Energy', heat: 'Rhythmic Pulses', format: 'Standard', rounds: [['Lemon', 'Scented Ice Round'], ['Orange', 'Water Pour']], performance: 'Rhythmic Flow', music: 'Pop & Disco', finish: 'Cold Plunge' } },
  { name: 'Cedar Lantern', hint: 'Two refined woods, ambient sound and a long rest.', p: { intent: 'Quiet Recovery', heat: 'Gentle Build', format: 'Standard', rounds: [['Hinoki', 'Water Pour'], ['Cedarwood', 'Scented Ice Round']], performance: 'Quiet Ritual', music: 'Ambient', finish: 'Rest Deck' } },
  { name: 'Iron Tide', hint: 'A loud sea story with three bold essences and a dip.', p: { intent: 'Show Journey', heat: 'High-Heat Finale', format: 'Long', rounds: [['Seaweed', 'Botanical Water'], ['Beer & Hops', 'Water Pour'], ['Chilli Orange', 'Scented Ice Round']], performance: 'Story-led Performance', music: 'Rock & Metal', finish: 'Natural Water Dip' } },
  { name: 'Forest Afterglow', hint: 'Fir, sage and lavender in silence, then rest.', p: { intent: 'Quiet Recovery', heat: 'Progressive Rounds', format: 'Long', rounds: [['Fir', 'Herbal Infusion'], ['Sage', 'Botanical Water'], ['Lavender', 'Water Pour']], performance: 'Quiet Ritual', music: 'Silence & Natural Sound', finish: 'Rest Deck' } },
  { name: 'Ember & Birch', hint: 'Pine, juniper and birch tar to drums, then a shower.', p: { intent: 'Classic Ritual', heat: 'High-Heat Finale', format: 'Long', rounds: [['Scots Pine', 'Herbal Infusion'], ['Juniper', 'Water Pour'], ['Birch Tar', 'Water Pour']], performance: 'Classic Towelwork', music: 'Ritual Percussion', finish: 'Outdoor Shower' } },
];

export const PRESETS = [
  { name: 'First Steam', intent: 'Classic Ritual', heat: 'Steady Heat', format: 'Short', rounds: [{ material: 'Eucalyptus', delivery: 'Water Pour' }], performance: 'Classic Towelwork', music: 'Silence & Natural Sound', finish: 'No Added Finish', note: 'One clear round can be a complete, affordable gus.' },
  { name: 'Birch After Work', intent: 'Classic Ritual', heat: 'Steady Heat', format: 'Standard', rounds: [{ material: 'Nordic Birch', delivery: 'Water Pour' }], performance: 'Classic Towelwork', music: 'Acoustic & Folk', finish: 'No Added Finish', note: 'A reliable ritual for the evening crowd.' },
  { name: 'Clear Current', intent: 'Quiet Recovery', heat: 'Gentle Build', format: 'Standard', rounds: [{ material: 'Eucalyptus', delivery: 'Scented Ice Round' }], performance: 'Quiet Ritual', music: 'Ambient', finish: 'No Added Finish', note: 'A slow pause and calm music feel deliberate.' },
  { name: 'Lake Landing', intent: 'Quiet Recovery', heat: 'Gentle Build', format: 'Long', rounds: [{ material: 'Fir', delivery: 'Herbal Infusion' }, { material: 'Sage', delivery: 'Water Pour' }], performance: 'Quiet Ritual', music: 'Ambient', finish: 'Rest Deck', note: 'Long programmes need a real landing.' },
  { name: 'Citrus Shift', intent: 'Social Energy', heat: 'Rhythmic Pulses', format: 'Standard', rounds: [{ material: 'Lemon', delivery: 'Scented Ice Round' }, { material: 'Orange', delivery: 'Water Pour' }], performance: 'Rhythmic Flow', music: 'Pop & Disco', finish: 'No Added Finish', note: 'A lively gus needs a readable pulse.' },
  { name: 'Steel & Steam', intent: 'Show Journey', heat: 'Progressive Rounds', format: 'Long', rounds: [{ material: 'Beer & Hops', delivery: 'Water Pour' }, { material: 'Chilli Orange', delivery: 'Scented Ice Round' }], performance: 'Choreographed Show', music: 'Rock & Metal', finish: 'Cold Plunge', note: 'An odd pairing works when the heat arc carries it.' },
];

export const TIER_ORDER = ['Bad', 'Normal', 'Rare', 'Iconic', 'Ultimate'];
export const TIER_POINTS = { Bad: 1, Normal: 2, Rare: 3, Iconic: 4, Ultimate: 4 };
export const TIER_COLORS = { Unproven: '#9aa39b', Bad: '#c4574a', Normal: '#8f9690', Rare: '#3f74b8', Iconic: '#d4a537', Ultimate: '#f4efe2' };

export function normalizeProgram(p) {
  return {
    ...p,
    rounds: (p.rounds || []).map(r => (Array.isArray(r) ? { material: r[0], delivery: r[1] } : { ...r })),
  };
}

export function signature(p) {
  return [p.intent, p.heat, p.format, p.performance, p.music, p.finish, ...p.rounds.flatMap(r => [r.material, r.delivery])].join('|');
}

const ULT_SIGS = ULTIMATES.map(u => ({ name: u.name, sig: signature(normalizeProgram(u.p)) }));
export function ultimateOf(p) {
  const sig = signature(p);
  return ULT_SIGS.find(u => u.sig === sig)?.name || null;
}

// Craft Coherence 0-100 plus plain-language reasons. Visible in the editor.
export function coherence(p) {
  const rule = INTENTS[p.intent];
  const longArc = p.format === 'Long' && p.rounds.length >= 2;
  const parts = [
    { label: p.heat, tags: HEATS[p.heat].tags, w: 1 },
    { label: p.format.toLowerCase() + ' format', tags: FORMATS[p.format].tags, w: 0.4 },
    { label: p.performance, tags: PERFORMANCES[p.performance].tags, w: 1 },
    { label: p.music, tags: MUSIC[p.music].tags, w: 1 },
    ...p.rounds.map(r => ({ label: r.material, tags: MATERIALS[r.material].tags, w: 0.8 })),
    ...p.rounds.map(r => ({ label: r.delivery, tags: DELIVERIES[r.delivery].tags, w: 0.35 })),
    { label: p.finish, tags: FINISHES[p.finish].tags, w: 0.5 },
  ];
  let good = 0, total = 0;
  const scored = [];
  for (const part of parts) {
    if (!part.tags.length) continue;
    let s = 0;
    for (const t of part.tags) {
      if (rule.want.includes(t)) s += 1;
      else if (rule.avoid.includes(t)) s -= longArc ? 0.6 : 1.2;
    }
    s /= part.tags.length;
    total += part.w;
    good += part.w * s;
    scored.push({ ...part, s });
  }
  let s = total ? good / total : 0;
  const reasons = [];
  const best = scored.filter(x => x.s >= 0.99).sort((a, b) => b.w - a.w)[0];
  const worst = scored.filter(x => x.s < 0).sort((a, b) => a.s * a.w - b.s * b.w)[0];
  if (best) reasons.push({ good: true, text: `${best.label} suits a ${INTENTS[p.intent].short.toLowerCase()} gus.` });
  if (worst) reasons.push({ good: false, text: `${worst.label} pulls against the ${INTENTS[p.intent].short.toLowerCase()} promise${longArc ? ', though the long arc softens it' : ''}.` });

  // Aroma arc
  const mats = p.rounds.map(r => r.material);
  if (new Set(mats).size < mats.length) { s -= 0.15; reasons.push({ good: false, text: 'The same aroma twice adds little.' }); }
  for (let i = 1; i < p.rounds.length; i++) {
    const a = MATERIALS[p.rounds[i - 1].material].tags, b = MATERIALS[p.rounds[i].material].tags;
    if (a.some(t => b.includes(t))) s += 0.04;
    else if (!b.some(t => rule.want.includes(t))) s -= 0.06;
  }
  if (p.rounds.length >= 2 && s > 0.4) reasons.push({ good: true, text: 'The aroma rounds build a clear arc.' });
  const events = p.rounds.filter(r => MATERIALS[r.material].cls === 'Event').length;
  if (events > 1) { s -= 0.22 * (events - 1); reasons.push({ good: false, text: 'Several Event Essences compete for attention.' }); }
  if (p.format === 'Short' && p.rounds.length === 3) { s -= 0.25; reasons.push({ good: false, text: 'Three rounds are crowded in a short gus.' }); }
  if (p.format === 'Long' && p.rounds.length === 1) { s -= 0.12; reasons.push({ good: false, text: 'A long gus with one round can feel thin.' }); }
  if (p.heat === 'High-Heat Finale' && p.format === 'Standard') { s -= 0.1; reasons.push({ good: false, text: 'A big finale needs time to build up.' }); }
  if (p.heat === 'Gentle Build' && MUSIC[p.music].tempo === 2) { s -= 0.15; reasons.push({ good: false, text: 'Gentle heat and fast music send mixed signals.' }); }
  const hardBad = badRule(p);
  if (hardBad) reasons.unshift({ good: false, text: hardBad });
  const score = clamp(Math.round(35 + s * 60), 0, 100);
  return { score: hardBad ? Math.min(score, 30) : score, reasons: reasons.slice(0, 3), hardBad };
}

function badRule(p) {
  if (p.format === 'Short' && p.heat === 'High-Heat Finale') return 'A short gus has no room for a high-heat finale.';
  if (p.intent === 'Quiet Recovery' && p.music === 'Rock & Metal') return 'Metal music breaks a quiet recovery.';
  if (p.intent === 'Quiet Recovery' && p.performance === 'Choreographed Show') return 'A big show breaks a quiet recovery.';
  return null;
}

export function coherenceLabel(score) {
  if (score < 40) return 'Fragile';
  if (score < 60) return 'Developing';
  if (score < 80) return 'Coherent';
  return 'Exceptional';
}

// Hidden composition tier, revealed after the first real session.
export function compositionTier(p) {
  if (ultimateOf(p)) return 'Ultimate';
  const c = coherence(p);
  if (c.hardBad || c.score < 40) return 'Bad';
  if (c.score < 68) return 'Normal';
  if (c.score < 82) return 'Rare';
  const depth = (p.rounds.length >= 2 ? 1 : 0) + (p.finish !== 'No Added Finish' ? 1 : 0) + (p.format !== 'Short' ? 1 : 0);
  return depth >= 2 ? 'Iconic' : 'Rare';
}

export function preview(p) {
  const room = FORMATS[p.format].minutes + HEATS[p.heat].min + p.rounds.reduce((t, r) => t + 1 + DELIVERIES[r.delivery].minutes, 0);
  const guest = room + FINISHES[p.finish].minutes;
  const cost = p.rounds.reduce((t, r) => t + MATERIAL_COST[MATERIALS[r.material].cls] + DELIVERIES[r.delivery].cost, 0);
  return { room, guest, cost };
}

export function demands(p) {
  const heat = HEATS[p.heat].demand + (p.format === 'Long' ? 1 : 0);
  const aroma = 1 + p.rounds.length * 1.5 + p.rounds.reduce((t, r) => t + DELIVERIES[r.delivery].aroma, 0);
  const perf = PERFORMANCES[p.performance].demand + (p.format === 'Long' ? 0.5 : 0);
  return { heat, aroma, perf };
}

export function masterCrafts(m) {
  const eq = m.equipment || {};
  const c = { heat: m.heat, aroma: m.aroma, perf: m.perf };
  for (const key of Object.keys(eq)) {
    if (!eq[key]) continue;
    const boost = EQUIPMENT[key]?.boost || {};
    for (const [k, v] of Object.entries(boost)) c[k] += v;
  }
  return c;
}

// Delivery readiness for one master: 0-100 plus reasons.
export function readiness(p, master, ctx = {}) {
  if (!master) return { score: 0, reasons: [{ good: false, text: 'You need a gus master to run this.' }] };
  const d = demands(p), c = masterCrafts(master);
  let s = 72;
  const reasons = [];
  const gaps = { heat: c.heat - d.heat, aroma: c.aroma - d.aroma, perf: c.perf - d.perf };
  const names = { heat: 'Heat', aroma: 'Aroma', perf: 'Performance' };
  for (const k of ['heat', 'aroma', 'perf']) {
    const g = gaps[k];
    s += g >= 0 ? Math.min(g, 2) * 4 : g * 8;
  }
  const weakest = Object.entries(gaps).sort((a, b) => a[1] - b[1])[0];
  if (weakest[1] < -0.5) reasons.push({ good: false, text: `${master.name}'s ${names[weakest[0]]} craft is stretched by this gus.` });
  else reasons.push({ good: true, text: `${master.name} has the craft for this.` });
  if (MASTER_STYLES[master.style]?.intent === p.intent) { s += 6; reasons.push({ good: true, text: `A ${p.intent.toLowerCase()} suits ${master.name}'s ${master.style.toLowerCase()} style.` }); }
  if (master.music?.includes(p.music)) { s += 5; reasons.push({ good: true, text: `${master.name} loves performing to ${MUSIC[p.music].short || p.music}.` }); }
  if (p.rounds.some(r => r.delivery === 'Rain Pour') && !master.equipment?.ladle) { s -= 18; reasons.push({ good: false, text: 'Rain Pour needs a Rain Ladle (buy one in Team).' }); }
  if (ctx.finishMissing) { s -= 25; reasons.push({ good: false, text: `The ${p.finish.toLowerCase()} finish needs a matching place to go.` }); }
  if (p.intent === 'Show Journey' && ctx.maxSeats !== undefined && ctx.maxSeats < 12) { s -= 8; reasons.push({ good: false, text: 'A show feels cramped in a small sauna.' }); }
  return { score: clamp(Math.round(s), 0, 100), reasons: reasons.slice(0, 3) };
}

const NAME_BITS = {
  'Classic Ritual': ['{m} Ritual', 'Old {m}', '{m} & Ember', 'The {m} Hour'],
  'Quiet Recovery': ['{m} Stillness', 'Quiet {m}', '{m} Rest', 'Slow {m}'],
  'Social Energy': ['{m} Social', '{m} Party', 'Sunset {m}', '{m} Fever'],
  'Show Journey': ['{m} Odyssey', 'The {m} Saga', '{m} Spectacle', 'Legend of {m}'],
};
export function suggestName(p) {
  const m = MATERIALS[p.rounds[0]?.material]?.short || 'Steam';
  if (p.intent === 'Show Journey' && p.music === 'Rock & Metal') return 'Steel & Steam';
  if (p.finish === 'Natural Water Dip' && p.intent !== 'Show Journey') return `${m}water ${p.intent === 'Quiet Recovery' ? 'Calm' : 'Ritual'}`;
  const list = NAME_BITS[p.intent];
  return list[hashString(signature(p)) % list.length].replace('{m}', m);
}

export function tierFromScore(score) {
  if (score < 38) return 'Bad';
  if (score < 62) return 'Normal';
  if (score < 82) return 'Rare';
  return 'Iconic';
}

export function starsFrom(comp, exec, fit) {
  const pts = [TIER_POINTS[comp], TIER_POINTS[exec], TIER_POINTS[fit]];
  const min = Math.min(...pts);
  const bonus = pts.every(x => x >= 3) ? 1 : 0;
  return Math.min(5, min + bonus);
}
