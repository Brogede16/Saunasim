// Creating, saving and loading the game state (plain JSON).
import { makeOffer, LOCATIONS } from '../data/locations.js';
import { validVisits } from './visits.js';
import { HOURS } from '../data/text.js';
import { BUILDING_MODULES } from '../data/building-modules.js';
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
    if (!validSave(s)) return null;
    return s;
  } catch (e) {
    return null;
  }
}

export function hasSave() {
  return !!loadGame();
}

// Reject structural corruption before it reaches Site, simulation or the renderer.
// Keep the original stored bytes and accept older saves without the clock anchor.
export function validSave(s) {
  const obj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const finite = (...v) => v.every(Number.isFinite);
  if (!obj(s) || s.v !== VERSION || !finite(s.cash,s.seed) || !obj(s.time)) return false;
  if (!Number.isInteger(s.time.day) || s.time.day < 1 || !finite(s.time.minute) || s.time.minute < 0 || s.time.minute >= 1440) return false;
  if (!Array.isArray(s.venues) || !s.venues.length || !Number.isInteger(s.active) || !s.venues[s.active]) return false;
  if (s.clock && (!finite(s.clock.at,s.clock.total))) return false;
  if (!obj(s.journal) || !obj(s.journal.found) || !Array.isArray(s.journal.ultimates) || !Array.isArray(s.goals?.done) || !obj(s.tutorial) || !obj(s.lifetime)) return false;
  if (!finite(s.lifetime.guests,s.lifetime.revenue,s.lifetime.profit)) return false;
  if (s.loan && !finite(s.loan.amount,s.loan.remaining,s.loan.perDay)) return false;
  return s.venues.every(v => {
    if (!obj(v) || typeof v.id !== 'string' || typeof v.name !== 'string' || !HOURS[v.hours] || !LOCATIONS[v.offer?.locationId]) return false;
    if (!finite(v.price,v.plotLevel,v.awareness,v.clean,v.offer.seed,v.offer.rent,v.offer.deposit)) return false;
    if (!obj(v.offer.market) || !finite(v.offer.market.footfall,v.offer.market.price,v.offer.market.weekend)) return false;
    if (!['buildings','staff','candidates','programs','reviews','removedTrees','marketing','days'].every(k=>Array.isArray(v[k]))) return false;
    if (v.visits !== undefined && !validVisits(v.visits)) return false;
    if (!obj(v.today) || !obj(v.totals) || !Array.isArray(v.today.stars) || !Array.isArray(v.today.gusRuns) || !obj(v.today.notes)) return false;
    if (!Object.keys(emptyDay()).filter(k=>typeof emptyDay()[k]==='number').every(k=>finite(v.today[k]))) return false;
    if (!Object.values(v.totals).every(Number.isFinite)) return false;
    if (!v.buildings.every(b=>obj(b)&&BUILDINGS[b.type]&&typeof b.id==='string'&&finite(b.x,b.z,b.rot,b.level,b.progress)&&Number.isInteger(b.level)&&b.level>=1&&b.level<=(BUILDINGS[b.type].levels?.length||1))) return false;
    if(!v.buildings.every(b=>(b.modules===undefined||(Array.isArray(b.modules)&&new Set(b.modules).size===b.modules.length&&b.modules.every(id=>BUILDING_MODULES[id]?.types?.includes(b.type))))&&(!b.upgradeModule||(b.upgrading&&BUILDING_MODULES[b.upgradeModule]?.types?.includes(b.type)&&!(b.modules||[]).includes(b.upgradeModule)))&&(!b.parentId||(typeof b.parentId==='string'&&b.parentId!==b.id))&&(b.costBasis===undefined||(Number.isFinite(b.costBasis)&&b.costBasis>=0))))return false;
    if(v.buildings.some(b=>b.parentId&&!v.buildings.some(p=>p.id===b.parentId&&p.type===b.type&&!p.parentId)))return false;
    if (![...v.staff,...v.candidates].every(p=>obj(p)&&typeof p.id==='string'&&obj(p.look)&&['master','host','caretaker'].includes(p.role)&&finite(p.wage))) return false;
    return v.programs.every(p=>obj(p)&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.rounds)&&p.rounds.length>0&&p.rounds.every(obj)&&finite(p.sessions,p.supplement));
  });
}

export function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

export function newOfferSeed() { return Math.floor(Math.random() * 2 ** 30); }
export { makeOffer };
