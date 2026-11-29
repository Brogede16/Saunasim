// Persistent one-off group visits. Members use the ordinary guest simulation and facilities.
import { uid, clamp } from '../core/util.js';
import { bus } from '../core/events.js';
import { buildSchedule } from './gussim.js';

export const VISIT_TYPES = {
  cold: { name: 'Cold-water club', line: 'A few friends want a proper hot-and-cold round together.', size: 3, motive: 'routine', needs: ['heat', 'cool', 'rest'], fee: 60, bonus: 240, attention: 0.5 },
  quiet: { name: 'An afternoon to unwind', line: 'A small group is looking for warmth and a comfortable place to slow down.', size: 4, motive: 'rest', needs: ['heat', 'rest'], fee: 80, bonus: 300, attention: 0.6 },
  ritual: { name: 'Ritual circle', line: 'These regular bathers want to experience your gus, then cool down and rest.', size: 4, motive: 'ritual', needs: ['gus', 'cool', 'rest'], fee: 120, bonus: 480, attention: 1 },
};
export const NEED_NAMES = { heat: 'Sauna round', cool: 'Cold dip or shower', rest: 'A place to rest', gus: 'Completed gus' };
const SNAPSHOT = ['name', 'age', 'look', 'sat', 'paid', 'round', 'phaseNeed', 'gusDone', 'used', 'notes', 'treated', 'leaving'];
const alive = b => b?.stage !== 'done';

export function validVisits(x) {
  const obj = a => !!a && typeof a === 'object' && !Array.isArray(a);
  const nonneg = a => Number.isFinite(a) && a >= 0;
  if (!obj(x) || !nonneg(x.simAt) || !Number.isInteger(x.sequence) || x.sequence < 0 || !Array.isArray(x.bookings) || x.bookings.length > 9) return false;
  const ids = new Set();
  return x.bookings.filter(alive).length <= 1 && x.bookings.every(b => {
    if (!obj(b)) return false;
    const def = VISIT_TYPES[b.type];
    if (!def || typeof b.id !== 'string' || ids.has(b.id)) return false;
    ids.add(b.id);
    if (!['booked', 'running', 'done'].includes(b.stage) || !nonneg(b.start) || b.end !== b.start + 180 || !nonneg(b.entryPrice) || b.entryPrice > 1000 || !Array.isArray(b.members) || b.members.length !== def.size) return false;
    if (b.programId !== null && typeof b.programId !== 'string') return false;
    if (b.gusAt !== null && !nonneg(b.gusAt)) return false;
    if (typeof b.gusStarted !== 'boolean' || typeof b.gusCompleted !== 'boolean' || !Array.isArray(b.gusJoined) || new Set(b.gusJoined).size !== b.gusJoined.length || !b.gusJoined.every(i => Number.isInteger(i) && i >= 0 && i < def.size)) return false;
    if (b.type === 'ritual' && (!obj(b.gusSlot) || !['id', 'programId', 'saunaId', 'masterId'].every(k => typeof b.gusSlot[k] === 'string') || !nonneg(b.gusSlot.t) || !nonneg(b.gusSlot.room) || b.gusSlot.room <= 0 || b.gusSlot.room > 180 || b.gusSlot.t !== b.gusAt % 1440 || b.gusSlot.programId !== b.programId)) return false;
    if (!b.members.every((m, i) => obj(m) && m.index === i && typeof m.checkedIn === 'boolean' && typeof m.done === 'boolean' && nonneg(m.ticket) && obj(m.activities) && Object.entries(m.activities).every(([k, v]) => ['heat', 'cool', 'rest', 'gus'].includes(k) && v === true) && (m.stars === null || (Number.isInteger(m.stars) && m.stars >= 1 && m.stars <= 5)) && (m.snapshot === null || (obj(m.snapshot) && typeof m.snapshot.name === 'string' && obj(m.snapshot.look) && Number.isFinite(m.snapshot.sat) && ['age', 'paid', 'round', 'gusDone'].every(k => nonneg(m.snapshot[k])) && ['heat', 'cool', 'rest', 'treat'].includes(m.snapshot.phaseNeed) && Array.isArray(m.snapshot.notes))))) return false;
    return b.stage !== 'done' || (obj(b.result) && ['bonus', 'tickets', 'satisfied', 'arrived', 'attention'].every(k => nonneg(b.result[k])) && b.result.bonus <= def.bonus && b.members.every(m => m.done));
  });
}

