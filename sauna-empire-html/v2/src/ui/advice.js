// What the day summary suggests trying next. Kept free of the DOM so tools can check it headlessly.
import { BUILDINGS, BUILD_LIST, levelInfo } from '../data/buildings.js';
import { TAG_LABELS, TAG_ADVICE } from '../sim/reviews.js';
import { atmosphere } from '../sim/gussim.js';

export function dayAdvice(rec, v) {
  // the biggest wish
  let advice = null;
  for (const k of ADVICE_ORDER) if ((rec.notes[k] || 0) >= Math.max(3, rec.guests * 0.12)) { advice = { k, n: rec.notes[k] }; break; }
  if (rec.turned >= 3) return { tone: '', text: `${rec.turned} guests were turned away because you were full. A Changing House adds lockers.` };
  if (advice) return { tone: '', text: `${advice.n} guests mentioned: ${TAG_LABELS['-' + advice.k]?.toLowerCase()}. ${TAG_ADVICE['-' + advice.k] || ''}` };
  if (rec.tooPricey > rec.guests * 0.9 && rec.guests > 5) return { tone: '', text: `${rec.tooPricey} people walked away because of the price. Try a lower price, or add something special first.` };
  if (rec.stars >= 4) return { tone: 'good', text: 'Guests left very happy today. Keep it up!' };
  return { tone: '', text: weakestPart(rec, v) || (atmosphere(v) < 30 ? 'Everything worked, but nothing stood out. Trees, flowers and lanterns from Nature make every visit feel nicer.' : 'A steady day. Check the reviews for ideas.') };
}

const ADVICE_ORDER = ['no_cool', 'queue_cool', 'no_rest', 'queue_sauna', 'gus_full', 'gus_bad', 'no_gus', 'dirty', 'pricey', 'crowded', 'queue_entry', 'bored'];

// When nobody complained but nobody raved either, name the plainest part of a visit
// (heat, cooling off or resting) and what would lift it.
const PART = { heat: 'The sauna heat', cool: 'Cooling off', rest: 'Resting between rounds' };
function weakestPart(rec, v) {
  const per = {};
  for (const [k, [sum, n]] of Object.entries(rec.useQ || {})) {
    const [purpose, type] = k.split(':');
    if (!PART[purpose]) continue;
    const p = (per[purpose] ||= { sum: 0, n: 0, types: {} });
    p.sum += sum; p.n += n; p.types[type] = (p.types[type] || 0) + n;
  }
  let worst = null;
  for (const [purpose, p] of Object.entries(per)) {
    if (p.n < 4) continue;
    const avg = p.sum / p.n;
    if (!worst || avg < worst.avg) worst = { purpose, avg, main: Object.entries(p.types).sort((a, b) => b[1] - a[1])[0][0] };
  }
  const cur = worst && BUILDINGS[worst.main];
  if (!cur || worst.avg >= 1) return null;
  const level = Math.max(1, ...v.buildings.filter(b => b.type === worst.main).map(b => b.level || 1));
  const canUpgrade = level < (cur.levels?.length || 1);
  const an = n => (/[^s]s$/.test(n) ? '' : /^[aeiou]/i.test(n) ? 'an ' : 'a ') + n;
  const owned = new Set(v.buildings.map(b => b.type));
  const better = BUILD_LIST.filter(b => b.cat === worst.purpose && !owned.has(b.id) && b.unlock <= rec.standing && (b.quality || 0) > levelInfo(cur, level).quality + 0.04)
    .sort((a, b) => a.cost - b.cost).slice(0, 2).map(b => an(b.name));
  let fix;
  if (better.length) fix = `${better.join(' or ')} would make it special${canUpgrade ? ', or upgrade what you have' : ''}.`;
  else if (canUpgrade) fix = 'An upgrade would make it special.';
  else return null;
  return `${PART[worst.purpose]} felt a bit plain today (${cur.name}). ${fix[0].toUpperCase() + fix.slice(1)}`;
}
