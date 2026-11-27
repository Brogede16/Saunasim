// Gus scheduling and session results: composition (fixed), execution (per session) and venue fit.
import { BUILDINGS, FINISH_FACILITY, levelInfo } from '../data/buildings.js';
import { LOCATIONS } from '../data/locations.js';
import { HOURS } from '../data/text.js';
import { INTENTS, preview, readiness, compositionTier, coherence, tierFromScore, starsFrom, signature, ultimateOf } from '../data/gus.js';
import { clamp } from '../core/util.js';

export const MAX_SESSIONS_PER_MASTER = 5;
export const TIRED_AFTER = 3;

export function saunasOf(venue) {
  return venue.buildings.filter(b => b.built && BUILDINGS[b.type].kind === 'sauna');
}

export function hasFacility(venue, types) {
  return venue.buildings.some(b => b.built && types.includes(b.type));
}

export function finishAvailable(venue, finish) {
  const need = FINISH_FACILITY[finish];
  return !need || hasFacility(venue, need);
}

export function atmosphere(venue) {
  let a = 0;
  for (const b of venue.buildings) if (b.built) a += (BUILDINGS[b.type].atmosphere || 0) * (1 + 0.15 * (b.level - 1));
  return a;
}

export function venueFit(venue, program, sauna) {
  const loc = LOCATIONS[venue.offer.locationId];
  const intent = INTENTS[program.intent];
  let s = 50;
  const reasons = [];
  const tagHits = loc.tags.filter(t => intent.want.includes(t)).length;
  s += tagHits * 4;
  if (tagHits >= 2) reasons.push({ good: true, text: `The ${loc.kicker.toLowerCase()} setting suits a ${intent.short.toLowerCase()} gus.` });
  const marketPull = (loc.mix[intent.motive] - 0.2) * 60;
  s += marketPull;
  if (marketPull < -3) reasons.push({ good: false, text: `Few guests here come for a ${intent.short.toLowerCase()} gus.` });
  if (program.finish !== 'No Added Finish') {
    if (finishAvailable(venue, program.finish)) {
      const natural = program.finish === 'Natural Water Dip';
      s += natural ? 12 : 7;
      reasons.push({ good: true, text: natural ? `A real ${loc.waterWord} dip after the heat is unbeatable here.` : `Your ${program.finish.toLowerCase()} gives the gus a proper ending.` });
    } else {
      s -= 22;
      reasons.push({ good: false, text: `You have nowhere for the ${program.finish.toLowerCase()} finish yet.` });
    }
  }
  if (sauna) {
    const def = BUILDINGS[sauna.type];
    const seats = levelInfo(def, sauna.level).seats;
    const ch = def.character;
    if (ch === 'ritual' && program.intent === 'Classic Ritual') { s += 9; reasons.push({ good: true, text: `The ${def.name} is made for a classic ritual.` }); }
    if (ch === 'premium' && program.intent === 'Quiet Recovery') { s += 8; reasons.push({ good: true, text: `A quiet gus with a view in the ${def.name}.` }); }
    if (ch === 'show' && program.intent === 'Show Journey') { s += 15; reasons.push({ good: true, text: 'The Gus Arena turns this into a real show.' }); }
    if (ch === 'show' && program.intent === 'Social Energy') s += 7;
    if (ch === 'water' && (program.finish === 'Natural Water Dip' || program.intent === 'Quiet Recovery')) s += 8;
    if (ch === 'playful' && program.intent === 'Social Energy') s += 6;
    if (program.intent === 'Show Journey' && seats < 12) { s -= 10; reasons.push({ good: false, text: `A show needs a bigger room than the ${def.name}.` }); }
    const modules=sauna.modules||[];
    if(modules.includes('extraHeater')&&['Progressive Rounds','Rhythmic Pulses','High-Heat Finale'].includes(program.heat)){
      s+=10;reasons.push({good:true,text:'The extra stove sustains the heat for this demanding programme (+10 venue fit).'});
    }
    if(modules.includes('ritualStation')&&['Classic Ritual','Show Journey'].includes(program.intent)){
      s+=5;reasons.push({good:true,text:'The ritual station supports a prepared, deliberate session (+5 venue fit).'});
    }
    s += (levelInfo(def, sauna.level).quality - 1) * 20;
  }
  s += Math.min(10, atmosphere(venue) / 4);
  const score = clamp(Math.round(s), 0, 100);
  return { score, tier: tierFromScore(score), reasons };
}

export function bestSaunaFor(venue, program) {
  const saunas = saunasOf(venue);
  if (!saunas.length) return null;
  if (program.saunaId !== 'auto') {
    const s = saunas.find(b => b.id === program.saunaId);
    if (s) return s;
  }
  let best = null, bestScore = -Infinity;
  for (const s of saunas) {
    const def = BUILDINGS[s.type];
    const seats = levelInfo(def, s.level).seats;
    const fit = venueFit(venue, program, s).score;
    const sc = fit + seats * 0.8;
    if (sc > bestScore) { bestScore = sc; best = s; }
  }
  return best;
}

function overlaps(list, a, b) { return list.some(([s, e]) => a < e && b > s); }

