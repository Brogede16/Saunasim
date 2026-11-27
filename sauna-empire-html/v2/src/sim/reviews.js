// Turns a guest's visit notes into stars and a short, human review.
import { REVIEW } from '../data/text.js';

export function starsFor(sat) {
  if (sat < 44) return 1;
  if (sat < 56) return 2;
  if (sat < 68) return 3;
  if (sat < 81) return 4;
  return 5;
}

function fill(t, ctx) {
  return t.replace(/\{(\w+)\}/g, (_, k) => ctx[k] ?? '');
}

export function writeReview(guest, rng, ctx) {
  const stars = starsFor(guest.sat);
  // strongest positive and negative notes
  const pos = guest.notes.filter(n => n.w > 0).sort((a, b) => b.w - a.w);
  const neg = guest.notes.filter(n => n.w < 0).sort((a, b) => a.w - b.w);
  const parts = [];
  const pick = (key, side, extra) => {
    const list = REVIEW[side][key];
    if (!list) return null;
    return fill(rng.pick(list), { ...ctx, ...extra });
  };
  const p1 = pos[0] && pick(pos[0].key, 'pos', pos[0].ctx);
  const n1 = neg[0] && pick(neg[0].key, 'neg', neg[0].ctx);
  if (stars >= 4) {
    if (p1) parts.push(p1);
    if (pos[1] && pos[1].key !== pos[0].key && rng.chance(0.5)) parts.push(pick(pos[1].key, 'pos', pos[1].ctx));
    if (n1 && stars === 4 && rng.chance(0.7)) parts.push(n1);
    if (rng.chance(0.5) || parts.length === 0) parts.push(rng.pick(REVIEW.verdict[stars]));
  } else if (stars === 3) {
    if (p1) parts.push(p1);
    if (n1) parts.push(n1);
    if (!parts.length) parts.push(rng.pick(REVIEW.verdict[3]));
  } else {
    if (n1) parts.push(n1);
    if (neg[1] && neg[1].key !== neg[0].key) parts.push(pick(neg[1].key, 'neg', neg[1].ctx));
    parts.push(rng.pick(REVIEW.verdict[stars]));
  }
  const tags = [...new Set([...pos.slice(0, 2).map(n => '+' + n.key), ...neg.slice(0, 2).map(n => '-' + n.key)])];
  return { stars, text: parts.filter(Boolean).join(' '), tags };
}

// Plain-language labels for review tags (used in "what guests talk about").
export const TAG_LABELS = {
  '+gus_great': 'Amazing gus', '+gus_good': 'Good gus', '+natural_dip': 'The cold dip', '+cool': 'Cold plunge', '+rest': 'Places to rest',
  '+social': 'Social vibe', '+premium': 'Little luxuries', '+atmosphere': 'Beautiful place', '+value': 'Good value', '+clean': 'Clean', '+sauna': 'Good sauna heat', '+treat': 'Snacks & drinks',
  '-gus_bad': 'Weak gus', '-gus_full': 'Gus was full', '-no_gus': 'No gus', '-queue_sauna': 'Sauna queues', '-queue_cool': 'Cooling queues', '-no_cool': 'Nowhere to cool off',
  '-no_rest': 'Nowhere to rest', '-crowded': 'Too crowded', '-pricey': 'Too pricey', '-dirty': 'Not clean', '-queue_entry': 'Entrance queue', '-bored': 'Not much to do',
};

// Advice for the most common complaint.
export const TAG_ADVICE = {
  '-no_cool': 'Build a Cold Plunge, a Rain Shower or a Bathing Jetty.',
  '-queue_cool': 'Add another place to cool off.',
  '-no_rest': 'Add a Rest Deck, Hammocks or a Fire Pit.',
  '-queue_sauna': 'Build another sauna or upgrade the one you have.',
  '-gus_full': 'Run more gus sessions or use a bigger sauna.',
  '-no_gus': 'Schedule more gus sessions in Gus.',
  '-gus_bad': 'Try a new programme in Gus, or a better-matched gus master.',
  '-crowded': 'Spread guests out: more saunas, more places to rest.',
  '-pricey': 'Lower the entry price in Business, or add more to enjoy.',
  '-dirty': 'Hire a caretaker in Team.',
  '-queue_entry': 'Hire a host in Team to speed up check-in.',
  '-bored': 'Add more variety: a hot tub, a fire pit, a kiosk.',
};
