// Creating, saving and loading the game state (plain JSON).
import { makeOffer } from '../data/locations.js';
import { PRESETS, normalizeProgram } from '../data/gus.js';
import { BUILDINGS } from '../data/buildings.js';
import { Site } from '../world/site.js';
import { validate } from '../world/placement.js';
import { RNG } from '../core/rng.js';
import { uid } from '../core/util.js';

export const SAVE_KEY = 'saunaEmpireV2';
export const VERSION = 1;
export const START_CASH = 30000;

export function newVenue(offer, name) {
  const site = new Site(offer, 0);
  const buildings = placeStarters(site, offer);
  return {
    id: uid('v'),
    name,
    offer,
    plotLevel: 0,
    buildings,
    removedTrees: [],
    price: 130,
    hours: 'standard',
    awareness: 14,
    reviews: [],
    programs: [makeProgram(PRESETS[0], 3)],
    staff: [],
    candidates: [],
    candidatesDay: 0,
    clean: 100,
    marketing: [],
    days: [],
    today: emptyDay(),
    totals: { guests: 0, revenue: 0, gus: 0, reviews: 0, turnedAway: 0 },
    openedDay: 1,
  };
}

export function emptyDay() {
  return { guests: 0, turned: 0, entry: 0, gus: 0, shop: 0, materials: 0, cogs: 0, other: 0, stars: [], gusRuns: [], tooPricey: 0, notes: {} };
}

export function makeProgram(preset, sessions = 2) {
  const p = normalizeProgram(preset);
  return {
    id: uid('p'),
    name: p.name,
    intent: p.intent, heat: p.heat, format: p.format, rounds: p.rounds.map(r => ({ ...r })),
    performance: p.performance, music: p.music, finish: p.finish,
    sessions, supplement: 0, saunaId: 'auto',
    proven: false, tier: null, runs: 0, starsSum: 0, last: null,
  };
}

export function newGame(offer, venueName, firstMaster) {
  const venue = newVenue(offer, venueName);
  if (firstMaster) venue.staff.push({ ...firstMaster, hiredDay: 1, sessionsToday: 0 });
  // opening day starts at lunchtime with the doors open: in real time an early morning is quiet for a
  // long while, and a new player should find guests in the park and a first gus within minutes
  const start = { day: 1, minute: 12 * 60 + 20 };
  return {
    v: VERSION,
    createdAt: Date.now(),
    savedAt: Date.now(),
    cash: START_CASH - offer.deposit,
    time: start,
    // the wall clock: this game moment (in minutes since day 0) belongs to this real moment
    clock: { at: Date.now(), total: start.day * 1440 + start.minute },
    venues: [venue],
    active: 0,
    journal: { found: {}, ultimates: [] },
    goals: { done: [], current: 0 },
    loan: null,
    tutorial: { step: 0, done: false },
    lifetime: { guests: 0, revenue: 0, profit: 0 },
    seed: (offer.seed ^ 0x51ab) >>> 0,
  };
}

// Put the reception near the arrival and the offer's buildings in sensible, valid spots.
export function placeStarters(site, offer) {
  const rng = new RNG(offer.seed ^ 0xbeef);
  const list = [];
  const trees = site.plotTrees;
  const tryPlace = (type, near, tries = 260) => {
    const def = BUILDINGS[type];
    for (let i = 0; i < tries; i++) {
      let x, z, rot;
      if (near === 'entry') {
        const e = site.entry;
        const a = Math.atan2(-e.z, -e.x);
        x = e.x + Math.cos(a) * rng.range(5, 8) + rng.range(-2, 2);
        z = e.z + Math.sin(a) * rng.range(5, 8) + rng.range(-2, 2);
        rot = Math.atan2(e.x - x, e.z - z);
      } else if (near === 'shore') {
        const ang = rng.range(-Math.PI, 0);
        const r = rng.range(0.4, 1.05) * site.plotRadius;
        x = Math.cos(ang) * r; z = Math.sin(ang) * r;
        // face away from the water
        rot = Math.atan2(-x, -z) + rng.range(-0.5, 0.5);
        if (def.place === 'shore') {
          // find the direction toward the water and point the jetty out
          let best = null;
          for (let k = 0; k < 16; k++) {
            const d = (k / 16) * Math.PI * 2;
            const px = x + Math.sin(d) * 6, pz = z + Math.cos(d) * 6;
            if (site.isWater(px, pz, 0.6)) { best = d; break; }
          }
          if (best === null) continue;
          rot = best + Math.PI;
        }
      } else {
        const ang = rng.next() * Math.PI * 2;
        const r = Math.sqrt(rng.next()) * site.plotRadius * 0.85;
        x = Math.cos(ang) * r; z = Math.sin(ang) * r;
        rot = Math.atan2(site.entry.x - x, site.entry.z - z) + rng.range(-0.7, 0.7);
      }
      const res = validate(site, type, x, z, rot, list, trees);
      if (res.ok) {
        const b = { id: uid('b'), type, x, z, rot, level: 1, built: true, progress: 0 };
        if (res.access) b.access = { x: res.access.x, z: res.access.z };
        list.push(b);
        return b;
      }
    }
    return null;
  };
  tryPlace('reception', 'entry', 400);
  const sauna = tryPlace(offer.sauna, site.loc.water ? 'shore' : 'any') || tryPlace(offer.sauna, 'any');
  if (!sauna) tryPlace('tent', 'any');
  for (const e of offer.extras) {
    if (e === 'jetty') tryPlace('jetty', 'shore', 600);
    else tryPlace(e, 'any');
  }
  return list;
}

export function saveGame(state) {
  try {
    state.savedAt = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.v !== VERSION || !Array.isArray(s.venues)) return null;
    return s;
  } catch (e) {
    return null;
  }
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

export function newOfferSeed() { return Math.floor(Math.random() * 2 ** 30); }
export { makeOffer };