// Builds a day's gus timetable. Keeps slots that already started (keep: [...]). The first session
// is at least 50 minutes after the doors open, so there are guests to come to it. On a venue's
// first day (`firstDay`) it comes 40 minutes after opening, so a new player soon sees a gus.
export function buildSchedule(venue, fromMinute, keep = [], firstDay = false) {
  const hours = HOURS[venue.hours];
  const open = hours.open * 60, close = hours.close * 60;
  const masters = venue.staff.filter(s => s.role === 'master');
  const saunas = saunasOf(venue);
  const busyS = new Map(), busyM = new Map(), count = new Map();
  const push = (map, id, iv) => { if (!map.has(id)) map.set(id, []); map.get(id).push(iv); };
  for (const sl of keep) {
    push(busyS, sl.saunaId, [sl.t - 20, sl.t + sl.room + 10]);
    push(busyM, sl.masterId, [sl.t - 30, sl.t + sl.room + 20]);
    count.set(sl.masterId, (count.get(sl.masterId) || 0) + 1);
  }
  const slots = [...keep];
  let unscheduled = 0;
  const progs = venue.programs.filter(p => p.sessions > 0);
  const first = Math.max(open + (firstDay ? 40 : 50), Math.ceil((fromMinute + 35) / 10) * 10);
  const last = close - 40;
  progs.forEach((p, pi) => {
    const paired=saunas.some(s=>(s.id===p.saunaId&&s.parentId)||s.parentId===p.saunaId);
    const { room } = preview(p);
    const already = keep.filter(k => k.programId === p.id).length;
    const want = Math.max(0, p.sessions - already);
    for (let k = 0; k < want; k++) {
      const span = Math.max(30, last - first);
      const target = first + ((firstDay && (pi === 0 || paired) ? k : k + 0.5) / want) * span + (paired ? 0 : pi * 25);
      let placed = false;
      for (let off = 0; off <= span && !placed; off += 10) {
        for (const sign of off === 0 ? [1] : [1, -1]) {
          const t = Math.round((target + sign * off) / 10) * 10;
          if (t < first || t > last) continue;
          // sauna
          let candidates = saunas;
          if (p.saunaId !== 'auto') candidates = saunas.filter(s => s.id === p.saunaId);
          candidates = candidates.slice().sort((a, b) => levelInfo(BUILDINGS[b.type], b.level).seats - levelInfo(BUILDINGS[a.type], a.level).seats);
          const sauna = candidates.find(s => !overlaps(busyS.get(s.id) || [], t - 20, t + room + 10));
          if (!sauna) continue;
          const free = masters.filter(m => (count.get(m.id) || 0) < MAX_SESSIONS_PER_MASTER && !overlaps(busyM.get(m.id) || [], t - 30, t + room + 20));
          if (!free.length) continue;
          free.sort((a, b) => readiness(p, b).score - readiness(p, a).score + ((count.get(a.id) || 0) - (count.get(b.id) || 0)) * 6);
          const m = free[0];
          push(busyS, sauna.id, [t - 20, t + room + 10]);
          push(busyM, m.id, [t - 30, t + room + 20]);
          count.set(m.id, (count.get(m.id) || 0) + 1);
          slots.push({ id: `${p.id}:${t}`, t, programId: p.id, saunaId: sauna.id, masterId: m.id, room, state: 'planned', participants: [] });
          placed = true;
          break;
        }
      }
      if (!placed) unscheduled++;
    }
  });
  slots.sort((a, b) => a.t - b.t);
  return { slots, unscheduled };
}

// Result of one session. Composition is fixed; execution and fit vary.
export function evaluateSession(venue, program, master, sauna, sessionIndexForMaster, rng) {
  const comp = compositionTier(program);
  const finishMissing = !finishAvailable(venue, program.finish);
  const seats = sauna ? levelInfo(BUILDINGS[sauna.type], sauna.level).seats : 0;
  const ready = readiness(program, master, { finishMissing, maxSeats: seats });
  let ex = ready.score * 0.9 + (rng.next() - 0.5) * 18;
  if (sessionIndexForMaster > TIRED_AFTER) ex -= (sessionIndexForMaster - TIRED_AFTER) * 9;
  const exec = tierFromScore(clamp(ex, 0, 100));
  const fit = venueFit(venue, program, sauna);
  const stars = starsFrom(comp, exec, fit.tier);
  return { comp, exec, fit: fit.tier, stars, ready, fitReasons: fit.reasons, tired: sessionIndexForMaster > TIRED_AFTER, coh: coherence(program).score };
}

// How keen a guest is on a given programme (0..1).
export function gusInterest(motive, program) {
  const base = { ritual: 0.92, social: 0.75, premium: 0.78, rest: 0.6, routine: 0.45 }[motive];
  const im = INTENTS[program.intent].motive;
  let k = im === motive ? 1.15 : 0.85;
  if (motive === 'routine' && program.format === 'Short') k = 1.2;
  if (motive === 'rest' && program.intent === 'Show Journey') k = 0.6;
  if (motive === 'social' && program.intent === 'Quiet Recovery') k = 0.65;
  return clamp(base * k, 0, 1);
}

export function gusSatisfaction(stars, motive, program) {
  const base = [0, -10, 2, 8, 14, 20][stars];
  const im = INTENTS[program.intent].motive;
  const fit = im === motive ? 1.3 : (motive === 'rest' && program.intent === 'Show Journey') || (motive === 'social' && program.intent === 'Quiet Recovery') ? 0.7 : 1;
  return base >= 0 ? base * fit : base;
}

export { signature, ultimateOf, compositionTier };
