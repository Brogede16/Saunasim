// The simulation: clock, arrivals, guests, gus sessions, staff and money.
// Everything the player sees in the world comes from here.
import { RNG } from '../core/rng.js';
import { clamp, dist, uid, fmtMoney } from '../core/util.js';
import { bus } from '../core/events.js';
import { BUILDINGS, STANDINGS, levelInfo } from '../data/buildings.js';
import { LOCATIONS } from '../data/locations.js';
import { HOURS, MARKETING, THOUGHTS, GOALS } from '../data/text.js';
import { INTENTS, MATERIALS, preview, signature, ultimateOf, EQUIPMENT, TIER_ORDER } from '../data/gus.js';
import { guestLook, guestName, makeCandidates } from '../data/people.js';
import { Site } from '../world/site.js';
import { Nav } from '../world/nav.js';
import { validate, doorPoint, toWorld, corners } from '../world/placement.js';
import { buildSchedule, evaluateSession, gusInterest, gusSatisfaction, atmosphere, bestSaunaFor, saunasOf, finishAvailable } from './gussim.js';
import { writeReview, starsFor } from './reviews.js';
import { emptyDay, makeProgram, newVenue } from './state.js';
import { REAL_RATE } from '../core/clock.js';
import { visitMethods } from './visits.js';
import { moduleInfo, moduleUpkeep, investedIn, materialCost } from '../data/building-modules.js';

// The live game follows the wall clock (state.clock, see core/clock.js): 1 game week = 24 real hours.
export { REAL_RATE };
// The menu and setup backdrops are scenery and keep a quicker clock, so their light moves.
const SHOWCASE = { open: 1.8, prep: 1.8, closing: 4.5, night: 55 };
// While you watch, people move in steps of at most this many real seconds.
export const SIM_STEP = 1;
// A gap longer than this (real seconds: a closed game, a sleeping phone, a hidden tab) is caught up
// quietly in one go and summed up on a welcome-back card. Shorter gaps are simply played out.
export const QUIET_AFTER = 180;
// Unseen time runs the very same simulation, only in coarser steps (same outcome, a third of the work).
const AWAY_STEP = 4;
// The team keeps the place running for a week of game time (one real day) while you are away.
// After that they close up and wait for you: no guests, no income and no costs.
export const AWAY_DAYS = 7;
// a calm stroll in a robe: in real time walking costs almost no game time, so it can look relaxed
export const WALK = 1.9;
const MAX_GUESTS = 140;

const DAYPART = [0, 0, 0, 0, 0, 0, 0.2, 0.45, 0.62, 0.72, 0.78, 0.84, 0.92, 0.86, 0.84, 0.92, 1.08, 1.28, 1.34, 1.24, 1.02, 0.78, 0.55, 0.35];
const LOC_DAYPART = {
  forest: h => (h >= 10 && h <= 15 ? 1.12 : h >= 19 ? 0.85 : 1),
  beach: h => (h >= 17 && h <= 21 ? 1.2 : h < 11 ? 0.8 : 1),
  harbour: h => (h >= 16 && h <= 20 ? 1.25 : h < 12 ? 0.82 : 1),
};
const MOTIVE_ROUNDS = { routine: [1, 1], social: [1, 2], ritual: [2, 3], rest: [1, 2], premium: [2, 3] };
const TREAT_CHANCE = { social: 0.65, premium: 0.6, routine: 0.42, rest: 0.45, ritual: 0.35 };
const WTP_K = { routine: 0.9, social: 1, ritual: 1.05, rest: 1.15, premium: 1.4 };

export class Game {
  constructor(state, { background = false } = {}) {
    this.background = background;
    this.state = state;
    this.rng = new RNG((state.seed + state.time.day * 7919) >>> 0);
    this.realTime = 0;
    this.clockScale = 1; // slows the clock (not the people), used for backdrops
    this.showcase = false; // menu and setup backdrops: a quick clock, not the wall clock
    // saves from before real time: their clock carries on from the moment they were saved
    if (!state.clock) state.clock = { at: state.savedAt || Date.now(), total: state.time.day * 1440 + state.time.minute };
    this.loadVenue();
  }

  get venue() { return this.state.venues[this.state.active]; }
  get loc() { return LOCATIONS[this.venue.offer.locationId]; }
  get hours() { return HOURS[this.venue.hours]; }
  get minute() { return this.state.time.minute; }
  get day() { return this.state.time.day; }
  dow() { return (this.state.time.day + 3) % 7; } // day 1 is a Friday

  loadVenue() {
    const v = this.venue;
    this.site = new Site(v.offer, v.plotLevel);
    this.nav = new Nav(this.site);
    this.guests = [];
    this.staffAgents = new Map();
    this.facilities = new Map();
    this.schedule = { day: -1, slots: [], unscheduled: 0 };
    this.arrivalAcc = 0;
    this.rebuild(false);
    if (v.candidatesDay !== this.day || !v.candidates.length) this.refreshCandidates(false);
    this.syncStaff();
    if (this.phase() !== 'night') this.ensureSchedule(true);
  }

  // ————— layout —————
  trees() {
    const removed = new Set(this.venue.removedTrees);
    return this.site.plotTrees.filter(t => !removed.has(t.id));
  }

  rebuild(emit = true) {
    const v = this.venue;
    this.nav.rebuild(v.buildings, this.trees());
    const old = this.facilities;
    this.facilities = new Map();
    for (const b of v.buildings) {
      if (!b.built) continue;
      const def = BUILDINGS[b.type];
      if (def.kind === 'decor') continue;
      const prev = old.get(b.id);
      const f = this.makeFacility(b, def, prev);
      this.facilities.set(b.id, f);
      if (b.type === 'floating') {
        const dip = this.makeDip(b, old.get(b.id + ':dip'));
        this.facilities.set(dip.id, dip);
      }
    }
    // guests using removed facilities must re-plan
    for (const g of this.guests) {
      if (g.fac && !this.facilities.has(g.fac.id)) this.release(g, true);
      else if (g.fac) g.fac = this.facilities.get(g.fac.id);
    }
    if (emit) bus.emit('layout');
  }

  makeFacility(b, def, prev) {
    const info = levelInfo(def, b.level);
    const [dx, dz] = doorPoint(def, b.x, b.z, b.rot);
    const approach = b.access ? [b.access.x, b.access.z] : [dx, dz];
    const visible = !!def.slots;
    const cap = def.kind === 'sauna' ? info.seats : visible ? def.slots.length : def.kind === 'reception' ? 2 : 99;
    const f = {
      id: b.id, b, def, kind: def.kind, cap, info, door: [dx, dz], approach, visible,
      slots: visible ? def.slots.map(() => null) : null,
      inside: new Set(), queue: [], closed: false, gus: null, usedToday: prev?.usedToday || 0,
      fit: def.fit, quality: info.quality,
    };
    if (prev) {
      // keep people who were already there
      for (const g of prev.inside) if (f.inside.size < f.cap) { f.inside.add(g); g.fac = f; }
      f.queue = prev.queue.filter(g => this.guests.includes(g));
      if (prev.slots && f.slots) prev.slots.forEach((g, i) => { if (g && i < f.slots.length) { f.slots[i] = g; g.fac = f; } });
      f.gus = prev.gus; f.closed = prev.closed;
    }
    if (b.type === 'jetty') {
      f.jump = toWorld(def.jumpFrom.x, def.jumpFrom.z, b.x, b.z, b.rot);
      f.deckY = this.site.waterLevel + 0.67;
      f.swim = true;
    }
    return f;
  }