export const visitMethods = {
  visitOffers() {
    const sequence = this.venue.visits?.sequence || 0, keys = Object.keys(VISIT_TYPES);
    return [0, 1].map(i => {
      const type = keys[(sequence + i) % keys.length];
      return { ...VISIT_TYPES[type], type, id: `${sequence}:${type}`, ...this.visitReadiness(type) };
    });
  },
  visitReadiness(type) {
    const def = VISIT_TYPES[type], missing = [];
    if (!def) return { missing: ['Unknown group'], start: null };
    if (!this.reception()) missing.push('Build a reception');
    if (this.lockers() < def.size + 4) missing.push(`Provide ${def.size + 4} lockers for the group and other guests`);
    for (const need of def.needs) if (need !== 'gus' && !this.hasAny({ heat: 'sauna', cool: 'cool', rest: 'rest' }[need])) missing.push(NEED_NAMES[need]);
    if (type === 'ritual' && !this.venue.staff.some(s => s.role === 'master')) missing.push('Hire a gus master');
    const now = this.totalMinutes(), hours = this.hours;
    let start = null, programId = null, gusAt = null, gusSlot = null;
    for (let day = this.day; day <= this.day + 1 && start === null; day++) {
      const earliest = Math.max(hours.open * 60 + 15, day === this.day ? Math.ceil((this.minute + 30) / 15) * 15 : 0);
      if (type === 'ritual') {
        const schedule = day === this.day ? this.schedule : buildSchedule(this.venue, hours.open * 60 - 35);
        const slot = schedule.slots.find(s => s.t - 35 >= earliest && s.t + 145 <= hours.close * 60 - 10 && ['planned', 'announced'].includes(s.state));
        if (slot) {
          start = day * 1440 + slot.t - 35; programId = slot.programId; gusAt = day * 1440 + slot.t;
          gusSlot = Object.fromEntries(['id', 't', 'room', 'programId', 'saunaId', 'masterId'].map(k => [k, slot[k]]));
        }
      } else if (earliest + 180 <= hours.close * 60 - 10) start = day * 1440 + earliest;
    }
    if (start === null) missing.push(type === 'ritual' ? 'Schedule a gus with room for a full visit during opening hours' : 'No suitable opening window');
    if (this.venue.visits?.bookings.some(alive)) missing.push('Finish the accepted group visit first');
    return { missing, start, programId, gusAt, gusSlot, wait: start === null ? 0 : start - now };
  },
  acceptVisit(id) {
    const offer = this.visitOffers().find(o => o.id === id);
    if (!offer) return { ok: false, reason: 'This request has already changed.' };
    if (offer.missing.length) return { ok: false, reason: offer.missing[0] };
    if (!this.canAfford(offer.fee)) return { ok: false, reason: 'Not enough cash to prepare the group visit.' };
    const v = this.venue;
    v.visits ||= { simAt: this.totalMinutes(), sequence: 0, bookings: [] };
    const b = { id: uid('visit'), type: offer.type, stage: 'booked', start: offer.start, end: offer.start + 180, entryPrice: v.price, programId: offer.programId, gusAt: offer.gusAt, gusSlot: offer.gusSlot, gusStarted: false, gusCompleted: false, gusJoined: [],
      members: Array.from({ length: offer.size }, (_, index) => ({ index, checkedIn: false, done: false, ticket: 0, activities: {}, stars: null, snapshot: null })) };
    v.visits.bookings = v.visits.bookings.filter(alive).concat(v.visits.bookings.filter(b => !alive(b)).slice(-7), b);
    v.visits.sequence++;
    this.spend(offer.fee, 'other');
    bus.emit('visitChanged', { booking: b, venueId: v.id });
    return { ok: true, booking: b };
  },
  declineVisit(id) {
    if (!this.visitOffers().some(o => o.id === id)) return false;
    this.venue.visits ||= { simAt: this.totalMinutes(), sequence: 0, bookings: [] };
    this.venue.visits.sequence += 2;
    bus.emit('visitChanged', { venueId: this.venue.id });
    return true;
  },
  visitMember(g) {
    const b = this.venue.visits?.bookings.find(b => b.id === g.visitId);
    return b && { b, m: b.members[g.visitIndex] };
  },
  visitClock() {
    const data = this.venue.visits;
    if (!data) return;
    const now = this.totalMinutes(); data.simAt = now;
    for (const b of data.bookings.filter(alive)) {
      if (now < b.start) continue;
      if (now >= b.end) {
        for (const g of this.guests.filter(g => g.visitId === b.id && !b.members[g.visitIndex].done)) this.exitVenue(g, false);
        for (const m of b.members) { m.done = true; m.snapshot = null; }
        this.finishVisit(b); continue;
      }
      const arriving = b.stage === 'booked'; b.stage = 'running';
      for (const m of b.members) {
        if (m.done || this.guests.some(g => g.visitId === b.id && g.visitIndex === m.index)) continue;
        const def = VISIT_TYPES[b.type];
        const g = this.spawnGuest(def.motive, Math.max(150, b.entryPrice * 1.15), { ...m.snapshot, visitId: b.id, visitIndex: m.index, rounds: 1, treat: false, wantsGus: b.type === 'ritual' });
        m.name = g.name; g.patience = 15;
        if (m.checkedIn) {
          const rec = this.reception();
          if (!rec) { this.exitVenue(g, false); continue; }
          [g.x, g.z] = rec.approach; g.y = this.groundAt(g.x, g.z);
          g.locker = true; g.lockerAt = rec.id; g.robe = true; g.dest = null; g.path = null;
          if (!this.restoreVisitGusMember(g)) this.decide(g);
        }
      }
      if (arriving) bus.emit('visitArrived', { booking: b, venueId: this.venue.id });
      if (b.members.every(m => m.done)) this.finishVisit(b);
    }
  },
  checkpointVisits() {
    for (const g of this.guests) {
      const member = this.visitMember(g);
      if (!member || member.m.done) continue;
      member.m.snapshot = Object.fromEntries(SNAPSHOT.filter(k => g[k] !== undefined).map(k => [k, structuredClone(g[k])]));
    }
  },
  recordVisitActivity(g, purpose) {
    const member = this.visitMember(g);
    if (member && !member.m.done && ['heat', 'cool', 'rest', 'gus'].includes(purpose)) member.m.activities[purpose] = true;
  },
  finishVisitMember(g, stars = null) {
    const member = this.visitMember(g);
    if (!member || member.m.done) return;
    member.m.done = true; member.m.stars = stars; member.m.snapshot = null;
  },
  visitForSlot(slot) {
    return this.venue.visits?.bookings.find(b => alive(b) && b.type === 'ritual' && b.programId === slot.programId && b.gusAt === this.day * 1440 + slot.t);
  },
  keepVisitSlots(keep) {
    for (const b of this.venue.visits?.bookings || []) {
      if (!alive(b) || b.type !== 'ritual' || b.gusCompleted || Math.floor(b.gusAt / 1440) !== this.day) continue;
      const saved = b.gusSlot;
      if (!saved || !this.facilities.has(saved.saunaId) || !this.venue.staff.some(m => m.id === saved.masterId) || !this.venue.programs.some(p => p.id === saved.programId)) continue;
      if (keep.some(s => s.id === saved.id) || this.minute >= saved.t + saved.room) continue;
      const current = this.schedule.day === this.day && this.schedule.slots.find(s => s.id === saved.id);
      const slot = current || { ...saved, state: b.gusStarted ? 'running' : 'planned', participants: [] };
      keep.push(slot);
      if (slot.state === 'running') {
        const f = this.facilities.get(slot.saunaId); f.closed = true; f.gus = slot;
        const a = this.staffAgents.get(slot.masterId); if (a) { a.mode = 'inside'; a.pose = 'hidden'; a.x = f.door[0]; a.z = f.door[1]; }
      }
    }
    return keep;
  },
  restoreVisitGusMember(g) {
    const { b, m } = this.visitMember(g);
    if (b.type !== 'ritual' || b.gusCompleted || !b.gusJoined.includes(m.index)) return false;
    const slot = this.schedule.slots.find(s => s.id === b.gusSlot.id && ['boarding', 'running'].includes(s.state));
    const f = slot && this.facilities.get(slot.saunaId);
    if (!f || slot.participants.length >= f.cap) return false;
    slot.participants.push(g); f.inside.add(g); g.fac = f; g.mode = 'inside'; g.pose = 'hidden'; g.timer = 999; g.dest = { fac: f, purpose: 'gus' }; g.gusPlan = slot.id;
    return true;
  },
  recordVisitBoarding(g, slot) {
    const member = this.visitMember(g), b = this.visitForSlot(slot);
    if (!member || member.b !== b) return false;
    const alreadyPaid = b.gusJoined.includes(member.m.index);
    if (!alreadyPaid) b.gusJoined.push(member.m.index);
    return alreadyPaid;
  },
  planVisitGus(g) {
    const member = this.visitMember(g);
    if (!member || member.b.type !== 'ritual' || member.m.activities.gus || g.leaving) return;
    const slot = this.schedule.slots.find(s => s.programId === member.b.programId && Math.abs(this.day * 1440 + s.t - member.b.gusAt) < 1 && ['planned', 'announced', 'boarding'].includes(s.state));
    if (slot) g.gusPlan = slot.id;
  },
  finishVisit(b) {
    if (!alive(b)) return;
    const def = VISIT_TYPES[b.type];
    const arrived = b.members.filter(m => m.checkedIn).length;
    const satisfied = b.members.filter(m => m.checkedIn && m.stars >= 3 && def.needs.every(n => m.activities[n])).length;
    const bonus = Math.round(def.bonus * satisfied / def.size);
    const attention = Math.round(def.attention * satisfied / def.size * 100) / 100;
    b.result = { arrived, satisfied, bonus, attention, tickets: b.members.reduce((s, m) => s + m.ticket, 0) };
    b.stage = 'done'; b.finishedAt = this.totalMinutes();
    // Include the bonus in ticket revenue, so daily and lifetime accounts still reconcile.
    this.state.cash += bonus; this.venue.today.entry += bonus;
    this.venue.totals.revenue += bonus; this.state.lifetime.revenue += bonus;
    this.venue.awareness = clamp(this.venue.awareness + attention, 0, 100);
    bus.emit('visitEnd', { booking: b, venueId: this.venue.id, venueName: this.venue.name });
  },
  tickOtherVisits() {
    if (this.background || this.totalMinutes() < (this.nextVisitCheck || 0)) return;
    this.nextVisitCheck = this.totalMinutes() + 5;
    for (const v of this.state.venues) if (v !== this.venue && v.visits?.bookings.some(alive)) this.catchUpVisitVenue(v, this.totalMinutes());
  },
  // Real background guest simulation; the saved cursor prevents duplicate income and operating costs.
  catchUpVisitVenue(v, total) {
    const from = v.visits?.simAt;
    if (from === undefined || total <= from + 1e-6) return;
    const cash0 = this.state.cash;
    const scratch = { ...this.state, venues: [v], active: 0, time: { day: Math.floor(from / 1440), minute: from % 1440 }, cash: cash0, loan: null };
    const events = [];
    this.visitRuntimes ||= new Map();
    let background = this.visitRuntimes.get(v.id);
    if (background && Math.abs(background.totalMinutes() - from) > 1e-5) background = null;
    bus.quietly(() => {
      if (!background) {
        background = new this.constructor(scratch, { background: true }); background.warmStart();
        this.visitRuntimes.set(v.id, background);
      }
      background.state.cash = cash0; background.runUntil(total);
    }, (name, event) => { if (name === 'visitEnd') events.push(event); });
    this.state.cash += background.state.cash - cash0;
    for (const event of events) bus.emit('visitEnd', event);
  },
};
