import * as esbuild from 'esbuild';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outfile = path.join(root, 'tools/.group.bundle.mjs');
await esbuild.build({ stdin: { contents: `export { Game, REAL_RATE } from './src/sim/game.js'; export { newGame, newVenue, makeOffer, validSave } from './src/sim/state.js'; export { makeMaster } from './src/data/people.js'; export { VISIT_TYPES } from './src/sim/visits.js'; export { bus } from './src/core/events.js';`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error' });
const { Game, REAL_RATE, newGame, newVenue, makeOffer, validSave, makeMaster, VISIT_TYPES, bus } = await import(outfile + '?' + Date.now());
const fresh = () => new Game(newGame(makeOffer('forest', 12345), 'Group test', makeMaster(77, 1)));
const copy = s => JSON.parse(JSON.stringify(s));
const book = (g, type = 'cold') => {
  let offer;
  for (let i = 0; i < 3; i++) { offer = g.visitOffers().find(o => o.type === type); if (offer) break; g.declineVisit(g.visitOffers()[0].id); }
  assert(offer, 'request available');
  const r = g.acceptVisit(offer.id); assert(r.ok, r.reason); return r.booking;
};
let checks = 0;
function test(name, fn) { bus.quietly(fn); checks++; console.log('ok  ' + name); }

test('legacy saves, readiness, funds, duplicate requests, opening hours and preparation cost', () => {
  const g = fresh(); assert(validSave(g.state)); const offer = g.visitOffers()[0], cash = g.state.cash;
  g.state.cash = 0; assert(!g.acceptVisit(offer.id).ok); assert(!g.venue.visits); g.state.cash = cash;
  const cold = [...g.facilities.values()].find(f => f.kind === 'cool');
  g.facilities.delete(cold.id); assert(!g.acceptVisit(offer.id).ok); assert.equal(g.state.cash, cash); g.facilities.set(cold.id, cold);
  const b = book(g); assert.equal(g.state.cash, cash - VISIT_TYPES.cold.fee); assert.equal(g.venue.today.other, 60);
  assert(!g.acceptVisit(offer.id).ok); assert(!g.acceptVisit(g.visitOffers()[0].id).ok);
  assert(!g.setHours('early').ok); assert.equal(g.venue.hours, 'standard'); assert(validSave(g.state));
  assert.equal(b.start % 15, 0); assert(b.end % 1440 < g.hours.close * 60);
});

test('real guests walk in, keep the agreed ticket price, complete activities and earn only a measured bonus', () => {
  const g = fresh(), b = book(g); g.venue.price = 400;
  g.passTime(b.start + 15); const real = g.guests.filter(m => m.visitId === b.id);
  assert.equal(real.length, 3); assert(real.every(m => m.name && m.look && m.path)); assert(b.members.every(m => m.checkedIn && m.ticket === 130));
  const cash = g.state.cash, guests = g.venue.totals.guests;
  g.pay(real[0], 130, 'entry', g.reception()); assert.equal(g.state.cash, cash); assert.equal(g.venue.totals.guests, guests);
  g.passTime(b.end + 1); assert.equal(b.stage, 'done'); assert(b.members.some(m => m.activities.heat && m.activities.cool && m.activities.rest));
  const successful = b.members.filter(m => m.checkedIn && m.stars >= 3 && VISIT_TYPES.cold.needs.every(n => m.activities[n])).length;
  assert.equal(b.result.bonus, 80 * successful); assert.equal(b.result.tickets, 390); assert(successful > 0); assert(validSave(g.state));
  const before = g.state.cash; g.finishVisit(b); assert.equal(g.state.cash, before); assert(g.setHours('early').ok);
});

test('save recovery preserves identity, tickets and progress without charging again', () => {
  const g = fresh(), b = book(g); g.passTime(b.start + 22); assert(validSave(g.state));
  const members = copy(b.members), r = new Game(copy(g.state)), br = r.venue.visits.bookings[0]; r.arrivals = () => {};
  const cash = r.state.cash, guests = r.venue.totals.guests; r.tick(1);
  const recovered = r.guests.filter(g => g.visitId === br.id);
  assert.equal(recovered.length, members.filter(m => !m.done).length); assert(recovered.every(g => g.name === members[g.visitIndex].snapshot.name));
  assert.equal(r.state.cash, cash); assert.equal(r.venue.totals.guests, guests); assert.deepEqual(br.members.map(m => m.activities), members.map(m => m.activities));
  r.passTime(br.end + 1); assert.equal(br.stage, 'done'); assert.equal(br.result.tickets, 390); assert(validSave(r.state));
});

test('removed facilities and a full reception give no free experience bonus', () => {
  const g = fresh(), b = book(g); g.venue.buildings = g.venue.buildings.filter(b => b.type === 'reception'); g.rebuild(false); g.arrivals = () => {};
  g.passTime(b.end + 1); assert.equal(b.result.bonus, 0); assert.equal(b.result.satisfied, 0);
  const full = fresh(), bf = book(full); full.lockers = () => 0; full.arrivals = () => {};
  full.passTime(bf.end + 1); assert.equal(bf.result.tickets, 0); assert.equal(bf.result.bonus, 0); assert.equal(bf.result.arrived, 0);
});

test('a ritual group requires a master and timetable and attends a real gus', () => {
  const g = fresh(), b = book(g, 'ritual'); assert(b.programId && b.gusAt > b.start && b.gusAt < b.end);
  g.arrivals = () => {}; g.passTime(b.end + 1); assert.equal(b.stage, 'done'); assert(b.members.some(m => m.activities.gus)); assert(b.result.bonus > 0); assert(validSave(g.state));
  const none = fresh(); none.venue.staff = []; none.ensureSchedule(true); assert(none.visitReadiness('ritual').missing.some(s => s.includes('master')));
});

test('reopening before or during gus preserves its time and avoids duplicate costs or runs', () => {
  const g = fresh(), b = book(g, 'ritual'); g.arrivals = () => {}; g.passTime(b.start + 10);
  const before = new Game(copy(g.state)), bb = before.venue.visits.bookings[0]; before.arrivals = () => {};
  assert(before.schedule.slots.some(s => s.t + before.day * 1440 === bb.gusAt && s.programId === bb.programId));
  before.passTime(bb.gusAt + 3); assert(bb.gusStarted && bb.gusJoined.length > 0); assert(validSave(before.state));
  const mid = new Game(copy(before.state)), bm = mid.venue.visits.bookings[0]; mid.arrivals = () => {};
  const cost = mid.venue.today.materials, tickets = mid.venue.today.gus; mid.tick(1);
  assert(mid.schedule.slots.some(s => s.state === 'running' && s.id === bm.gusSlot.id));
  assert(mid.guests.some(g => g.visitId === bm.id && g.dest?.purpose === 'gus' && g.mode === 'inside'));
  assert.equal(mid.venue.today.materials, cost); assert.equal(mid.venue.today.gus, tickets);
  mid.passTime(bm.end + 1); assert(bm.gusCompleted); assert(bm.result.bonus > 0); assert(validSave(mid.state));
  const p = mid.venue.programs.find(p => p.id === bm.programId), runs = p.runs, reopened = new Game(copy(mid.state)); reopened.tick(1);
  assert.equal(reopened.venue.programs.find(q => q.id === p.id).runs, runs);
});

test('inactive groups finish without waiting for a venue switch and never settle twice', () => {
  const g = fresh(), b = book(g), first = g.venue; g.state.venues.push(newVenue(makeOffer('harbour', 181), 'Other venue'));
  g.switchVenue(1); const from = first.visits.simAt; g.passTime(b.end + 5);
  assert(first.visits.simAt > from); assert.equal(b.stage, 'done'); g.switchVenue(0);
  assert(b.members.some(m => m.activities.heat)); assert(b.result.tickets > 0);
  const after = g.state.cash; g.catchUpVisitVenue(first, first.visits.simAt); assert.equal(g.state.cash, after); assert(validSave(g.state));
});

test('a late-hours inactive venue settles once at its own closing', () => {
  const g = fresh(); g.venue.hours = 'late'; g.ensureSchedule(true); const b = book(g), first = g.venue;
  g.state.venues.push(newVenue(makeOffer('forest', 3), 'Early venue')); g.state.venues[1].hours = 'early'; g.switchVenue(1);
  const log = g.passTime(2 * 1440 + 4 * 60); assert.equal(b.stage, 'done'); assert(log.visits.some(x => x.booking.id === b.id));
  g.switchVenue(0); assert.equal(first.days.filter(d => d.day === 1).length, 1);
  const count = first.days.length; g.switchVenue(1); g.switchVenue(0); assert.equal(first.days.length, count);
});

test('multi-week absence finishes accepted visits and skips closed weeks for all venues', () => {
  const g = fresh(), b = book(g), first = g.venue; g.state.venues.push(newVenue(makeOffer('beach', 4), 'Second venue')); g.switchVenue(1);
  const log = g.passTime(g.totalMinutes() + 22 * 1440); assert(log.closedDays > 10); assert.equal(b.stage, 'done');
  g.switchVenue(0); assert(first.days.length <= 10, `ran ${first.days.length} days rather than closed weeks`); assert(validSave(g.state));
});

test('group income, bonus and preparation reconcile with the daily and lifetime accounts', () => {
  const g = fresh(); g.checkGoals = () => {}; const cash = g.state.cash, b = book(g); g.passTime(2 * 1440 + 180);
  const d = g.venue.days[0], t = g.venue.today; assert.equal(d.revenue, d.entry + d.gus + d.shop);
  assert.equal(g.state.cash, cash + d.profit + t.entry + t.gus + t.shop - t.materials - t.cogs - t.other);
  assert.equal(g.state.lifetime.revenue, d.revenue + t.entry + t.gus + t.shop); assert(b.result.bonus > 0);
});

test('completed visits load, corrupt bonuses and duplicate ids do not', () => {
  const g = fresh(), b = book(g); g.passTime(b.end + 1); assert(validSave(g.state));
  const s = copy(g.state); s.venues[0].visits.bookings[0].result.bonus = 100000; assert(!validSave(s));
  const bad = copy(g.state); bad.venues[0].visits.simAt = null; assert(!validSave(bad));
  const doubled = copy(g.state); doubled.venues[0].visits.bookings.push(copy(doubled.venues[0].visits.bookings[0])); assert(!validSave(doubled));
});
console.log(`${checks} group-visit scenarios passed. Fixed clock: ${REAL_RATE} game minutes per real second.`);
