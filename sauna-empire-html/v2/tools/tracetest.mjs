import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.trace.bundle.mjs');
await esbuild.build({ stdin: { contents: `export { Game } from './src/sim/game.js'; export { newGame, makeOffer } from './src/sim/state.js'; export { makeMaster } from './src/data/people.js'; export { bus } from './src/core/events.js';`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { Game, newGame, makeOffer, makeMaster, bus } = await import(out + '?' + Date.now());
const game = new Game(newGame(makeOffer('forest', 12345), 'T', makeMaster(77, 1)));
game.warmStart({ paid: true });
const traces = new Map();
let n = 0;
bus.on('guestSpawn', g => { if (n++ < 22 && n > 14) traces.set(g.id, { g, log: [], last: '' }); });
while (game.state.time.day < 2 && game.minute < 20 * 60) {
  game.tick(1);
  for (const t of traces.values()) {
    const k = `${t.g.mode}:${t.g.dest?.purpose || ''}:${t.g.dest?.fac?.b?.type || ''}`;
    if (k !== t.last) { t.log.push(`${Math.round(game.minute)} ${k}`); t.last = k; }
  }
}
for (const t of [...traces.values()].slice(0, 4)) console.log(t.g.motive, t.g.rounds, '\n  ' + t.log.join('\n  '));
