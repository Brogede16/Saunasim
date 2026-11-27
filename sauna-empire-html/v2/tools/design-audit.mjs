// Model and recovery diagnostics. No browser save is touched. Run after the art pass:
// node tools/design-audit.mjs [qa/design-audit.json]
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { performance } from 'node:perf_hooks';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { buildModel } from '../src/render/models.js';
import { BUILDINGS } from '../src/data/buildings.js';
import { People } from '../src/render/people.js';
import { makeMaster } from '../src/data/people.js';
import { newGame, makeOffer, saveGame, loadGame, hasSave, SAVE_KEY } from '../src/sim/state.js';
import { Game } from '../src/sim/game.js';

const report = { models: [], modelWarnings: [], checks: [], failures: [] };
function check(name, fn) {
  try { fn(); report.checks.push(name); }
  catch (error) { report.failures.push({ name, error: error.message }); }
}
const t0 = performance.now();
for (const [type, def] of Object.entries(BUILDINGS)) {
  for (let level = 1; level <= (def.levels?.length || 1); level++) {
    const start = performance.now();
    const { group } = buildModel(type, level);
    let vertices = 0, bytes = 0, meshes = 0;
    check(`${type}/${level}: finite render data`, () => {
      group.traverse(mesh => {
        if (!mesh.isMesh) return;
        meshes++;
        const p = mesh.geometry?.attributes.position;
        assert.ok(p && p.count > 0, 'mesh has no positions');
        assert.ok(Array.from(p.array).every(Number.isFinite), 'non-finite vertex');
        assert.ok(mesh.material, 'mesh has no material');
        vertices += p.count;
        for (const attr of Object.values(mesh.geometry.attributes)) bytes += attr.array.byteLength;
        bytes += mesh.geometry.index?.array.byteLength || 0;
      });
    });
    const bounds = new THREE.Box3().setFromObject(group);
    const overhang = {
      left: Math.max(0, -def.fp[0] / 2 - bounds.min.x),
      right: Math.max(0, bounds.max.x - def.fp[0] / 2),
      back: Math.max(0, -def.fp[1] / 2 - bounds.min.z),
      front: Math.max(0, bounds.max.z - def.fp[1] / 2),
    };
    const rec = { type, level, footprint: def.fp, min: bounds.min.toArray(), max: bounds.max.toArray(), overhang,
      vertices, triangles: vertices / 3, meshes, bytes, buildMs: +(performance.now() - start).toFixed(2) };
    report.models.push(rec);
    // Architectural overhang is valid, but a large wing/porch can overlap the next
    // placed facility because navigation and collision use the catalogue footprint.
    if (Math.max(...Object.values(overhang)) > 0.65)
      report.modelWarnings.push({ type, level, concern: 'visual overhang exceeds 0.65 m beyond navigation footprint', overhang });
    if (meshes > 6) report.modelWarnings.push({ type, level, concern: 'more than six draw calls per building', meshes });
    group.traverse(mesh => { if (mesh.geometry && !mesh.userData.shared) mesh.geometry.dispose(); });
  }
}
report.modelBuildMs = +(performance.now() - t0).toFixed(2);
report.largestModels = [...report.models].sort((a,b) => b.bytes - a.bytes).slice(0,8).map(({type,level,bytes,triangles,meshes}) => ({type,level,bytes,triangles,meshes}));

check('renderer capacity returns a safe empty result and reuses a freed slot', () => {
  const people = new People(), look = makeMaster(77,1).look;
  const slots = [];
  let full = false;
  for (let i = 0; i < 600; i++) {
    const c = people.add(look);
    if (c == null) { full = true; break; }
    assert.equal(typeof c, 'object', 'full People.add must return null, not a numeric sentinel');
    slots.push(c);
  }
  assert.ok(full, 'capacity should be bounded');
  assert.ok(slots.length >= 180, 'capacity unexpectedly reduced');
  const old = slots[0];
  people.remove(old);
  const replacement = people.add(look);
  assert.ok(replacement && typeof replacement === 'object');
  assert.equal(replacement.i, old.i);
  report.peopleCapacity = slots.length;
});

// Use an in-memory storage adapter so the user's real saves are never changed.
const storageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
let raw = null;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: key => key === SAVE_KEY ? raw : null,
  setItem: (key,value) => { if (key === SAVE_KEY) raw = String(value); },
  removeItem: key => { if (key === SAVE_KEY) raw = null; },
} });
try {
  const fresh = newGame(makeOffer('forest',4242), 'Save recovery test', makeMaster(77,1));
  check('current valid save survives storage roundtrip and opens', () => {
    assert.ok(saveGame(structuredClone(fresh)));
    const loaded = loadGame();
    assert.ok(loaded);
    assert.equal(new Game(loaded).venue.name, fresh.venues[0].name);
    assert.equal(hasSave(), true);
  });
  check('pre-clock save remains compatible', () => {
    const legacy = structuredClone(fresh); delete legacy.clock;
    raw = JSON.stringify(legacy);
    const loaded = loadGame();
    assert.ok(loaded);
    const game = new Game(loaded);
    assert.ok(Number.isFinite(game.clockTarget(Date.now())));
  });
  for (const [name, change] of [
    ['empty venues', s => { s.venues = []; }],
    ['out-of-range active venue', s => { s.active = 99; }],
    ['missing time', s => { delete s.time; }],
    ['non-finite cash', s => { s.cash = null; }],
    ['unknown location', s => { s.venues[0].offer.locationId = 'missing-place'; }],
    ['missing buildings', s => { delete s.venues[0].buildings; }],
  ]) {
    check(`malformed save rejected: ${name}`, () => {
      const broken = structuredClone(fresh); change(broken); raw = JSON.stringify(broken);
      assert.equal(loadGame(), null);
      assert.equal(hasSave(), false, 'Continue must not be offered for a malformed save');
    });
  }
  check('invalid JSON save rejected', () => { raw = '{bad'; assert.equal(loadGame(),null); assert.equal(hasSave(),false); });
} finally {
  if (storageDescriptor) Object.defineProperty(globalThis, 'localStorage', storageDescriptor);
  else delete globalThis.localStorage;
}

if (process.argv[2]) {
  mkdirSync(path.dirname(process.argv[2]), { recursive: true });
  writeFileSync(process.argv[2], JSON.stringify(report,null,2) + '\n');
}
console.log(JSON.stringify({ modelLevels: report.models.length, modelBuildMs: report.modelBuildMs,
  largestModels: report.largestModels, modelWarnings: report.modelWarnings,
  peopleCapacity: report.peopleCapacity, checks: report.checks.length, failures: report.failures }, null, 2));
if (report.failures.length) process.exitCode = 1;
