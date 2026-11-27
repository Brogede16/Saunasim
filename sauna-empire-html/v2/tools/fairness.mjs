// Difficulty and clarity check for a player who builds nothing: plays the first days on many
// generated plots of every kind and prints how each kind and each starting setup fares, plus what
// the day summary told the player and how often.
//   node tools/fairness.mjs [days] [seeds per kind]
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.fairness.bundle.mjs');
await esbuild.build({ stdin: { contents: `
  export { Game } from './src/sim/game.js';
  export { newGame, makeOffer } from './src/sim/state.js';
  export { makeMaster } from './src/data/people.js';
  export { bus } from './src/core/events.js';
  export { dayAdvice } from './src/ui/advice.js';
`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { Game, newGame, makeOffer, makeMaster, bus, dayAdvice } = await import(out + '?' + Date.now());

const days = +(process.argv[2] || 6), seeds = +(process.argv[3] || 12);
const KINDS = ['forest', 'beach', 'harbour'];
const rows = [], advice = {};
for (const kind of KINDS) {
  for (let s = 1; s <= seeds; s++) {
    const offer = makeOffer(kind, s * 7919);
    const game = new Game(newGame(offer, 'Test', makeMaster(77, 1)));
    game.warmStart({ paid: true }); // opening day starts with guests in the park, as in the game
    const recs = [];
    const off = bus.on('dayEnd', d => {
      recs.push(d);
      // the advice line with its numbers taken out, so the same kind of advice is counted together
      const line = dayAdvice(d, game.venue).text.replace(/\d[\d,]*/g, 'N');
      advice[line] = (advice[line] || 0) + 1;
    });
    while (game.state.time.day <= days) game.tick(1);
    off();
    const last = recs[recs.length - 1];
    rows.push({ kind, start: `${offer.sauna}+${offer.extras[0]}`, rating: last.rating ?? 0, guests: last.guests, profit: recs.reduce((a, d) => a + d.profit, 0) });
  }
}

const avg = (xs, f) => xs.reduce((a, x) => a + f(x), 0) / Math.max(1, xs.length);
console.log(`${seeds} plots per kind, ${days} days, nothing built (rating: higher is better, 5 is the top)\n`);
for (const kind of KINDS) {
  const r = rows.filter(x => x.kind === kind);
  console.log(`${kind.padEnd(8)} rating ${avg(r, x => x.rating).toFixed(2)} | guests on day ${days} ${avg(r, x => x.guests).toFixed(0)} | profit over ${days} days ${avg(r, x => x.profit).toFixed(0)} kr | losing plots ${r.filter(x => x.profit < 0).length}/${r.length}`);
}
console.log('\nby starting sauna + cooling:');
const groups = {};
for (const x of rows) (groups[x.start] ||= []).push(x);
for (const [k, r] of Object.entries(groups).sort()) console.log(`  ${k.padEnd(16)} ${String(r.length).padStart(3)} plots | rating ${avg(r, x => x.rating).toFixed(2)} | profit ${avg(r, x => x.profit).toFixed(0)} kr`);
console.log('\nwhat the day summary suggested:');
for (const [k, n] of Object.entries(advice).sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}× ${k}`);
