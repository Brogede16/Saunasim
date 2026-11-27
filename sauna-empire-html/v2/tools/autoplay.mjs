// A simple robot player: builds what reviews ask for, hires, upgrades and improves the gus.
import * as esbuild from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'tools/.auto.bundle.mjs');
await esbuild.build({ stdin: { contents: `
  export { Game } from './src/sim/game.js';
  export { newGame, makeOffer } from './src/sim/state.js';
  export { makeMaster } from './src/data/people.js';
  export { bus } from './src/core/events.js';
  export { BUILDINGS } from './src/data/buildings.js';
  export { PRESETS } from './src/data/gus.js';
  export { validate } from './src/world/placement.js';
`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
const { Game, newGame, makeOffer, makeMaster, bus, BUILDINGS, PRESETS, validate } = await import(out + '?' + Date.now());
const kind = process.argv[2] || 'forest', days = +(process.argv[3] || 30), seed = +(process.argv[4] || 4242);
const game = new Game(newGame(makeOffer(kind, seed), 'Robot Sauna', makeMaster(77, 1)));
game.warmStart({ paid: true }); // opening day starts with guests in the park, as in the game
let errors = 0, built = [], reveals = [];
bus.on('reveal', e => reveals.push(`${e.program.name}:${e.result.comp}/${e.result.exec}/${e.result.fit}=${e.result.stars}`));
function tryBuild(type) {
  const def = BUILDINGS[type];
  if (game.state.cash < def.cost + 3000) return false;
  for (let i = 0; i < 400; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * game.site.plotRadius;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, rot = Math.random() * Math.PI * 2;
    if (!validate(game.site, type, x, z, rot, game.venue.buildings, game.trees()).ok) continue;
    const res = game.place(type, x, z, rot);
    if (res.ok) { built.push(`d${game.day}:${type}`); return true; }
  }
  return false;
}
bus.on('dayEnd', d => {
  try {
    const v = game.venue;
    console.log(`Day ${String(d.day).padStart(2)} | guests ${String(d.guests).padStart(3)} turned ${String(d.turned).padStart(3)} | profit ${String(d.profit).padStart(6)} | ★ ${d.stars?.toFixed(2)} rating ${game.rating()?.toFixed(2)} | ${game.standing().name.padEnd(15)} | cash ${Math.round(game.state.cash)} | b${v.buildings.length} s${v.staff.length} | gus ${d.gusRuns.map(r => r.stars).join('')}`);
    const notes = d.notes;
    // robot decisions
    if (d.turned > 8) { if (!tryBuild('changing')) { const rec = v.buildings.find(b => b.type === 'reception'); if (rec && rec.level < 3) game.upgrade(rec.id); } }
    if ((notes.queue_cool || 0) + (notes.no_cool || 0) > 6) tryBuild(game.standing().level >= 2 ? 'icepool' : 'plunge');
    if ((notes.no_rest || 0) + (notes.crowded || 0) > 6) tryBuild(Math.random() < 0.5 ? 'deck' : 'firepit');
    if ((notes.queue_sauna || 0) > 5) tryBuild(game.standing().level >= 2 ? 'smoke' : 'cabin');
    if (!v.buildings.some(b => b.type === 'kiosk')) tryBuild('kiosk');
    if (d.day % 3 === 0) tryBuild(['lantern', 'flowers', 'birch', 'bunting'][d.day % 4]);
    if (d.day === 3) { game.saveProgram({ ...PRESETS[1], sessions: 3 }); }
    if (d.day === 6 && v.staff.length < 3) { const c = v.candidates.find(x => x.role === 'master'); if (c) game.hire(c.id); const h = v.candidates.find(x => x.role === 'host'); if (h) game.hire(h.id); }
    if (d.day === 8) { const c = v.candidates.find(x => x.role === 'caretaker'); if (c) game.hire(c.id); }
    if (d.day === 10) game.saveProgram({ ...PRESETS[3], sessions: 2 });
    if (d.day % 5 === 0) for (const b of v.buildings) if (BUILDINGS[b.type].kind === 'sauna' && b.level < 3) { game.upgrade(b.id); break; }
    if (d.day === 12 && game.expandCost() && game.state.cash > game.expandCost() + 10000) game.expandPlot();
    if (d.day % 4 === 0) { const m = v.staff.find(s => s.role === 'master'); if (m) game.train(m.id, ['heat', 'aroma', 'perf'][d.day % 3]); }
    if (game.standing().level >= 2 && !v.buildings.some(b => b.type === 'hottub')) tryBuild('hottub');
  } catch (e) { errors++; console.error('robot error', e); }
});
const t0 = Date.now();
try { while (game.state.time.day <= days) game.tick(1); } catch (e) { errors++; console.error('SIM ERROR', e); }
console.log('built', built.join(' '));
console.log('reveals', reveals.join(' | '));
console.log('goals', game.state.goals.done.join(','));
console.log('errors', errors, 'time', Date.now() - t0, 'ms', 'lifetime guests', game.state.lifetime.guests);
