// Exercise real panel callbacks and guest camera targeting in a DOM, without WebGL or audio.
import * as esbuild from 'esbuild';
import { parseHTML } from 'linkedom';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { window } = parseHTML('<html><body></body></html>');
for (const key of ['window', 'document', 'Node', 'Event']) globalThis[key] = key === 'window' ? window : window[key];
globalThis.requestAnimationFrame = () => 0;
const saved = new Map(); globalThis.localStorage = { setItem: (k, v) => saved.set(k, v), getItem: k => saved.get(k), removeItem: k => saved.delete(k) };
const outfile = path.join(root, 'tools/.groupui.bundle.mjs');
await esbuild.build({ stdin: { contents: `export { BusinessPanel } from './src/ui/panels.js'; export { HUD } from './src/ui/hud.js'; export { Game } from './src/sim/game.js'; export { newGame, makeOffer, validSave, SAVE_KEY } from './src/sim/state.js'; export { makeMaster } from './src/data/people.js'; export { bus } from './src/core/events.js';`, resolveDir: root }, bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', plugins: [{ name: 'no-render-or-audio', setup(build) {
  build.onLoad({ filter: /\/ui\/thumbs\.js$/ }, () => ({ contents: `export const portrait = () => ''; export const buildingThumb = () => '';`, loader: 'js' }));
  build.onLoad({ filter: /\/core\/audio\.js$/ }, () => ({ contents: `export const Sound = { play() {}, on: false };`, loader: 'js' }));
} }] });
const { BusinessPanel, HUD, Game, newGame, makeOffer, validSave, SAVE_KEY, makeMaster, bus } = await import(outfile + '?' + Date.now());
const game = new Game(newGame(makeOffer('forest', 12345), 'UI test', makeMaster(77, 1)));
let watched = null;
const hud = { toast() {}, watchGuest: id => { watched = id; }, closePanel() {} }, app = { game };
const panel = new BusinessPanel(app, hud, 'visits'); hud.panel = panel; document.body.append(panel.el);
const request = panel.body.querySelector('.visit-offer'); assert(request.textContent.includes('Cold-water club'));
const cash = game.state.cash; request.querySelector('.primary').dispatchEvent(new Event('click'));
assert.equal(game.state.cash, cash - 60); assert(panel.body.querySelector('.visit-booked')); assert(!panel.body.querySelector('.visit-offer'));
assert(validSave(JSON.parse(saved.get(SAVE_KEY))));
const b = game.venue.visits.bookings[0]; bus.quietly(() => game.passTime(b.start + 16)); panel.render();
const member = panel.body.querySelector('button.visit-member:not([disabled])'); assert(member); assert(member.getAttribute('aria-label').includes('in the park'));
member.dispatchEvent(new Event('click')); assert(game.guests.some(g => g.id === watched && g.visitId === b.id));
// Camera targeting uses the real HUD helper: outside guests get a close view, inside sauna guests
// use the shared Look Inside path, so the actual roof/wall cutaway logic remains authoritative.
const target = game.guests.find(g => g.id === watched); let selected = null, view = null, inside = null;
const cameraHud = { app: { game, rig: { flyTo: v => { view = v; } }, lookInside: id => { inside = id; } }, closePanel() {}, select: s => { selected = s; } };
const originalMode = target.mode, originalFac = target.fac; target.mode = 'walk'; target.fac = null;
HUD.prototype.watchGuest.call(cameraHud, target.id); assert.equal(selected.ref, target); assert.equal(view.x, target.x);
target.mode = 'inside'; target.fac = [...game.facilities.values()].find(f => f.kind === 'sauna');
HUD.prototype.watchGuest.call(cameraHud, target.id); assert.equal(inside, target.fac.b.id);
target.mode = originalMode; target.fac = originalFac;
bus.quietly(() => game.passTime(b.end + 1)); panel.render();
const cards = [...panel.body.querySelectorAll('article')]; assert(cards[0].classList.contains('visit-result'));
assert(cards[0].textContent.includes('Experience bonus received')); assert(cards[0].textContent.includes('Some guests missed:') || cards[0].textContent.includes('Everyone got'));
assert(panel.body.querySelector('.visit-offer')); assert(validSave(game.state));
panel.destroy();
console.log('PASS: panel acceptance saves and charges once; named guests target the real camera/cutaway; result appears before new requests with measured feedback.');
