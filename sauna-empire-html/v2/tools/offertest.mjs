import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.offer.bundle.mjs');
await esbuild.build({ stdin: { contents: `export { newGame, makeOffer } from './src/sim/state.js'; export { makeOffers } from './src/data/locations.js';`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { newGame, makeOffer, makeOffers } = await import(out + '?' + Date.now());
let missing = 0, total = 0;
for (let seed = 1; seed <= 60; seed++) {
  for (const kind of ['forest', 'beach', 'harbour']) {
    const offer = makeOffer(kind, seed * 7919);
    const st = newGame(offer, 'T', null);
    const types = st.venues[0].buildings.map(b => b.type);
    const want = ['reception', offer.sauna, ...offer.extras];
    const lost = want.filter(t => !types.includes(t));
    total++;
    if (lost.length) { missing++; if (missing < 12) console.log(kind, seed, 'missing', lost.join(','), 'has', types.join(',')); }
  }
}
console.log('offers with missing buildings', missing, 'of', total);
