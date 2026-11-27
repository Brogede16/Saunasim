// Real time and time away: checks the wall clock, that time caught up while the game was closed
// gives the same results as watching it, the one-week limit, saving across a break, and the cost.
//   node tools/awaytest.mjs [forest|beach|harbour]
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.away.bundle.mjs');
await esbuild.build({ stdin: { contents: `
  export { Game, REAL_RATE, AWAY_DAYS, QUIET_AFTER } from './src/sim/game.js';
  export { newGame, makeOffer } from './src/sim/state.js';
  export { makeMaster } from './src/data/people.js';
  export { bus } from './src/core/events.js';
`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { Game, REAL_RATE, AWAY_DAYS, QUIET_AFTER, newGame, makeOffer, makeMaster, bus } = await import(out + '?' + Date.now());

const kind = process.argv[2] || 'forest';
let failures = 0;
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failures++; };
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
const fresh = seed => { const g = new Game(newGame(makeOffer(kind, seed), 'Test', makeMaster(77, 1))); g.warmStart({ paid: true }); return g; };
const clone = game => new Game(JSON.parse(JSON.stringify(game.state)));

// 1. The clock: one game week per real day, and the sim stays on the wall clock.
{
  const g = fresh(11);
  const t0 = g.state.clock.at, start = g.totalMinutes();
  check(Math.abs(REAL_RATE * 24 * 3600 - 7 * 1440) < 1e-6, `one real day is one game week (${(REAL_RATE * 24 * 3600 / 1440).toFixed(2)} game days)`);
  for (let s = 1; s <= 120; s++) g.syncClock(t0 + s * 1000);
  check(Math.abs(g.totalMinutes() - start - 120 * REAL_RATE) < 1e-6, `two real minutes of play move the clock ${(g.totalMinutes() - start).toFixed(2)} game minutes`);
  const before = g.totalMinutes();
  check(g.syncClock(t0 + 120 * 1000 - 5 * 60 * 1000) === null && g.totalMinutes() === before, 'a device clock a little behind makes the game wait, not rewind');
  g.syncClock(t0 + 2 * HOUR);
  g.syncClock(t0 + HOUR);
  check(Math.abs(g.clockTarget(t0 + HOUR) - g.totalMinutes()) < 1e-6, 'a device clock set back an hour re-anchors and carries on');
}

// 2. Time away runs the same simulation: several plots, each played for 10 real hours (70 game
// hours) while watched, and again caught up quietly in one go.
{
  const sums = { watched: { g: 0, r: 0, s: 0, n: 0, ms: 0 }, away: { g: 0, r: 0, s: 0, n: 0, ms: 0 } };
  let sameDays = true, sameEnd = true, knowsAway = true;
  const span = 10 * HOUR;
  for (let seed = 1; seed <= 6; seed++) {
    const base = fresh(seed * 977);
    const t0 = base.state.clock.at + 30 * 60 * 1000; // half an hour in: late morning on day 1
    base.syncClock(t0);
    const watched = clone(base), away = clone(base);
    watched.warmStart(); away.warmStart();
    const recs = [];
    const off = bus.on('dayEnd', d => recs.push(d));
    let tm = performance.now();
    for (let ms = 1000; ms <= span; ms += 1000) watched.syncClock(t0 + ms);
    sums.watched.ms += performance.now() - tm;
    off();
    tm = performance.now();
    const log = away.syncClock(t0 + span);
    sums.away.ms += performance.now() - tm;
    sameDays &&= !!log && log.days.length === recs.length;
    sameEnd &&= Math.abs(watched.totalMinutes() - away.totalMinutes()) < 0.01;
    knowsAway &&= Math.abs(log.seconds - span / 1000) < 2;
    for (const [k, rs] of [['watched', recs], ['away', log.days]]) for (const d of rs) { const x = sums[k]; x.g += d.guests; x.r += d.revenue; x.s += d.stars || 0; x.n++; }
  }
  const per = (k, f) => sums[k][f] / sums[k].n;
  check(sameDays && sameEnd, 'a quiet catch-up ends at the same moment and reports the same days');
  check(knowsAway, 'the log knows how long you were away');
  for (const [f, label] of [['g', 'guests a day'], ['r', 'revenue a day'], ['s', 'stars']]) {
    const w = per('watched', f), a = per('away', f);
    check(Math.abs(a - w) <= w * 0.1, `${label}: ${a.toFixed(f === 's' ? 2 : 0)} away vs ${w.toFixed(f === 's' ? 2 : 0)} watched (${sums.away.n} days each)`);
  }
  console.log(`     70 game hours on 6 plots: watched in ${sums.watched.ms.toFixed(0)} ms, caught up quietly in ${sums.away.ms.toFixed(0)} ms`);
}

// 3. A long break: the team runs a week, then closes up; only the calendar moves on.
{
  const g = fresh(31);
  const t0 = g.state.clock.at;
  const t0d = g.venue.today, cash0 = g.state.cash - (t0d.entry + t0d.gus + t0d.shop - t0d.materials - t0d.cogs - t0d.other); // before today's trade
  const tm = performance.now();
  const log = g.syncClock(t0 + 3 * DAY + 2 * HOUR); // three real days: 21 game days and a bit
  const ms = performance.now() - tm;
  const ran = log.days.length;
  // about a week (to the night after it), and the day you are back is played as usual
  check(ran >= AWAY_DAYS && ran <= AWAY_DAYS + 2, `${ran} days were played: the first week and the day you came back`);
  check(log.closedDays >= 12 && log.closedDays <= 14, `${log.closedDays} days stayed closed`);
  check(Math.abs(g.totalMinutes() - g.clockTarget(t0 + 3 * DAY + 2 * HOUR)) < 0.01, 'the clock is still on the wall clock afterwards');
  const profit = log.days.reduce((a, d) => a + d.profit, 0);
  const goals = log.goals.reduce((a, x) => a + x.reward, 0);
  const t = g.venue.today, today = t.entry + t.gus + t.shop - t.materials - t.cogs - t.other;
  check(Math.abs(g.state.cash - cash0 - profit - goals - today) < 1, `money adds up: ${Math.round(g.state.cash - cash0)} kr = ${profit} profit + ${goals} goals + ${today} today so far`);
  check(ms < 2000, `three real days caught up in ${ms.toFixed(0)} ms (${(ms / (ran + 1)).toFixed(0)} ms per played game day)`);
  console.log(`     ${log.guests} guests, ${log.reviews} reviews, ${log.gus.length} gus sessions, ${log.reveals.length} reveals, ${log.goals.length} goals, rating ${log.rating?.toFixed(2)}`);
}

// 4. Saving across a break, and saves from before real time.
{
  const g = fresh(41);
  const t0 = g.state.clock.at;
  g.syncClock(t0 + 20 * 60 * 1000);
  const saved = JSON.parse(JSON.stringify(g.state));
  const back = new Game(saved);
  back.warmStart();
  const log = back.syncClock(t0 + 20 * 60 * 1000 + 9 * HOUR);
  check(!!log && Math.abs(back.totalMinutes() - back.clockTarget(t0 + 20 * 60 * 1000 + 9 * HOUR)) < 0.01, `a game saved and opened 9 hours later catches up (${log.days.length} days ended meanwhile)`);
  const old = JSON.parse(JSON.stringify(g.state));
  delete old.clock;
  old.savedAt = Date.now() - 2 * HOUR;
  const migrated = new Game(old);
  const lag = migrated.lagSeconds(Date.now());
  check(Math.abs(lag - 2 * 3600) < 5, `an old save without a clock carries on from when it was saved (${(lag / 3600).toFixed(2)} h behind)`);
}

// 5. Nothing pops up while time passes quietly, and the world hears what changed afterwards.
{
  const g = fresh(51);
  g.warmStart();
  const heard = {};
  const names = ['review', 'dayEnd', 'reveal', 'goal', 'guestGone', 'layout', 'money', 'fx'];
  const offs = names.map(n => bus.on(n, () => { heard[n] = (heard[n] || 0) + 1; }));
  g.syncClock(g.state.clock.at + 5 * HOUR);
  offs.forEach(o => o());
  check(!heard.review && !heard.dayEnd && !heard.reveal && !heard.money && !heard.fx, 'no toasts, summaries or effects fired during the quiet catch-up');
  check(heard.layout === 1, 'the world is told to redraw the buildings once');
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
