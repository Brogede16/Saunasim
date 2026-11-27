import assert from 'node:assert/strict';
import { Game } from '../src/sim/game.js';
import { newGame, makeOffer } from '../src/sim/state.js';
import { makeMaster } from '../src/data/people.js';
import { GOALS } from '../src/data/text.js';
import { bus } from '../src/core/events.js';

const g = new Game(newGame(makeOffer('forest', 4242), 'Progression test', makeMaster(77, 1)));
const offer = makeOffer('harbour', 1001), cash = g.state.cash;
assert.equal(g.openVenue(offer, 'Too early', makeMaster(31,1)).ok, false);
assert.equal(g.state.cash, cash);
assert.equal(g.state.venues.length, 1);
for (const amount of [-15000, NaN, Infinity, 0, 1e9]) {
  assert.equal(g.takeLoan(amount).ok, false);
  assert.equal(g.state.cash, cash);
}
assert.ok(g.takeLoan(15000).ok);
assert.equal(g.state.cash, cash + 15000);
assert.equal(g.takeLoan(40000).ok, false, 'one loan at a time');

// A genuinely established venue unlocks expansion; the ledger pays exactly once.
g.venue.awareness = 95;
g.venue.reviews = Array.from({length: 65}, () => ({stars: 5}));
g.state.cash = 150000;
assert.ok(g.canExpand());
const cost = g.newVenueCost(offer);
assert.ok(g.openVenue(offer, 'Harbour branch', makeMaster(31,1)).ok);
assert.equal(g.state.venues.length, 2);
assert.equal(g.venue.name, 'Harbour branch');
assert.ok(g.state.goals.done.includes('venue2'));
assert.equal(g.state.cash, 150000 - cost + GOALS.find(x=>x.id==='venue2').reward + g.venue.today.entry);
g.switchVenue(0);
assert.equal(g.venue.name, 'Progression test');
assert.ok(g.state.venues[1].staff.length > 0);

// Completing the final remaining milestone awards it once and records the ending.
g.state.goals.done = GOALS.filter(x=>x.id!=='empire1m').map(x=>x.id);
g.state.cash = 2000000;
let endings = 0;
const off = bus.on('campaignComplete', () => endings++);
g.checkGoals();
assert.ok(g.state.campaign && !g.state.campaign.announced);
assert.equal(endings, 1);
assert.equal(g.state.cash, 2100000);
g.checkGoals();
assert.equal(endings, 1);
assert.equal(g.state.cash, 2100000);
off();
const restored = new Game(JSON.parse(JSON.stringify(g.state)));
assert.equal(restored.state.venues.length, 2);
assert.equal(restored.state.campaign.completedDay, g.day);
restored.state.campaign.announced = true;
restored.checkGoals();
assert.equal(restored.state.campaign.announced, true);
assert.equal(restored.currentGoal(), null);
console.log('PASS: expansion gate, loan safety, second venue, save recovery, final milestone and one-time campaign completion');