  makeDip(b, prev) {
    const def = BUILDINGS.floating;
    const slots = [];
    const n = def.dip.slots;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i - (n - 1) / 2) * 0.55;
      slots.push({ x: Math.sin(a) * 3.8, z: Math.cos(a) * 3.8 - 0.4, pose: 'swim' });
    }
    const f = {
      id: b.id + ':dip', b, def: { ...def, kind: 'cool', slots, fit: def.fit, name: 'Floating Sauna', finish: 'Natural Water Dip' }, kind: 'cool', cap: n,
      door: doorPoint(def, b.x, b.z, b.rot), approach: [b.access.x, b.access.z], visible: true, slots: slots.map(() => null),
      inside: new Set(), queue: [], closed: false, gus: null, usedToday: prev?.usedToday || 0, fit: def.fit, quality: def.dip.quality,
      swim: true, floatDip: true, deckY: this.site.waterLevel + 0.82,
    };
    f.jump = toWorld(0, -2.6, b.x, b.z, b.rot);
    f.def.jumpFrom = { x: 0, z: -2.6 };
    if (prev) prev.slots?.forEach((g, i) => { if (g && i < n) { f.slots[i] = g; g.fac = f; } });
    return f;
  }

  // ————— time —————
  phase(m = this.minute) {
    const open = this.hours.open * 60, close = this.hours.close * 60;
    if (m >= open && m < close) return 'open';
    if (m >= close && m < close + 50) return 'closing';
    if (m >= open - 40 && m < open) return 'prep';
    return 'night';
  }

  // ————— the wall clock —————
  // state.clock pins one game moment (total minutes) to one real moment (ms since 1970). The live
  // game is always at that moment plus the real time since, also after it has been closed.
  clockTarget(now = Date.now()) {
    const c = this.state.clock;
    return c.total + ((now - c.at) / 1000) * REAL_RATE;
  }

  // How far the simulation is behind the wall clock, in real seconds.
  lagSeconds(now = Date.now()) { return (this.clockTarget(now) - this.totalMinutes()) / REAL_RATE; }

  // Catch up with the wall clock, once per frame while you play. A short lag is played out in steps
  // of SIM_STEP (at most `budget` real seconds per call, so a frame stays short). A long one, or any
  // lag with `quiet`, runs unseen in one go (passTime) and returns what happened while you were away.
  syncClock(now = Date.now(), { budget = Infinity, quiet = false } = {}) {
    let lag = this.lagSeconds(now);
    // the device clock went back a long way: carry on from here instead of waiting for it
    if (lag < -600) { this.state.clock = { at: now, total: this.totalMinutes() }; return null; }
    if (lag <= 1e-6) return null;
    if (quiet || lag > QUIET_AFTER) return this.passTime(this.clockTarget(now));
    let spent = 0;
    while (lag > 1e-6 && spent < budget) {
      const dt = Math.min(lag, SIM_STEP, budget - spent);
      this.tick(dt);
      lag -= dt;
      spent += dt;
    }
    return null;
  }

  // Let the venue run unseen up to this game moment: the very same simulation, only quiet (nothing
  // is drawn and nothing pops up) and in coarser steps. Returns a log for the welcome-back card.
  passTime(toTotal) {
    const s = this.state, v = this.venue;
    const fromTotal = this.totalMinutes();
    if (toTotal <= fromTotal + 1e-6) return null;
    const log = {
      seconds: (toTotal - fromTotal) / REAL_RATE, minutes: toTotal - fromTotal, venue: v.name,
      cash0: s.cash, guests0: v.totals.guests, reviews0: v.totals.reviews, rating0: this.rating(),
      days: [], reveals: [], goals: [], built: [], levels: [], gus: [], visits: [], closedDays: 0,
    };
    const before = new Set(this.guests);
    const capture = (name, e) => {
      if (name === 'visitEnd') log.visits.push(e);
      else if (name === 'dayEnd') log.days.push(e);
      else if (name === 'reveal') log.reveals.push(e);
      else if (name === 'goal') log.goals.push(e);
      else if (name === 'built') log.built.push({ type: e.b.type, upgrade: e.upgrade });
      else if (name === 'masterLevel') log.levels.push({ name: e.master.name, craft: e.craft, level: e.master[e.craft] });
      else if (name === 'gusEnd' && e.result) log.gus.push({ name: e.program.name, stars: e.result.stars, guests: e.slot.participants.length });
    };
    bus.quietly(() => {
      const limit = fromTotal + AWAY_DAYS * 1440;
      if (toTotal > limit + 1440) {
        // a week has gone by: the team finishes that day, then closes up and only the calendar moves
        // on until the day you are back, which is played as usual
        const night = Math.ceil((limit - 180) / 1440) * 1440 + 180; // 03:00, when every venue is closed
        this.runUntil(night);
        const days = Math.floor((toTotal - this.totalMinutes()) / 1440);
        if (days > 0) {
          for (const other of s.venues) if (other !== v && other.visits) this.catchUpVisitVenue(other, this.totalMinutes());
          s.time.day += days;
          for (const venue of s.venues) if (venue.visits) venue.visits.simAt = this.totalMinutes();
          this.newDay(); log.closedDays = days;
        }
      }
      this.runUntil(toTotal);
    }, capture);
    // let the world and the interface catch up with what changed
    for (const g of before) if (!this.guests.includes(g)) bus.emit('guestGone', g);
    bus.emit('layout');
    bus.emit('schedule');
    log.cash = s.cash - log.cash0;
    log.guests = v.totals.guests - log.guests0;
    log.reviews = v.totals.reviews - log.reviews0;
    log.rating = this.rating();
    return log;
  }

  runUntil(total) {
    while (this.totalMinutes() < total - 1e-6) this.tick(Math.min(AWAY_STEP, (total - this.totalMinutes()) / REAL_RATE));
  }

  // Tests and debugging: make the clock jump ahead by this many game minutes.
  skipAhead(minutes) { this.state.clock.at -= (minutes / REAL_RATE) * 1000; }

  // Game minutes until the doors open next.
  untilOpen() {
    const d = this.hours.open * 60 - this.minute;
    return d >= 0 ? d : d + 1440;
  }

  tick(dtReal) {
    this.realTime += dtReal;
    const ph = this.phase();
    const rate = (this.showcase ? SHOWCASE[ph] : REAL_RATE) * this.clockScale;
    let gm = dtReal * rate;
    // advance in small steps so no event is skipped
    while (gm > 0) {
      const step = Math.min(gm, 1.5);
      this.advance(step);
      gm -= step;
    }
    this.updateAgents(dtReal, dtReal * rate);
    this.checkpointVisits();
  }

  advance(step) {
    const s = this.state, v = this.venue;
    const m0 = s.time.minute;
    let m1 = m0 + step;
    const open = this.hours.open * 60, close = this.hours.close * 60;
    const crossed = e => m0 < e && m1 >= e;
    if (m1 >= 1440) {
      m1 -= 1440;
      s.time.day += 1;
      s.time.minute = m1;
      this.visitClock();
      this.newDay();
      return;
    }
    s.time.minute = m1;
    if (crossed(open - 35)) this.prepDay();
    if (crossed(open)) { bus.emit('doorsOpen'); }
    if (crossed(close)) this.closeDoors();
    if (crossed(close + 48)) this.settleDay();
    const ph = this.phase(m1);
    if (ph === 'open') this.arrivals(step, m1);
    this.construction(step);
    this.cleaning(step, ph);
    this.visitClock();
    this.tickOtherVisits();
    this.gusClock(m0, m1);
  }

  newDay() {
    const v = this.venue;
    this.rng = new RNG((this.state.seed + this.state.time.day * 7919) >>> 0);
    for (const st of v.staff) st.sessionsToday = 0;
    bus.emit('newDay', { day: this.day });
  }

  prepDay() {
    const v = this.venue;
    if (v.candidatesDay !== this.day) this.refreshCandidates(false);
    this.ensureSchedule(true);
    v.marketing = v.marketing.filter(m => m.until >= this.day);
  }

  ensureSchedule(force = false) {
    if (!force && this.schedule.day === this.day) return;
    const v = this.venue;
    let keep = [];
    if (this.schedule.day === this.day) {
      // keep what is already planned when it still works, so times do not jump around
      const perProgram = {};
      for (const s of this.schedule.slots) {
        const p = v.programs.find(q => q.id === s.programId);
        const okRefs = p && this.facilities.has(s.saunaId) && v.staff.some(m => m.id === s.masterId);
        if (s.state !== 'planned') { keep.push(s); perProgram[s.programId] = (perProgram[s.programId] || 0) + 1; continue; }
        if (!okRefs || s.t < this.minute + 35) continue;
        if ((perProgram[s.programId] || 0) >= p.sessions) continue;
        perProgram[s.programId] = (perProgram[s.programId] || 0) + 1;
        keep.push(s);
      }
    }
    keep = this.keepVisitSlots(keep);
    const from = Math.max(this.minute, this.hours.open * 60 - 40);
    // on a venue's first day the first gus comes soon after opening, so a new player sees one early
    const res = buildSchedule(this.venue, from, keep, this.day === (v.openedDay || 1));
    this.schedule = { day: this.day, slots: res.slots, unscheduled: res.unscheduled };
    bus.emit('schedule');
  }

  // ————— arrivals & demand —————
  arrivalRate(m) {
    const v = this.venue, loc = this.loc, mk = v.offer.market;
    const h = Math.floor(m / 60);
    const dp = DAYPART[h] * LOC_DAYPART[loc.id](h);
    const dow = this.dow();
    const wk = dow >= 5 ? loc.weekend * mk.weekend : dow === 4 ? 1 + (loc.weekend - 1) * 0.5 : 1;
    const aw = 0.13 + 0.87 * Math.pow(v.awareness / 100, 0.85);
    const r = this.rating();
    const rep = r ? clamp(0.62 + (r - 3) * 0.33, 0.5, 1.4) : 0.9;
    const gusSoon = this.schedule.slots.some(s => s.state !== 'done' && s.t - m > 0 && s.t - m < 70) ? 1.3 : 1;
    const sign = v.buildings.some(b => b.type === 'sign' && b.built) ? 1.08 : 1;
    // a new place in town gets curious visitors for the first days
    const age = this.day - (v.openedDay || 1);
    const curiosity = age <= 0 ? 1.8 : age === 1 ? 1.4 : age === 2 ? 1.15 : 1;
    return (loc.footfall * mk.footfall / 60) * dp * wk * aw * rep * this.marketingBoost() * gusSoon * sign * curiosity;
  }

  marketingBoost() {
    let k = 1;
    for (const m of this.venue.marketing) if (m.until >= this.day) k *= MARKETING.find(x => x.id === m.id)?.boost || 1;
    return k;
  }

  standingScore(v = this.venue) {
    const r = this.rating(v);
    // a handful of reviews should not make you famous: trust grows with the number of reviews
    const trust = Math.min(1, v.reviews.length / 60);
    const rs = r ? clamp(((r - 2.5) / 2.3) * 100, 0, 100) * trust + 30 * (1 - trust) : 30;
    return 0.55 * v.awareness + 0.45 * rs;
  }

  standing(v = this.venue) {
    const sc = this.standingScore(v);
    let lvl = STANDINGS[0];
    for (const s of STANDINGS) if (sc >= s.min) lvl = s;
    return lvl;
  }

  rating(v = this.venue) {
    const rs = v.reviews.slice(0, 40);
    if (rs.length < 1) return null;
    return rs.reduce((t, r) => t + r.stars, 0) / rs.length;
  }

  lockers() {
    let n = 0;
    for (const b of this.venue.buildings) {
      if (!b.built) continue;
      const def = BUILDINGS[b.type];
      if (def.lockers) n += levelInfo(def, b.level).lockers;
    }
    return n;
  }

  guestsInside() { return this.guests.filter(g => g.locker).length; }

  wtp(motive) {
    const v = this.venue;
    const r = this.rating() || 3.6;
    let premium = 0;
    for (const b of v.buildings) if (b.built && ['hottub', 'lounge', 'panorama', 'smoke', 'floating', 'arena', 'icepool', 'cafe'].includes(b.type)) premium++;
    const quality = 0.9 + clamp(r - 3.6, -1, 1.2) * 0.13 + this.standing().level * 0.05 + Math.min(0.24, premium * 0.04) + (v.buildings.length > 6 ? 0.04 : 0);
    return 135 * this.loc.priceTolerance * v.offer.market.price * WTP_K[motive] * quality;
  }

  acceptChance(price, wtp) { return Math.exp(-0.55 * Math.pow(price / wtp, 2.2)); }

  // Estimated share of interested people who accept a price (for the price slider).
  priceOutlook(price) {
    const mix = this.loc.mix;
    let acc = 0;
    for (const [m, w] of Object.entries(mix)) acc += w * this.acceptChance(price, this.wtp(m));
    return acc;
  }

  sampleMotive() {
    const v = this.venue, mix = { ...this.loc.mix };
    mix[v.offer.market.tilt] += 0.07;
    for (const m of v.marketing) {
      const t = MARKETING.find(x => x.id === m.id)?.tilt;
      if (t && m.until >= this.day) mix[t] += 0.12;
    }
    return this.rng.weighted(mix);
  }

  arrivals(step, m) {
    this.arrivalAcc += this.arrivalRate(m) * step;
    while (this.arrivalAcc >= 1) {
      this.arrivalAcc -= 1;
      const motive = this.sampleMotive();
      const wtp = this.wtp(motive) * (1 + 0.16 * this.rng.gauss());
      if (this.rng.next() > this.acceptChance(this.venue.price, Math.max(30, wtp))) { this.venue.today.tooPricey++; continue; }
      if (this.guests.length >= MAX_GUESTS) { this.venue.today.turned++; continue; }
      this.spawnGuest(motive, wtp);
    }
  }

  // When a saved game opens mid-day, put a natural number of guests in the park right away. On an
  // opening day (`paid`) they are new guests who have just bought their tickets.
  warmStart({ paid = false } = {}) {
    if (this.phase() !== 'open' || this.guests.length) return;
    // about as many as arrive during an average visit
    const expected = Math.min(this.lockers() * 0.7, this.arrivalRate(this.minute) * 90);
    const groupInside = (this.venue.visits?.bookings || []).filter(b => b.stage === 'running').reduce((sum, b) => sum + b.members.filter(m => m.checkedIn && !m.done).length, 0);
    const n = Math.max(0, Math.round(expected * this.rng.range(0.7, 1)) - groupInside);
    const facs = [...this.facilities.values()].filter(f => f.kind !== 'reception');
    for (let i = 0; i < n && facs.length; i++) {
      const motive = this.sampleMotive();
      const g = this.spawnGuest(motive, this.wtp(motive));
      const f = facs[Math.floor(this.rng.next() * facs.length)];
      const a = this.rng.next() * Math.PI * 2, r = this.rng.range(1.5, 4);
      const id = this.nav.nearestWalkable(f.approach[0] + Math.cos(a) * r, f.approach[1] + Math.sin(a) * r);
      if (id < 0) { g.mode = 'gone'; continue; }
      [g.x, g.z] = this.nav.center(id);
      g.y = this.groundAt(g.x, g.z);
      g.locker = true; g.robe = true; g.lockerAt = this.reception()?.id;
      if (paid) this.pay(g, this.venue.price, 'entry', this.reception());
      g.round = this.rng.int(0, Math.max(0, g.rounds - 1));
      g.phaseNeed = this.rng.pick(['heat', 'cool', 'rest']);
      g.thought = null;
      this.decide(g);
    }
  }

  // ————— guests —————
  spawnGuest(motive, wtp, overrides = {}) {
    const rng = this.rng;
    const look = guestLook(rng);
    const rr = MOTIVE_ROUNDS[motive];
    const g = {
      id: uid('g'), name: guestName(rng), age: rng.int(19, 74), look, motive, wtp,
      rounds: rng.int(rr[0], rr[1]), round: 0, phaseNeed: 'heat',
      treat: rng.chance(TREAT_CHANCE[motive]), treated: false,
      patience: motive === 'routine' ? rng.range(5, 9) : rng.range(8, 15),
      sat: 54, notes: [], spent: 0, paid: 0,
      mode: 'walk', x: this.site.spawn.x, z: this.site.spawn.z, y: 0, ry: Math.PI, phase: rng.next() * 10,
      path: null, pi: 0, dest: null, fac: null, slot: -1, timer: 0, wait: 0, robe: false, pose: 'walk',
      locker: false, wantsGus: rng.chance(gusInterestBase(motive)), gusPlan: null, gusDone: 0,
      thought: null, thoughtT: 0, arrivedMin: this.totalMinutes(), steaming: 0, leaving: false, speedK: rng.range(0.9, 1.12),
    };
    Object.assign(g, overrides);
    // walk in along the approach path, then to the reception
    const rec = this.reception();
    const rt = rec ? this.nav.route(this.site.entry.x, this.site.entry.z, rec.approach[0], rec.approach[1]) : null;
    g.path = [...this.site.arrival, ...(rt || [])];
    g.pi = 0;
    g.dest = { fac: rec, purpose: 'checkin' };
    g.mode = 'walk';
    if (rng.chance(0.35)) this.think(g, rng.pick(THOUGHTS.arrive));
    this.guests.push(g);
    bus.emit('guestSpawn', g);
    return g;
  }

  reception() {
    for (const f of this.facilities.values()) if (f.kind === 'reception') return f;
    return null;
  }

  totalMinutes() { return this.state.time.day * 1440 + this.state.time.minute; }

  think(g, text) { g.thought = text; g.thoughtT = 3.5; }

  // Notes explain a visit in words. Only complaints change satisfaction directly;
  // the good parts are already counted when an activity finishes.
  note(g, key, w, ctx = {}) {
    g.notes.push({ key, w, ctx });
    if (w < 0) g.sat += w;
  }

  walkTo(g, fac, purpose, point) {
    const p = point || fac.approach;
    const route = this.nav.route(g.x, g.z, p[0], p[1]);
    if (!route) {
      // unreachable: teleport-safe fallback
      g.path = [[g.x, g.z], p];
    } else g.path = route;
    g.pi = 0;
    g.mode = 'walk';
    g.dest = { fac, purpose };
  }

  updateAgents(dt, gm) {
    this.updateReceptions(gm);
    this.goalTimer = (this.goalTimer || 0) + dt;
    if (this.goalTimer > 4) { this.goalTimer = 0; this.checkGoals(); }
    for (let i = this.guests.length - 1; i >= 0; i--) {
      const g = this.guests[i];
      this.updateGuest(g, dt, gm);
      if (g.mode === 'gone') { this.guests.splice(i, 1); bus.emit('guestGone', g); }
    }
    for (const a of this.staffAgents.values()) this.updateStaff(a, dt, gm);
  }

  moveAlong(g, dt, speed) {
    if (!g.path || g.pi >= g.path.length) return true;
    let remaining = speed * dt;
    while (remaining > 0 && g.pi < g.path.length) {
      const [tx, tz] = g.path[g.pi];
      const dx = tx - g.x, dz = tz - g.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.001) { g.pi++; continue; }
      g.ry = Math.atan2(dx, dz);
      if (d <= remaining) { g.x = tx; g.z = tz; remaining -= d; g.pi++; }
      else { g.x += (dx / d) * remaining; g.z += (dz / d) * remaining; remaining = 0; }
    }
    return g.pi >= g.path.length;
  }

  updateGuest(g, dt, gm) {
    g.thoughtT -= dt;
    if (g.steaming > 0) g.steaming -= dt;
    switch (g.mode) {
      case 'walk': {
        const run = g.dest?.purpose === 'cool' && g.round > 0 && g.motive !== 'rest';
        g.pose = run ? 'run' : 'walk';
        g.phase += dt * (run ? 11 : 7.5);
        const arrived = this.moveAlong(g, dt, WALK * g.speedK * (run ? 1.45 : 1));
        g.y = this.groundAt(g.x, g.z);
        if (arrived) this.arrive(g);
        break;
      }
      case 'queue': {
        g.pose = 'stand';
        g.wait += gm;
        const f = g.fac;
        // shuffle along the line
        const qi = f.queue.indexOf(g);
        if (qi >= 0) {
          const qp = this.queueSpot(f, qi);
          const d = dist(g.x, g.z, qp[0], qp[1]);
          if (d > 0.05) {
            g.pose = 'walk'; g.phase += dt * 7;
            const k = Math.min(1, (WALK * dt) / d);
            g.ry = Math.atan2(qp[0] - g.x, qp[1] - g.z);
            g.x += (qp[0] - g.x) * k; g.z += (qp[1] - g.z) * k;
          } else g.ry = Math.atan2(f.door[0] - g.x, f.door[1] - g.z);
        }
        g.y = this.groundAt(g.x, g.z);
        if (g.dest?.purpose === 'gus') {
          // gus guests wait until boarding, unless it got cancelled
          const slot = this.schedule.slots.find(s => s.id === g.gusPlan);
          if (!slot || slot.state === 'done') { this.leaveQueue(g); g.gusPlan = null; this.decide(g); }
          break;
        }
        if (g.wait > g.patience * (g.dest?.purpose === 'checkin' ? 2.2 : 1)) {
          // give up
          this.leaveQueue(g);
          if (g.dest.purpose === 'checkin') { this.think(g, 'Forget it, too long.'); this.venue.today.turned++; this.exitVenue(g, false); }
          else {
            this.note(g, g.dest.purpose === 'heat' ? 'queue_sauna' : g.dest.purpose === 'cool' ? 'queue_cool' : 'crowded', -5);
            this.think(g, pickT(this.rng, THOUGHTS.queue));
            this.advanceNeed(g);
            this.decide(g);
          }
        }
        break;
      }
      case 'inside': {
        g.pose = 'hidden';
        g.timer -= gm;
        if (g.timer <= 0 && !(g.dest?.purpose === 'gus')) this.finishActivity(g);
        break;
      }
      case 'slotWalk': {
        g.pose = 'walk'; g.phase += dt * 7.5;
        const arrived = this.moveAlong(g, dt, WALK * 0.95);
        g.y = g.deck != null ? g.deck : this.groundAt(g.x, g.z);
        if (arrived) this.startSlot(g);
        break;
      }
      case 'use': {
        g.timer -= gm;
        g.phase += dt * 3;
        if (g.timer <= 0) this.finishActivity(g);
        break;
      }
      case 'jump': {
        g.jt += dt / 0.85;
        const t = Math.min(1, g.jt);
        g.x = g.jx0 + (g.jx1 - g.jx0) * t;
        g.z = g.jz0 + (g.jz1 - g.jz0) * t;
        g.y = g.jy0 + (g.jy1 - g.jy0) * t + Math.sin(t * Math.PI) * 1.6;
        g.pose = 'ball';
        if (t >= 1) {
          bus.emit('fx', { type: 'splash', x: g.x, y: this.site.waterLevel, z: g.z });
          g.mode = 'use';
          g.pose = 'swim';
          g.inWater = true;
          g.seatY = this.site.waterLevel;
          g.y = 0;
          this.think(g, pickT(this.rng, THOUGHTS.cold));
        }
        break;
      }
      case 'climb': {
        g.jt += dt / 0.6;
        const t = Math.min(1, g.jt);
        g.x = g.jx0 + (g.jx1 - g.jx0) * t;
        g.z = g.jz0 + (g.jz1 - g.jz0) * t;
        g.y = g.jy0 + (g.jy1 - g.jy0) * t + Math.sin(t * Math.PI) * 0.4;
        g.pose = 'walk';
        if (t >= 1) {
          g.inWater = false;
          g.mode = 'slotWalk';
          g.deck = g.jy1;
          const f = g.fac;
          g.path = [f.door];
          g.pi = 0;
          g.afterSlot = 'done';
        }
        break;
      }
      case 'exit': {
        g.pose = 'walk'; g.phase += dt * 7;
        const done = this.moveAlong(g, dt, WALK * g.speedK);
        g.y = this.groundAt(g.x, g.z);
        if (done) g.mode = 'gone';
        break;
      }
      default: break;
    }
    if (g.mode === 'use' && g.pose === 'swim') g.phase += dt * 2;
  }

  groundAt(x, z) {
    // walking on jetties/gangways is handled by deck heights
    return Math.max(this.site.height(x, z), this.site.waterLevel + 0.3);
  }

  queueSpot(f, i) {
    const b = f.b, def = BUILDINGS[b.type];
    const [ax, az] = f.approach;
    const out = b.access ? [ax - b.x, az - b.z] : [Math.sin(b.rot), Math.cos(b.rot)];
    const L = Math.hypot(out[0], out[1]) || 1;
    const ox = out[0] / L, oz = out[1] / L;
    const side = (i % 2 ? 1 : -1) * 0.25;
    return [ax + ox * (0.7 + i * 0.75) - oz * side, az + oz * (0.7 + i * 0.75) + ox * side];
  }

  leaveQueue(g) {
    const f = g.fac;
    if (f) { const i = f.queue.indexOf(g); if (i >= 0) f.queue.splice(i, 1); }
    g.wait = 0;
  }

  // Called when a guest reaches a facility's approach point.
  arrive(g) {
    const d = g.dest;
    if (!d) { this.decide(g); return; }
    const f = d.fac && this.facilities.get(d.fac.id);
    if (d.purpose === 'exit') { this.exitVenue(g, true); return; }
    if (!f) { this.decide(g); return; }
    g.fac = f;
    if (d.purpose === 'checkin') {
      f.queue.push(g); g.mode = 'queue'; g.wait = 0; this.serveReception(f); return;
    }
    if (d.purpose === 'checkout') { this.enterInside(g, f, 3.5); return; }
    if (d.purpose === 'gus') {
      const slot = this.schedule.slots.find(s => s.id === g.gusPlan);
      if (!slot || slot.state === 'done' || slot.state === 'running' && slot.t + 3 < this.minute) {
        this.note(g, 'gus_full', -3); g.gusPlan = null; this.decide(g); return;
      }
      if (slot.state === 'boarding' || slot.state === 'running') { this.boardOne(slot, f, g); return; }
      f.queue.push(g); g.mode = 'queue'; g.wait = 0;
      return;
    }
    if (f.visible) {
      const free = f.slots.indexOf(null);
      if (free >= 0) { this.takeSlot(g, f, free); return; }
    } else if (!f.closed && f.inside.size < f.cap) {
      this.enterInside(g, f, this.activityMinutes(g, f, d.purpose));
      return;
    }
    if (f.closed && d.purpose === 'heat') { this.decide(g); return; }
    if (f.queue.length >= 5) {
      this.note(g, d.purpose === 'cool' ? 'queue_cool' : d.purpose === 'heat' ? 'queue_sauna' : 'crowded', -3);
      this.advanceNeed(g); this.decide(g); return;
    }
    f.queue.push(g); g.mode = 'queue'; g.wait = 0;
  }

  activityMinutes(g, f, purpose) {
    const r = this.rng;
    // a real visit: 10 to 14 minutes of heat, a proper cool-down and a long rest between rounds
    if (purpose === 'heat') return r.range(10, 14);
    if (purpose === 'changing') return 4;
    const base = (f.def.duration || 6) * (purpose === 'rest' ? 1.5 : purpose === 'cool' ? 1.4 : 1);
    return base * r.range(0.7, 1.05) * (g.motive === 'rest' && purpose === 'rest' ? 1.3 : 1) * (g.motive === 'routine' ? 0.8 : 1);
  }

  enterInside(g, f, minutes) {
    this.leaveQueue(g);
    f.inside.add(g);
    g.fac = f;
    g.mode = 'inside';
    g.timer = minutes;
    g.pose = 'hidden';
    g.x = f.door[0]; g.z = f.door[1];
    if (f.kind === 'sauna' && f.inside.size > f.cap * 0.85 && g.dest.purpose === 'heat') this.note(g, 'crowded', -2);
  }

  takeSlot(g, f, i) {
    this.leaveQueue(g);
    f.slots[i] = g;
    g.fac = f; g.slot = i;
    const s = f.def.slots[i];
    const b = f.b;
    const [sx, sz] = toWorld(s.x, s.z, b.x, b.z, b.rot);
    if (f.swim) {
      // walk out to the jump point, then jump in
      g.deck = f.deckY;
      g.path = [f.floatDip ? f.door : f.door, f.jump];
      if (f.floatDip) g.path = [f.door, f.jump];
      g.pi = 0;
      g.mode = 'slotWalk';
      g.afterSlot = 'jump';
      g.swimTarget = [sx, sz];
      return;
    }
    g.deck = null;
    g.path = [[sx, sz]];
    g.pi = 0;
    g.mode = 'slotWalk';
    g.afterSlot = 'use';
    g.slotPos = [sx, sz];
  }

  startSlot(g) {
    const f = g.fac;
    if (g.afterSlot === 'done') { g.deck = null; this.finishActivity(g, true); return; }
    if (g.afterSlot === 'jump') {
      g.mode = 'jump'; g.jt = 0;
      g.jx0 = g.x; g.jz0 = g.z; g.jy0 = g.y;
      g.jx1 = g.swimTarget[0]; g.jz1 = g.swimTarget[1]; g.jy1 = this.site.waterLevel - 0.3;
      g.timer = this.activityMinutes(g, f, 'cool');
      return;
    }
    const s = f.def.slots[g.slot];
    const b = f.b;
    g.pose = s.pose;
    if (s.face === 'center') g.ry = Math.atan2(b.x - g.x, b.z - g.z);
    else if (s.face === 'back') g.ry = b.rot + Math.PI;
    else if (s.face === 'left') g.ry = b.rot - Math.PI / 2;
    else if (s.face === 'right') g.ry = b.rot + Math.PI / 2;
    else g.ry = b.rot;
    if (s.pose === 'lie' && s.face === 'front') g.ry = b.rot + Math.PI;
    const base = this.site.height(b.x, b.z);
    g.y = base;
    g.seatY = s.pose === 'sit' ? (b.type === 'firepit' ? 0.42 : b.type === 'cafe' ? 0.48 : 0.47) : s.pose === 'lie' ? (b.type === 'hammock' ? 0.85 : b.type === 'lounge' ? 0.72 : 0.68) : s.pose === 'tub' ? (b.type === 'icepool' ? 0.5 : b.type === 'hottub' ? 0.86 : 0.82) : 0;
    if (b.type === 'lounge' || b.type === 'deck') g.seatY += 0.22;
    g.mode = 'use';
    g.timer = this.activityMinutes(g, f, g.dest.purpose);
    f.usedToday++;
    if (g.dest.purpose === 'treat') this.buy(g, f);
    if (f.kind === 'cool' && s.pose === 'stand') bus.emit('fx', { type: 'shower', x: g.x, y: g.y + 2.2, z: g.z });
    if (g.dest.purpose === 'cool') this.think(g, pickT(this.rng, THOUGHTS.cold));
    else if (g.dest.purpose === 'rest' && this.rng.chance(0.4)) this.think(g, pickT(this.rng, THOUGHTS.rest));
  }

  release(g, keepNeed = false) {
    const f = g.fac;
    if (f) {
      f.inside.delete(g);
      if (f.slots && g.slot >= 0 && f.slots[g.slot] === g) f.slots[g.slot] = null;
      const qi = f.queue.indexOf(g);
      if (qi >= 0) f.queue.splice(qi, 1);
      this.pullQueue(f);
    }
    g.slot = -1;
    g.inWater = false;
    if (keepNeed) { g.fac = null; if (g.mode !== 'exit' && g.mode !== 'gone') this.decide(g); }
  }

  pullQueue(f) {
    if (!f || f.kind === 'reception') return;
    if (f.closed) return;
    while (f.queue.length) {
      const g = f.queue[0];
      if (g.dest?.purpose === 'gus') break;
      if (f.visible) {
        const free = f.slots.indexOf(null);
        if (free < 0) break;
        f.queue.shift();
        g.wait > g.patience && this.note(g, 'crowded', -Math.min(6, (g.wait - g.patience) / 2));
        this.takeSlot(g, f, free);
      } else {
        if (f.inside.size >= f.cap) break;
        f.queue.shift();
        this.enterInside(g, f, this.activityMinutes(g, f, g.dest.purpose));
      }
    }
  }

  finishActivity(g, fromJetty = false) {
    const f = g.fac;
    const purpose = g.dest?.purpose;
    if (f && f.swim && !fromJetty && g.mode === 'use') {
      // climb back onto the jetty / raft
      if (f.slots[g.slot] === g) f.slots[g.slot] = null;
      g.mode = 'climb'; g.jt = 0;
      g.jx0 = g.x; g.jz0 = g.z; g.jy0 = this.site.waterLevel - 0.3;
      g.jx1 = f.jump[0]; g.jz1 = f.jump[1]; g.jy1 = f.deckY;
      g.slot = -1;
      this.pullQueue(f);
      this.score(g, f, purpose);
      return;
    }
    if (!fromJetty) this.score(g, f, purpose);
    this.release(g);
    if (purpose === 'changing' || purpose === 'checkin') {
      g.robe = true; bus.emit('robe', g);
      this.inviteNewcomer(g);
      this.decide(g);
      return;
    }
    if (purpose === 'checkout') { this.exitVenue(g, true); return; }
    if (purpose === 'heat') { g.steaming = 6; bus.emit('fx', { type: 'steamOut', g }); }
    this.advanceNeed(g, purpose);
    this.decide(g);
  }

  // satisfaction from a finished activity
  score(g, f, purpose) {
    if (!f) return;
    this.recordVisitActivity(g, purpose);
    const q = f.quality * (f.fit?.[g.motive] || 1);
    const name = f.def.name;
    g.used = g.used || {};
    // how each part of a visit felt today, so the day summary can point at the weakest one
    if (purpose === 'heat' || purpose === 'cool' || purpose === 'rest') {
      const uq = (this.venue.today.useQ ||= {}), e = (uq[purpose + ':' + f.b.type] ||= [0, 0]);
      e[0] += q; e[1]++;
    }
    const repeat = g.used[f.b.type] ? 0.5 : 1;
    g.used[f.b.type] = (g.used[f.b.type] || 0) + 1;
    const gain = (k, cap) => { g.sat += clamp((q - 0.72) * k, -3, cap) * repeat; };
    if (purpose === 'heat') {
      gain(12, 7);
      if (q > 1.12) this.note(g, 'sauna', 2, { f: name });
      if (this.rng.chance(0.3)) this.think(g, pickT(this.rng, THOUGHTS.hot));
    } else if (purpose === 'cool') {
      gain(12, 7);
      if (f.swim) this.note(g, 'natural_dip', 5);
      else if (q > 1) this.note(g, 'cool', 2);
    } else if (purpose === 'rest') {
      gain(11, 6);
      if (['firepit', 'hottub', 'cafe'].includes(f.b.type) && g.motive === 'social') this.note(g, 'social', 3, { f: name });
      else if (['lounge', 'hottub'].includes(f.b.type) && g.motive === 'premium') this.note(g, 'premium', 3, { f: name });
      else if (q > 1) this.note(g, 'rest', 2, { f: name });
    } else if (purpose === 'treat') {
      gain(10, 4); g.sat += 1;
      if (q > 1.05) this.note(g, 'treat', 2);
    }
    if (g.finishBonus && (purpose === 'cool' || purpose === 'rest' || purpose === 'treat')) { g.sat += g.finishBonus; g.finishBonus = 0; }
  }

  advanceNeed(g, done) {
    const p = done || g.phaseNeed;
    if (p === 'heat' || p === 'gus') g.phaseNeed = 'cool';
    else if (p === 'cool') g.phaseNeed = 'rest';
    else if (p === 'rest') {
      g.round++;
      g.phaseNeed = g.treat && !g.treated && g.round >= g.rounds - 1 ? 'treat' : 'heat';
    } else if (p === 'treat') { g.treated = true; g.phaseNeed = 'heat'; }
    if (g.round >= g.rounds && !(g.treat && !g.treated)) g.leaving = true;
  }

  // Pick the next thing to do and walk there.
  decide(g) {
    if (g.mode === 'exit' || g.mode === 'gone') return;
    const ph = this.phase();
    if (ph !== 'open' && ph !== 'prep') g.leaving = true;
    this.planVisitGus(g);
    if (g.gusPlan && !g.leaving) {
      const slot = this.schedule.slots.find(s => s.id === g.gusPlan);
      const f = slot && this.facilities.get(slot.saunaId);
      if (slot && f && (slot.state === 'announced' || slot.state === 'planned' || slot.state === 'boarding')) {
        this.walkTo(g, f, 'gus');
        if (this.rng.chance(0.4)) this.think(g, pickT(this.rng, THOUGHTS.gusSoon));
        return;
      }
      g.gusPlan = null;
    }
    if (g.leaving) { this.goCheckout(g); return; }
    // a finish prescribed by a gus
    if (g.nextFinish) {
      const types = g.nextFinish;
      g.nextFinish = null;
      const f = this.pickFacility(g, g.phaseNeed, types);
      if (f) { this.walkTo(g, f, g.phaseNeed); return; }
    }
    const need = g.phaseNeed;
    const f = this.pickFacility(g, need);
    if (!f) {
      if (need === 'cool') { this.note(g, 'no_cool', -9); this.think(g, pickT(this.rng, THOUGHTS.noCool)); }
      if (need === 'rest') { this.note(g, 'no_rest', -5); }
      if (need === 'heat') { g.sat -= 3; }
      if (need === 'treat') { g.treated = true; }
      this.advanceNeed(g, need);
      if (need === 'heat' && !this.hasAny('sauna')) g.leaving = true;
      // avoid an endless loop if nothing exists at all
      g.skips = (g.skips || 0) + 1;
      if (g.skips > 6) g.leaving = true;
      this.decide(g);
      return;
    }
    g.skips = 0;
    this.walkTo(g, f, need);
  }

  hasAny(kind) { for (const f of this.facilities.values()) if (f.kind === kind) return true; return false; }

  pickFacility(g, need, onlyTypes = null) {
    const kinds = { heat: ['sauna'], cool: ['cool'], rest: ['rest'], treat: ['shop'] }[need];
    if (!kinds) return null;
    let best = null, bestS = 0;
    for (const f of this.facilities.values()) {
      if (!kinds.includes(f.kind)) continue;
      if (onlyTypes && !onlyTypes.includes(f.b.type)) continue;
      if (f.kind === 'sauna' && f.closed) continue;
      const busy = f.visible ? f.slots.indexOf(null) < 0 : f.inside.size >= f.cap;
      const avail = !busy ? 1 : f.queue.length < 2 ? 0.4 : f.queue.length < 4 ? 0.15 : 0.03;
      const d = dist(g.x, g.z, f.approach[0], f.approach[1]);
      const s = (f.fit?.[g.motive] || 1) * f.quality * avail / (1 + d / 22) * this.rng.range(0.75, 1.25);
      if (s > bestS) { bestS = s; best = f; }
    }
    return best;
  }

  goCheckout(g) {
    const rec = this.lockerHome(g);
    if (!rec) { this.exitVenue(g, true); return; }
    this.walkTo(g, rec, 'checkout');
  }

  lockerHome(g) { return (g.lockerAt && this.facilities.get(g.lockerAt)) || this.reception(); }

  // ————— reception —————
  serveReception(f) {
    if (f.serving) return;
    const g = f.queue[0];
    if (!g) return;
    f.serving = g;
    const hosts = this.venue.staff.filter(s => s.role === 'host').length;
    const speed = hosts ? 0.5 : 1;
    g.checkinTimer = (1.8 * speed) * this.rng.range(0.8, 1.2);
  }

  updateReceptions(gm) {
    for (const f of this.facilities.values()) {
      if (f.kind !== 'reception') continue;
      if (!f.serving) { if (f.queue.length) this.serveReception(f); continue; }
      const g = f.serving;
      if (!this.guests.includes(g) || g.mode !== 'queue') { f.serving = null; continue; }
      g.checkinTimer -= gm;
      if (g.checkinTimer > 0) continue;
      f.serving = null;
      this.leaveQueue(g);
      if (g.wait > 6) this.note(g, 'queue_entry', -Math.min(8, (g.wait - 6) * 0.8));
      // lockers?
      if (this.guestsInside() >= this.lockers()) {
        this.venue.today.turned++;
        this.venue.totals.turnedAway++;
        this.think(g, 'Full?! Oh no.');
        this.venue.awareness = Math.max(0, this.venue.awareness - 0.08);
        bus.emit('turnedAway', g);
        this.exitVenue(g, false);
        this.serveReception(f);
        continue;
      }
      g.locker = true;
      this.pay(g, this.visitMember(g)?.b.entryPrice ?? this.venue.price, 'entry', f);
      // change at the reception, or at a changing house if there is one with room
      const ch = [...this.facilities.values()].find(x => x.kind === 'changing');
      g.dest = { fac: f, purpose: 'changing' };
      if (ch && this.rng.chance(0.6)) { g.lockerAt = ch.id; this.walkTo(g, ch, 'changing'); }
      else { g.lockerAt = f.id; this.enterInside(g, f, 3); g.dest.purpose = 'changing'; }
      this.serveReception(f);
    }
  }

  pay(g, amount, kind, f) {
    const member = this.visitMember(g);
    if (kind === 'entry' && member?.m.checkedIn) return;
    if (amount <= 0 && !(kind === 'entry' && member)) return;
    amount = Math.max(0, amount);
    if (kind === 'entry' && member) { member.m.checkedIn = true; member.m.ticket = amount; }
    const v = this.venue;
    this.state.cash += amount;
    g.paid += amount;
    if (kind === 'entry') { v.today.entry += amount; v.today.guests++; v.totals.guests++; this.state.lifetime.guests++; }
    else if (kind === 'gus') v.today.gus += amount;
    else if (kind === 'shop') v.today.shop += amount;
    v.totals.revenue += amount;
    this.state.lifetime.revenue += amount;
    const pos = f ? f.door : [g.x, g.z];
    bus.emit('money', { amount, x: pos[0], y: this.site.height(pos[0], pos[1]) + 2.6, z: pos[1], kind });
  }

  spend(amount, kind) {
    this.state.cash -= amount;
    const t = this.venue.today;
    if (kind === 'materials') t.materials += amount;
    else if (kind === 'cogs') t.cogs += amount;
    else t.other += amount;
  }

  buy(g, f) {
    const info = levelInfo(f.def, f.b.level);
    const k = { premium: 1.35, social: 1.15, rest: 1, ritual: 0.9, routine: 0.85 }[g.motive];
    const amount = Math.round(info.spend * k * this.rng.range(0.7, 1.3));
    this.pay(g, amount, 'shop', f);
    this.spend(Math.round(amount * (1 - f.def.margin)), 'cogs');
    if (this.rng.chance(0.5)) this.think(g, pickT(this.rng, THOUGHTS.treat));
  }

  exitVenue(g, finished) {
    this.release(g);
    if (g.locker && finished) this.leaveReview(g);
    this.finishVisitMember(g);
    g.locker = false;
    g.robe = false;
    bus.emit('robe', g);
    const rt = this.nav.route(g.x, g.z, this.site.entry.x, this.site.entry.z) || [];
    g.path = [...rt, ...this.site.arrival.slice().reverse()];
    g.pi = 0;
    g.mode = 'exit';
  }

  leaveReview(g) {
    const v = this.venue;
    const atmo = atmosphere(v);
    g.sat += Math.min(8, atmo / 5) - 2;
    if (Object.keys(g.used || {}).length >= 4) g.sat += 3;
    if (atmo > 28) this.note(g, 'atmosphere', 3);
    if (v.clean < 62) this.note(g, 'dirty', -(62 - v.clean) / 4);
    else if (v.clean > 92 && this.rng.chance(0.3)) this.note(g, 'clean', 1);
    const ticketPrice = this.visitMember(g)?.b.entryPrice ?? v.price;
    const ratio = ticketPrice / Math.max(30, g.wtp);
    if (ratio > 1.05) this.note(g, 'pricey', -Math.min(18, (ratio - 1) * 30), { price: fmtMoney(ticketPrice) });
    else if (ratio < 0.78) this.note(g, 'value', 4);
    if (g.wantsGus && !g.gusDone && saunasOf(v).length && (g.motive === 'ritual' || g.motive === 'premium')) this.note(g, 'no_gus', -3);
    if (g.round < 1 && g.notes.length < 2) this.note(g, 'bored', -3);
    g.sat = clamp(g.sat, 0, 100);
    const stars = starsFor(g.sat);
    this.finishVisitMember(g, stars);
    v.today.stars.push(stars);
    for (const n of g.notes) v.today.notes[n.key] = (v.today.notes[n.key] || 0) + (n.w > 0 ? 1 : 1);
    // word of mouth
    const dAw = { 1: -0.3, 2: -0.12, 3: 0.02, 4: 0.13, 5: 0.24 }[stars];
    v.awareness = clamp(v.awareness + (dAw > 0 ? dAw * Math.pow(Math.max(0, 1 - v.awareness / 110), 2) * 1.6 : dAw), 0, 100);
    this.think(g, stars >= 4 ? pickT(this.rng, THOUGHTS.happyLeave) : stars <= 2 ? pickT(this.rng, THOUGHTS.sadLeave) : null);
    bus.emit('fx', { type: 'stars', x: g.x, z: g.z, stars });
    const chance = stars === 5 || stars === 1 ? 0.5 : 0.32;
    if (!this.rng.chance(chance)) return;
    const rv = writeReview(g, this.rng, { w: this.loc.waterWord, price: fmtMoney(v.price) });
    const review = { id: uid('r'), name: g.name, age: g.age, motive: g.motive, stars: rv.stars, text: rv.text, tags: rv.tags, day: this.day, minute: Math.floor(this.minute), look: g.look };
    v.reviews.unshift(review);
    if (v.reviews.length > 120) v.reviews.length = 120;
    v.totals.reviews++;
    bus.emit('review', review);
  }

  // ————— gus sessions —————
  gusClock(m0, m1) {
    if (this.schedule.day !== this.day) return;
    for (const slot of this.schedule.slots) {
      const crossed = e => m0 < e && m1 >= e;
      if (slot.state === 'planned' && m1 >= slot.t - 32 && m1 < slot.t) this.announce(slot);
      if ((slot.state === 'announced' || slot.state === 'planned') && m1 >= slot.t - 6) this.board(slot);
      if (slot.state === 'boarding' && m1 >= slot.t) this.startGus(slot);
      if (slot.state === 'running' && m1 >= slot.t + slot.room) this.endGus(slot);
      void crossed;
    }
  }

  slotProgram(slot) { return this.venue.programs.find(p => p.id === slot.programId); }

  invite(g, slot, p) {
    if (g.visitId) return false; // group guests follow their agreed itinerary
    const want = gusInterest(g.motive, p) * (g.wantsGus ? 1 : 0.45) * (g.gusDone ? 0.35 : 1);
    if (!this.rng.chance(want)) return false;
    g.gusPlan = slot.id;
    return true;
  }

  // Newcomers read the board at the door: a gus announced before they came still tempts them.
  inviteNewcomer(g) {
    if (g.gusPlan || g.leaving || this.schedule.day !== this.day) return;
    const slot = this.schedule.slots.find(s => s.state === 'announced');
    const p = slot && this.slotProgram(slot);
    if (p) this.invite(g, slot, p);
  }

  announce(slot) {
    const p = this.slotProgram(slot);
    const f = this.facilities.get(slot.saunaId);
    if (!p || !f) { slot.state = 'done'; slot.cancelled = true; return; }
    slot.state = 'announced';
    bus.emit('gusAnnounce', { slot, program: p, fac: f });
    // invite guests
    for (const g of this.guests) {
      if (!g.locker || g.leaving || g.gusPlan || g.mode === 'exit') continue;
      if (this.invite(g, slot, p)) {
        // resting guests get up for it
        if (g.mode === 'use' && g.dest?.purpose === 'rest' && g.timer > 3) g.timer = Math.min(g.timer, 3);
      }
    }
    // master walks over
    const a = this.staffAgents.get(slot.masterId);
    if (a) { a.task = { slot, fac: f }; this.staffWalk(a, f.approach); }
  }

  board(slot) {
    const f = this.facilities.get(slot.saunaId);
    const p = this.slotProgram(slot);
    if (!f || !p) { slot.state = 'done'; slot.cancelled = true; return; }
    if (slot.state === 'planned') this.announce(slot);
    slot.state = 'boarding';
    f.closed = true;
    f.gus = slot;
    slot.participants = [];
    // people already sweating stay for the gus
    for (const g of f.inside) { this.recordVisitBoarding(g, slot); slot.participants.push(g); g.dest = { fac: f, purpose: 'gus' }; g.gusPlan = slot.id; g.timer = 999; }
    const waiting = f.queue.filter(g => g.dest?.purpose === 'gus');
    for (const g of waiting) this.boardOne(slot, f, g);
    // regular queue gives up on the sauna
    for (const g of f.queue.slice()) if (g.dest?.purpose !== 'gus') { this.leaveQueue(g); this.decide(g); }
  }

  boardOne(slot, f, g) {
    const p = this.slotProgram(slot);
    if (slot.participants.length >= f.cap) {
      this.leaveQueue(g);
      this.note(g, 'gus_full', -5);
      this.think(g, 'The gus is full…');
      g.gusPlan = null;
      this.decide(g);
      return;
    }
    this.leaveQueue(g);
    slot.participants.push(g);
    f.inside.add(g);
    g.fac = f;
    g.mode = 'inside';
    g.pose = 'hidden';
    g.timer = 999;
    g.dest = { fac: f, purpose: 'gus' };
    const previouslyBoarded = this.recordVisitBoarding(g, slot);
    if (p.supplement > 0 && !previouslyBoarded) this.pay(g, p.supplement, 'gus', f);
  }

  startGus(slot) {
    const p = this.slotProgram(slot);
    const f = this.facilities.get(slot.saunaId);
    if (!p || !f) { slot.state = 'done'; return; }
    slot.state = 'running';
    const cost = materialCost(preview(p).cost,f.b);
    const visit = this.visitForSlot(slot);
    if (!visit?.gusStarted) this.spend(cost, 'materials');
    if (visit) visit.gusStarted = true;
    const master = this.venue.staff.find(s => s.id === slot.masterId);
    const a = this.staffAgents.get(slot.masterId);
    if (a) { a.mode = 'inside'; a.x = f.door[0]; a.z = f.door[1]; }
    bus.emit('gusStart', { slot, program: p, fac: f, master });
  }

  endGus(slot) {
    const v = this.venue;
    const p = this.slotProgram(slot);
    const f = this.facilities.get(slot.saunaId);
    slot.state = 'done';
    const visit = this.visitForSlot(slot);
    if (visit) visit.gusCompleted = true;
    if (f) { f.closed = false; f.gus = null; }
    if (!p || !f) return;
    const master = v.staff.find(s => s.id === slot.masterId);
    if (master) master.sessionsToday = (master.sessionsToday || 0) + 1;
    const res = evaluateSession(v, p, master, f.b, master?.sessionsToday || 1, this.rng);
    slot.result = res;
    const firstTime = !p.proven;
    p.proven = true;
    p.tier = res.comp;
    p.runs++;
    p.starsSum += res.stars;
    p.last = { exec: res.exec, fit: res.fit, stars: res.stars, day: this.day, guests: slot.participants.length };
    v.today.gusRuns.push({ programId: p.id, name: p.name, stars: res.stars, guests: slot.participants.length });
    // journal
    const sig = signature(p);
    const known = this.state.journal.found[sig];
    if (!known) this.state.journal.found[sig] = { tier: res.comp, name: p.name, day: this.day };
    const ult = res.comp === 'Ultimate' ? ultimateOf(p) : null;
    if (ult && !this.state.journal.ultimates.includes(ult)) this.state.journal.ultimates.push(ult);
    // master practice
    if (master) {
      for (const k of ['heat', 'aroma', 'perf']) {
        master.xp[k] = (master.xp[k] || 0) + 1;
        if (master.xp[k] >= 8 && master[k] < 6) { master.xp[k] = 0; master[k] += 1; bus.emit('masterLevel', { master, craft: k }); }
      }
    }
    // participants
    const finishTypes = { 'Outdoor Shower': ['shower'], 'Cold Plunge': ['plunge', 'icepool'], 'Natural Water Dip': ['jetty', 'floating'], 'Rest Deck': ['deck', 'hammock', 'lounge', 'bench', 'firepit', 'hottub'], 'Refreshment Finish': ['kiosk', 'cafe'] }[p.finish];
    for (const g of slot.participants) {
      if (!this.guests.includes(g)) continue;
      f.inside.delete(g);
      g.gusDone++;
      this.recordVisitActivity(g, 'gus');
      g.gusPlan = null;
      const ds = gusSatisfaction(res.stars, g.motive, p);
      g.sat += ds;
      if (res.stars >= 4) { this.note(g, 'gus_great', 8, { p: p.name, m: master?.name || '' }); this.think(g, pickT(this.rng, THOUGHTS.gusGreat)); }
      else if (res.stars >= 2) { this.note(g, 'gus_good', res.stars === 3 ? 4 : 1, { p: p.name, m: master?.name || '' }); this.think(g, pickT(this.rng, THOUGHTS.gusOk)); }
      else { this.note(g, 'gus_bad', -5, { p: p.name, m: master?.name || '' }); this.think(g, pickT(this.rng, THOUGHTS.gusBad)); }
      g.x = f.door[0]; g.z = f.door[1];
      g.steaming = 8;
      g.phaseNeed = 'cool';
      if (finishTypes) {
        const kind = p.finish === 'Rest Deck' ? 'rest' : p.finish === 'Refreshment Finish' ? 'treat' : 'cool';
        g.phaseNeed = kind;
        g.nextFinish = finishTypes;
        g.finishBonus = 3;
      }
      g.mode = 'walk';
      g.path = [[g.x + (this.rng.next() - 0.5) * 1.2, g.z + (this.rng.next() - 0.5) * 1.2]];
      g.pi = 0;
      g.dest = null;
      g.fac = null;
    }
    this.pullQueue(f);
    const a = this.staffAgents.get(slot.masterId);
    if (a) { a.mode = 'idle'; a.x = f.door[0]; a.z = f.door[1]; a.task = null; this.staffWalk(a, this.staffPoint(a)); }
    bus.emit('gusEnd', { slot, program: p, fac: f, master, result: res, firstTime });
    if (firstTime) bus.emit('reveal', { program: p, result: res, master, guests: slot.participants.length, fac: f });
  }

  // ————— staff —————
  syncStaff() {
    const v = this.venue;
    const ids = new Set(v.staff.map(s => s.id));
    for (const [id, a] of this.staffAgents) if (!ids.has(id)) { this.staffAgents.delete(id); bus.emit('staffGone', a); }
    for (const s of v.staff) {
      if (this.staffAgents.has(s.id)) { this.staffAgents.get(s.id).staff = s; continue; }
      const a = { id: s.id, staff: s, look: s.look, x: 0, z: 0, y: 0, ry: 0, mode: 'idle', path: null, pi: 0, pose: 'stand', phase: Math.random() * 6, wander: 0, robe: false, isStaff: true };
      const sp = this.staffPoint(a);
      a.x = sp[0] + (Math.random() - 0.5); a.z = sp[1] + (Math.random() - 0.5);
      this.staffAgents.set(s.id, a);
      bus.emit('staffSpawn', a);
    }
  }

  staffPoint(a) {
    const rec = this.reception();
    if (!rec) return [0, 0];
    const b = rec.b;
    const role = a.staff.role;
    const idx = this.venue.staff.filter(s => s.role === role).indexOf(a.staff);
    if (role === 'host') {
      const kiosk = [...this.facilities.values()].find(f => f.b.type === 'kiosk' || f.b.type === 'cafe');
      if (kiosk && idx === 1) return toWorld(0.9, -0.2, kiosk.b.x, kiosk.b.z, kiosk.b.rot);
      return toWorld(1.9, 2.0, b.x, b.z, b.rot);
    }
    if (role === 'caretaker') return toWorld(-3.2, 0.5, b.x, b.z, b.rot);
    return toWorld(-3.4 - idx * 0.8, 2.2 + (idx % 2) * 0.6, b.x, b.z, b.rot);
  }

  staffWalk(a, target) {
    const r = this.nav.route(a.x, a.z, target[0], target[1]);
    a.path = r || [target];
    a.pi = 0;
    a.mode = 'walk';
  }

  updateStaff(a, dt, gm) {
    if (a.mode === 'inside') { a.pose = 'hidden'; return; }
    if (a.mode === 'walk') {
      a.pose = 'walk'; a.phase += dt * 7.5;
      const done = this.moveAlong(a, dt, WALK * 1.05);
      a.y = this.groundAt(a.x, a.z);
      if (done) {
        a.mode = 'idle';
        if (a.task) { const f = a.task.fac; a.ry = Math.atan2(f.b.x - a.x, f.b.z - a.z); }
      }
      return;
    }
    // idle behaviour by role
    a.pose = 'stand';
    a.y = this.groundAt(a.x, a.z);
    if (a.staff.role === 'caretaker') {
      a.wander -= gm;
      if (a.wander <= 0) {
        a.wander = 25 + Math.random() * 30;
        const list = [...this.facilities.values()];
        const f = list[Math.floor(Math.random() * list.length)];
        if (f) this.staffWalk(a, [f.approach[0] + (Math.random() - 0.5) * 2, f.approach[1] + (Math.random() - 0.5) * 2]);
      } else if (Math.random() < 0.01) a.pose = 'wave';
    } else if (a.staff.role === 'master' && !a.task) {
      const sp = this.staffPoint(a);
      if (dist(a.x, a.z, sp[0], sp[1]) > 4 && Math.random() < 0.02) this.staffWalk(a, sp);
      if (Math.random() < 0.004) a.ry += (Math.random() - 0.5) * 2;
    } else if (a.staff.role === 'host') {
      const rec = this.reception();
      if (rec) a.ry = rec.b.rot;
    }
  }

  // ————— cleaning & construction —————
  cleaning(step, ph) {
    const v = this.venue;
    if (ph === 'open') v.clean -= this.guestsInside() * 0.0035 * step;
    const caretakers = v.staff.filter(s => s.role === 'caretaker');
    let rate = 0.02; // owner tidies a little
    for (const c of caretakers) rate += 0.11 + c.skill * 0.03;
    v.clean = clamp(v.clean + rate * step * (ph === 'night' ? 3 : 1), 0, 100);
  }

  construction(step) {
    let changed = false;
    for (const b of this.venue.buildings) {
      if (b.built && !b.upgrading) continue;
      b.progress -= step;
      if (b.progress <= 0) {
        b.progress = 0;
        if (b.upgrading) {
          const moduleId=b.upgradeModule;
          if(moduleId){b.modules=[...(b.modules||[]),moduleId];delete b.upgradeModule;}
          else b.level++;
          b.upgrading=false;bus.emit('built',{b,upgrade:true,moduleId});
        }
        else { b.built = true; bus.emit('built', { b, upgrade: false }); }
        changed = true;
      }
    }
    if (changed) { this.rebuild(); this.ensureSchedule(true); this.checkGoals(); }
  }

  // ————— day cycle —————
  closeDoors() {
    for (const g of this.guests) {
      if (g.mode === 'exit') continue;
      g.leaving = true;
      if (g.mode === 'queue' && g.dest?.purpose === 'checkin') { this.leaveQueue(g); this.exitVenue(g, false); }
    }
    bus.emit('doorsClose');
  }

  settleDay() {
    const s = this.state, v = this.venue;
    // send any stragglers home
    for (const g of this.guests.slice()) {
      if (g.mode !== 'exit') { if (g.locker) this.leaveReview(g); this.release(g); g.mode = 'gone'; }
    }
    const t = v.today;
    const rent = v.offer.rent;
    const wages = v.staff.reduce((a, st) => a + st.wage, 0);
    let upkeep = 0;
    for (const b of v.buildings) if (b.built) upkeep += (BUILDINGS[b.type].upkeep || 0) * 1.5 * (1 + 0.25 * (b.level - 1)) + moduleUpkeep(b);
    let loanPay = 0;
    if (s.loan) {
      loanPay = Math.min(s.loan.perDay, s.loan.remaining);
      s.loan.remaining -= loanPay;
      if (s.loan.remaining <= 0) s.loan = null;
    }
    const fixed = rent + wages + Math.round(upkeep) + loanPay;
    s.cash -= fixed;
    const revenue = t.entry + t.gus + t.shop;
    const variable = t.materials + t.cogs + t.other;
    const profit = revenue - variable - fixed;
    s.lifetime.profit += profit;
    const rating = this.rating();
    const record = {
      day: this.day, dow: this.dow(), guests: t.guests, turned: t.turned, tooPricey: t.tooPricey,
      entry: t.entry, gus: t.gus, shop: t.shop, revenue,
      rent, wages, upkeep: Math.round(upkeep), loan: loanPay, materials: t.materials, cogs: t.cogs, other: t.other,
      costs: variable + fixed, profit, rating, awareness: v.awareness, standing: this.standing().level,
      stars: t.stars.length ? t.stars.reduce((a, b) => a + b, 0) / t.stars.length : null,
      gusRuns: t.gusRuns, notes: t.notes, useQ: t.useQ || {},
    };
    v.days.push(record);
    if (v.days.length > 60) v.days.shift();
    v.awareness = clamp(v.awareness * 0.988, 0, 100);
    v.today = emptyDay();
    this.settleOthers();
    bus.emit('dayEnd', record);
    this.checkGoals(record);
  }

  // ————— the empire: other venues run on their own —————
  settleOthers() {
    if (this.background) return;
    const s = this.state;
    s.venues.forEach((v, i) => {
      if (i === s.active) return;
      if (v.visits) { this.catchUpVisitVenue(v, this.totalMinutes()); return; }
      const loc = LOCATIONS[v.offer.locationId];
      const rating = this.rating(v) || 3.4;
      const aw = 0.13 + 0.87 * Math.pow(v.awareness / 100, 0.85);
      const rep = clamp(0.62 + (rating - 3) * 0.33, 0.5, 1.4);
      const dow = this.dow();
      const wk = dow >= 5 ? loc.weekend : 1;
      const hours = HOURS[v.hours];
      const openH = hours.close - hours.open;
      let wtp = 135 * loc.priceTolerance * v.offer.market.price * (0.9 + clamp(rating - 3.6, -1, 1.2) * 0.13);
      const accept = Math.exp(-0.55 * Math.pow(v.price / wtp, 2.2));
      let lockers = 0, upkeep = 0, shopSpend = 0;
      for (const b of v.buildings) {
        if (!b.built) continue;
        const def = BUILDINGS[b.type];
        if (def.lockers) lockers += levelInfo(def, b.level).lockers;
        if (def.spend) shopSpend = Math.max(shopSpend, levelInfo(def, b.level).spend);
        upkeep += (def.upkeep || 0) * 1.5 * (1 + 0.25 * (b.level - 1)) + moduleUpkeep(b);
      }
      const demand = loc.footfall * v.offer.market.footfall * openH * 0.85 * wk * aw * rep * accept;
      const capacity = lockers * openH / 3;
      const guests = Math.round(Math.min(demand, capacity) * this.rng.range(0.9, 1.1));
      const sessions = v.programs.reduce((a, p) => a + (v.staff.some(m => m.role === 'master') ? p.sessions : 0), 0);
      const revenue = Math.round(guests * (v.price + shopSpend * 0.45) + sessions * 4 * v.programs.reduce((a, p) => a + p.supplement, 0) / Math.max(1, v.programs.length));
      const wages = v.staff.reduce((a, x) => a + x.wage, 0);
      const estimatedMaterials=v.programs.reduce((sum,p)=>sum+(v.staff.some(m=>m.role==='master')?p.sessions:0)*materialCost(preview(p).cost,bestSaunaFor(v,p)||{}),0);
      const costs = Math.round(v.offer.rent + wages + upkeep + estimatedMaterials + guests * shopSpend * 0.45 * 0.4);
      const profit = revenue - costs;
      s.cash += profit;
      // keep its reputation alive with a few reviews like the recent ones
      const recent = v.reviews.slice(0, 20);
      const n = Math.min(4, Math.round(guests / 18));
      for (let k = 0; k < n && recent.length; k++) {
        const src = recent[Math.floor(this.rng.next() * recent.length)];
        const stars = clamp(src.stars + (this.rng.chance(0.2) ? this.rng.sign() : 0), 1, 5);
        v.reviews.unshift({ ...src, id: uid('r'), stars, name: guestName(this.rng), day: this.day, minute: 18 * 60, text: src.text });
      }
      if (v.reviews.length > 120) v.reviews.length = 120;
      v.awareness = clamp(v.awareness * 0.988 + guests * 0.06 * (rating - 3), 0, 100);
      v.totals.guests += guests;
      v.days.push({ day: this.day, dow, guests, turned: Math.max(0, Math.round(demand - capacity)), tooPricey: 0, entry: guests * v.price, gus: 0, shop: 0, revenue, rent: v.offer.rent, wages, upkeep: Math.round(upkeep), loan: 0, materials: estimatedMaterials, cogs: 0, other: 0, costs, profit, rating: this.rating(v), awareness: v.awareness, standing: this.standing(v).level, stars: null, gusRuns: [], notes: {}, away: true });
      if (v.days.length > 60) v.days.shift();
      // construction keeps going
      for (const b of v.buildings) {
        if (!b.built) { b.built = true; b.progress = 0; }
        else if(b.upgrading){if(b.upgradeModule){b.modules=[...(b.modules||[]),b.upgradeModule];delete b.upgradeModule;}else b.level++;b.upgrading=false;b.progress=0;}
      }
    });
  }

  venueValue(v) {
    let invested = v.offer.deposit;
    for (const b of v.buildings) {
      const def = BUILDINGS[b.type];
      invested += investedIn(def,b);
    }
    const recent = v.days.slice(-7);
    const profit = recent.length ? recent.reduce((a, d) => a + d.profit, 0) / recent.length : 0;
    return Math.round(invested * 0.7 + Math.max(0, profit) * 40 + v.awareness * 300);
  }

  empireValue() { return Math.round(this.state.cash + this.state.venues.reduce((a, v) => a + this.venueValue(v), 0)); }

  canExpand() { return this.state.venues.some(v => this.standing(v).level >= 3); }

  newVenueCost(offer) { return offer.deposit + 6000; }

  openVenue(offer, name, master) {
    if (!this.canExpand()) return { ok: false, reason: 'Become a Local favourite before opening another venue.' };
    const cost = this.newVenueCost(offer);
    if (!this.canAfford(cost)) return { ok: false, reason: `You need ${fmtMoney(cost)} to open there.` };
    this.state.cash -= cost;
    const v = newVenue(offer, name);
    v.openedDay = this.day;
    if (master) v.staff.push({ ...master, hiredDay: this.day, sessionsToday: 0 });
    this.state.venues.push(v);
    this.switchVenue(this.state.venues.length - 1, true);
    this.checkGoals();
    return { ok: true };
  }

  switchVenue(i, opening = false) {
    if (i === this.state.active || !this.state.venues[i]) return;
    this.checkpointVisits();
    this.catchUpVisitVenue(this.state.venues[i], this.totalMinutes());
    this.visitRuntimes?.delete(this.state.venues[i].id);
    for (const g of this.guests) bus.emit('guestGone', g);
    for (const a of this.staffAgents.values()) bus.emit('staffGone', a);
    this.state.active = i;
    this.loadVenue();
    this.warmStart({ paid: opening });
    bus.emit('venueChanged');
  }

  // ————— goals —————
  checkGoals(dayRecord = null) {
    if (this.background) return;
    const s = this.state, v = this.venue;
    const done = new Set(s.goals.done);
    const test = {
      develop1: () => v.buildings.some(b=>(b.modules||[]).some(m=>m!=='saunaAnnex') || v.buildings.some(c=>c.parentId===b.id&&c.built)),
      annex1: () => v.buildings.some(b=>b.parentId&&b.built),
      build1: () => (v.totals.placed || 0) >= 1,
      firstGus: () => v.programs.some(p => p.runs > 0),
      guests25: () => v.totals.guests >= 25,
      reviews5: () => v.totals.reviews >= 5,
      improveGus: () => Object.values(s.journal.found).some(f => ['Rare', 'Iconic', 'Ultimate'].includes(f.tier)),
      rating4: () => (this.rating() || 0) >= 4 && v.reviews.length >= 6,
      team2: () => v.staff.length >= 2,
      profit5k: () => v.days.some(d => d.profit >= 5000),
      standing2: () => this.standing().level >= 2,
      guests100: () => v.days.some(d => d.guests >= 100),
      iconic: () => Object.values(s.journal.found).some(f => ['Iconic', 'Ultimate'].includes(f.tier)),
      standing3: () => this.standing().level >= 3,
      ultimate: () => s.journal.ultimates.length > 0,
      standing4: () => this.standing().level >= 4,
      venue2: () => s.venues.length >= 2,
      venue3: () => s.venues.length >= 3,
      empire1m: () => this.empireValue() >= 1000000,
    };
    for (const goal of GOALS) {
      if (done.has(goal.id)) continue;
      if (test[goal.id]?.()) {
        s.goals.done.push(goal.id);
        s.cash += goal.reward;
        bus.emit('goal', goal);
      }
    }
    if (!s.campaign && GOALS.every(goal => s.goals.done.includes(goal.id))) {
      s.campaign = { completedDay: this.day, announced: false };
      bus.emit('campaignComplete', s.campaign);
    }
  }

  currentGoal() { return GOALS.find(g => !this.state.goals.done.includes(g.id)) || null; }

  // ————— player actions —————
  canAfford(n) { return this.state.cash >= n; }

  rushQuote(id){
    const b=this.venue.buildings.find(q=>q.id===id);
    if(!b||b.built&&!b.upgrading||b.progress<=0)return {ok:false,reason:'There is no building work to finish.'};
    const cost=Math.max(60,Math.ceil(b.progress/REAL_RATE/60)*30);
    return {ok:true,cost,remaining:b.progress};
  }

  rushConstruction(id){
    const quote=this.rushQuote(id);if(!quote.ok)return quote;
    if(!this.canAfford(quote.cost))return {ok:false,reason:`You need ${fmtMoney(quote.cost)} in game cash.`};
    const b=this.venue.buildings.find(q=>q.id===id);
    this.state.cash-=quote.cost;this.venue.today.other+=quote.cost;
    // Only this job is completed. Time, other jobs, arrivals and gus schedules do not advance.
    b.progress=0;this.construction(0);
    return {ok:true,cost:quote.cost,b};
  }

  tryPlace(type, x, z, rot, ignoreId = null) {
    const v = this.venue;
    const res = validate(this.site, type, x, z, rot, v.buildings, this.trees(), ignoreId);
    if (!res.ok) return res;
    // must be reachable from the entrance
    const def = BUILDINGS[type];
    if (def.kind !== 'decor') {
      const test = [...v.buildings.filter(b => b.id !== ignoreId), { id: '__test', type, x, z, rot, access: res.access }];
      const nav = new Nav(this.site);
      nav.rebuild(test, this.trees());
      const door = res.access ? [res.access.x, res.access.z] : doorPoint(def, x, z, rot);
      if (!nav.reachable(this.site.entry.x, this.site.entry.z, door[0], door[1])) return { ok: false, reason: 'Guests could not walk to its door from here.' };
      // and nothing else became unreachable
      for (const b of test) {
        const bd = BUILDINGS[b.type];
        if (bd.kind === 'decor' || b.id === '__test') continue;
        const d = b.access ? [b.access.x, b.access.z] : doorPoint(bd, b.x, b.z, b.rot);
        if (!nav.reachable(this.site.entry.x, this.site.entry.z, d[0], d[1])) return { ok: false, reason: `That would block the path to the ${bd.name}.` };
      }
    }
    return res;
  }

  place(type, x, z, rot) {
    const def = BUILDINGS[type];
    const v = this.venue;
    if (def.unique && v.buildings.some(b => b.type === type)) return { ok: false, reason: `You already have a ${def.name}.` };
    if (!this.canAfford(def.cost)) return { ok: false, reason: `You need ${fmtMoney(def.cost)}.` };
    const res = this.tryPlace(type, x, z, rot);
    if (!res.ok) return res;
    this.state.cash -= def.cost;
    v.today.other += def.cost;
    const b = { id: uid('b'), type, x, z, rot, level: 1, built: def.build <= 0, progress: def.build };
    if (res.access) b.access = { x: res.access.x, z: res.access.z };
    v.buildings.push(b);
    v.totals.placed = (v.totals.placed || 0) + 1;
    this.rebuild();
    if (b.built) { bus.emit('built', { b, upgrade: false }); this.ensureSchedule(true); }
    bus.emit('placed', { b });
    this.checkGoals();
    return { ok: true, b };
  }

  move(id, x, z, rot) {
    const v = this.venue;
    const b = v.buildings.find(q => q.id === id);
    if (!b) return { ok: false };
    if(this.venue.buildings.some(q=>q.parentId===id))return {ok:false,reason:'Move the attached sauna first to detach it, then move the original sauna.'};
    const res = this.tryPlace(b.type, x, z, rot, id);
    if (!res.ok) return res;
    const f = this.facilities.get(id);
    if (f) for (const g of [...f.inside, ...(f.slots || []).filter(Boolean), ...f.queue]) this.release(g, true);
    if(b.parentId){const parent=this.venue.buildings.find(q=>q.id===b.parentId);if(parent)parent.modules=(parent.modules||[]).filter(m=>m!=='saunaAnnex');delete b.parentId;}
    b.x = x; b.z = z; b.rot = rot;
    if (res.access) b.access = { x: res.access.x, z: res.access.z }; else delete b.access;
    this.rebuild();
    return { ok: true };
  }

  remove(id) {
    const v = this.venue;
    const b = v.buildings.find(q => q.id === id);
    if (!b) return { ok: false };
    const def = BUILDINGS[b.type];
    if (def.fixed) return { ok: false, reason: 'The reception has to stay.' };
    if (def.kind === 'sauna' && saunasOf(v).filter(s => s.id !== id).length === 0 && b.built) return { ok: false, reason: 'You need at least one sauna.' };
    const f = this.facilities.get(id);
    if (f) for (const g of [...f.inside, ...(f.slots || []).filter(Boolean), ...f.queue]) this.release(g, true);
    if (f?.gus) { f.gus.state = 'done'; f.gus.cancelled = true; }
    const invested=investedIn(def,b);
    const refund = Math.round(invested * (def.kind === 'decor' ? 0.8 : 0.5));
    this.state.cash += refund;
    if(b.parentId){const parent=v.buildings.find(q=>q.id===b.parentId);if(parent)parent.modules=(parent.modules||[]).filter(m=>m!=='saunaAnnex');}
    for(const child of v.buildings)if(child.parentId===id)delete child.parentId;
    v.buildings = v.buildings.filter(q => q.id !== id);
    for (const p of v.programs) if (p.saunaId === id) p.saunaId = 'auto';
    this.rebuild();
    this.ensureSchedule(true);
    return { ok: true, refund };
  }

  upgrade(id) {
    const v = this.venue;
    const b = v.buildings.find(q => q.id === id);
    if (!b || !b.built || b.upgrading) return { ok: false };
    const def = BUILDINGS[b.type];
    const next = def.levels[b.level];
    if (!next) return { ok: false, reason: 'Fully upgraded.' };
    if (!this.canAfford(next.cost)) return { ok: false, reason: `You need ${fmtMoney(next.cost)}.` };
    this.state.cash -= next.cost;
    v.today.other += next.cost;
    b.upgrading = true;
    b.progress = Math.max(20, (def.build || 30) * 0.6);
    bus.emit('upgradeStart', { b });
    return { ok: true };
  }

  moduleStatus(id,moduleId) {
    const b=this.venue.buildings.find(q=>q.id===id),def=b&&BUILDINGS[b.type],m=def&&moduleInfo(moduleId,def);
    if(!b||!m||!m.types.includes(b.type))return {ok:false,reason:'This development does not fit this building.'};
    if((b.modules||[]).includes(moduleId))return {ok:false,installed:true,reason:'Already installed.'};
    if(!b.built||b.upgrading)return {ok:false,reason:'Finish the current building work first.'};
    if(b.level<m.minLevel)return {ok:false,reason:`Reach building level ${m.minLevel} first.`};
    if(b.parentId&&moduleId==='saunaAnnex')return {ok:false,reason:'Develop the original sauna to add another room.'};
    if(!this.canAfford(m.cost))return {ok:false,reason:`You need ${fmtMoney(m.cost-this.state.cash)} more.`};
    return {ok:true,b,def,module:m};
  }

  develop(id,moduleId) {
    const status=this.moduleStatus(id,moduleId);if(!status.ok)return status;
    const {b,def,module:m}=status;
    if(moduleId==='saunaAnnex'){
      let location=null;
      for(const side of [-1,1]){
        const [x,z]=toWorld(side*(def.fp[0]+1.2),0,b.x,b.z,b.rot);
        const result=this.tryPlace(b.type,x,z,b.rot);
        if(result.ok){location={x,z,result};break;}
      }
      if(!location)return {ok:false,reason:'Clear land beside this sauna, move nearby buildings, or move this sauna to a larger space.'};
      this.state.cash-=m.cost;this.venue.today.other+=m.cost;
      const annex={id:uid('b'),type:b.type,x:location.x,z:location.z,rot:b.rot,level:1,built:false,progress:m.build,parentId:b.id,costBasis:m.cost};
      b.modules=[...(b.modules||[]),moduleId];this.venue.buildings.push(annex);
      this.venue.totals.placed=(this.venue.totals.placed||0)+1;
      this.rebuild();bus.emit('placed',{b:annex});return {ok:true,b:annex};
    }
    this.state.cash-=m.cost;this.venue.today.other+=m.cost;
    b.upgrading=true;b.upgradeModule=moduleId;b.progress=m.build;
    bus.emit('upgradeStart',{b});return {ok:true,b};
  }

  clearTree(id) {
    const cost = 150;
    if (!this.canAfford(cost)) return { ok: false, reason: `Clearing a tree costs ${fmtMoney(cost)}.` };
    this.state.cash -= cost;
    this.venue.today.other += cost;
    this.venue.removedTrees.push(id);
    this.rebuild();
    bus.emit('treeCleared', { id });
    return { ok: true };
  }

  expandCost() { return [14000, 32000, 65000][this.venue.plotLevel] ?? null; }

  expandPlot() {
    const v = this.venue;
    const cost = this.expandCost();
    if (cost == null) return { ok: false, reason: 'Your plot is as big as it gets.' };
    if (!this.canAfford(cost)) return { ok: false, reason: `You need ${fmtMoney(cost)}.` };
    this.state.cash -= cost;
    v.today.other += cost;
    v.plotLevel++;
    // keep agents, rebuild the site with the bigger plot
    const guests = this.guests;
    this.site = new Site(v.offer, v.plotLevel);
    this.nav = new Nav(this.site);
    this.guests = guests;
    this.rebuild(false);
    bus.emit('siteChanged');
    return { ok: true };
  }

  setPrice(n) { this.venue.price = clamp(Math.round(n / 5) * 5, 40, 450); }
  setHours(id) {
    if (!HOURS[id]) return { ok: false, reason: 'Unknown opening hours.' };
    if (this.venue.visits?.bookings.some(b => b.stage !== 'done')) return { ok: false, reason: 'Finish the accepted group visit before changing opening hours.' };
    this.venue.hours = id; this.ensureSchedule(true); return { ok: true };
  }

  runMarketing(id) {
    const m = MARKETING.find(x => x.id === id);
    const v = this.venue;
    if (!m) return { ok: false };
    if (v.marketing.some(x => x.id === id && x.until >= this.day)) return { ok: false, reason: 'That campaign is already running.' };
    if (!this.canAfford(m.cost)) return { ok: false, reason: `You need ${fmtMoney(m.cost)}.` };
    this.state.cash -= m.cost;
    v.today.other += m.cost;
    v.awareness = clamp(v.awareness + m.awareness, 0, 100);
    v.marketing.push({ id, until: this.day + m.days - 1 });
    return { ok: true };
  }

  refreshCandidates(paid = true) {
    const v = this.venue;
    if (paid) {
      if (!this.canAfford(300)) return { ok: false, reason: 'You need 300 kr.' };
      this.state.cash -= 300;
      v.today.other += 300;
    }
    v.candidates = makeCandidates(Math.floor(Math.random() * 2 ** 30), this.standing().level);
    v.candidatesDay = this.day;
    return { ok: true };
  }

  hire(id) {
    const v = this.venue;
    const c = v.candidates.find(x => x.id === id);
    if (!c) return { ok: false };
    const fee = Math.round(c.wage * 1.5);
    if (!this.canAfford(fee)) return { ok: false, reason: `Hiring costs ${fmtMoney(fee)} up front.` };
    this.state.cash -= fee;
    v.today.other += fee;
    v.staff.push({ ...c, hiredDay: this.day, sessionsToday: 0 });
    v.candidates = v.candidates.filter(x => x.id !== id);
    this.syncStaff();
    this.ensureSchedule(true);
    this.checkGoals();
    return { ok: true, fee };
  }

  fire(id) {
    const v = this.venue;
    const st = v.staff.find(s => s.id === id);
    if (!st) return { ok: false };
    if (this.schedule.slots.some(s => s.masterId === id && (s.state === 'running' || s.state === 'boarding'))) return { ok: false, reason: `${st.name} is in the middle of a gus.` };
    v.staff = v.staff.filter(s => s.id !== id);
    this.syncStaff();
    this.ensureSchedule(true);
    return { ok: true };
  }

  courseCost(st, craft) { return Math.round(700 * Math.pow(st[craft] + 1, 1.4) / 10) * 10; }

  train(id, craft) {
    const st = this.venue.staff.find(s => s.id === id);
    if (!st || st[craft] >= 10) return { ok: false, reason: 'Already at the top.' };
    const cost = this.courseCost(st, craft);
    if (!this.canAfford(cost)) return { ok: false, reason: `The course costs ${fmtMoney(cost)}.` };
    this.state.cash -= cost;
    this.venue.today.other += cost;
    st[craft] += 1;
    st.wage = Math.round((st.wage + 30) / 10) * 10;
    return { ok: true };
  }

  buyEquipment(id, item) {
    const st = this.venue.staff.find(s => s.id === id);
    const eq = EQUIPMENT[item];
    if (!st || !eq || st.equipment[item]) return { ok: false };
    if (!this.canAfford(eq.cost)) return { ok: false, reason: `You need ${fmtMoney(eq.cost)}.` };
    this.state.cash -= eq.cost;
    this.venue.today.other += eq.cost;
    st.equipment[item] = true;
    return { ok: true };
  }

  saveProgram(data, id = null) {
    const v = this.venue;
    if (id) {
      const p = v.programs.find(q => q.id === id);
      if (!p) return { ok: false };
      const before = signature(p);
      Object.assign(p, { name: data.name, intent: data.intent, heat: data.heat, format: data.format, rounds: data.rounds.map(r => ({ ...r })), performance: data.performance, music: data.music, finish: data.finish, supplement: data.supplement ?? p.supplement, sessions: data.sessions ?? p.sessions, saunaId: data.saunaId ?? p.saunaId });
      if (signature(p) !== before) {
        const known = this.state.journal.found[signature(p)];
        p.proven = !!known; p.tier = known ? known.tier : null; p.runs = 0; p.starsSum = 0; p.last = null;
      }
    } else {
      if (v.programs.length >= 8) return { ok: false, reason: 'Eight programmes is the limit. Remove one first.' };
      const p = makeProgram(data, data.sessions ?? 2);
      p.supplement = data.supplement ?? 0;
      const known = this.state.journal.found[signature(p)];
      if (known) { p.proven = true; p.tier = known.tier; }
      v.programs.push(p);
      id = p.id;
    }
    this.ensureSchedule(true);
    return { ok: true, id };
  }

  deleteProgram(id) {
    const v = this.venue;
    if (this.schedule.slots.some(s => s.programId === id && (s.state === 'running' || s.state === 'boarding'))) return { ok: false, reason: 'That gus is running right now.' };
    v.programs = v.programs.filter(p => p.id !== id);
    this.ensureSchedule(true);
    return { ok: true };
  }

  setSessions(id, n) {
    const p = this.venue.programs.find(q => q.id === id);
    if (!p) return;
    p.sessions = clamp(n, 0, 8);
    this.ensureSchedule(true);
  }

  takeLoan(amount) {
    if (![15000, 40000, 90000].includes(amount)) return { ok: false, reason: 'Choose one of the offered loan amounts.' };
    if (this.state.loan) return { ok: false, reason: 'Pay off your current loan first.' };
    const total = Math.round(amount * 1.12);
    this.state.loan = { amount, remaining: total, perDay: Math.ceil(total / 20) };
    this.state.cash += amount;
    return { ok: true };
  }

  renameVenue(name) { this.venue.name = name.slice(0, 28); bus.emit('renamed'); }
}

function gusInterestBase(motive) { return { ritual: 0.85, social: 0.7, premium: 0.75, rest: 0.55, routine: 0.4 }[motive]; }
function pickT(rng, list) { return list ? rng.pick(list) : null; }

export { TIER_ORDER, INTENTS, MATERIALS, corners, bestSaunaFor, finishAvailable };

Object.assign(Game.prototype, visitMethods);
