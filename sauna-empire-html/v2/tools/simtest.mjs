// Headless balance check: runs the simulation for N days and prints daily results.
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.simtest.bundle.mjs');
await esbuild.build({ stdin: { contents: `
  export { Game } from './src/sim/game.js';
  export { newGame, makeOffer } from './src/sim/state.js';
  export { makeMaster } from './src/data/people.js';
  export { bus } from './src/core/events.js';
`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { Game, newGame, makeOffer, makeMaster, bus } = await import(out + '?' + Date.now());
const kind = process.argv[2] || 'forest';
const days = +(process.argv[3] || 5);
const seed = +(process.argv[4] || 12345);
const state = newGame(makeOffer(kind, seed), 'Test', makeMaster(77, 1));
const game = new Game(state);
game.warmStart({ paid: true });
const reviews = [];
bus.on('review', r => reviews.push(r));
bus.on('dayEnd', d => {
  console.log(`Day ${d.day} | guests ${d.guests} turned ${d.turned} pricey ${d.tooPricey} | rev ${d.revenue} costs ${d.costs} profit ${d.profit} | stars ${d.stars?.toFixed(2)} rating ${d.rating?.toFixed(2)} aw ${d.awareness.toFixed(1)} standing ${d.standing} | gus ${d.gusRuns.map(r => r.stars + '★/' + r.guests).join(' ')} | cash ${Math.round(game.state.cash)}`);
  console.log('   notes', JSON.stringify(d.notes));
});
const t0 = Date.now();
const target = days;
while (game.state.time.day <= target) game.tick(1);
console.log('sim time', Date.now() - t0, 'ms');
console.log(reviews.slice(0, 6).map(r => r.stars + '★ ' + r.text).join('\n'));
