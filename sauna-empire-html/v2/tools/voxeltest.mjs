import assert from 'node:assert/strict';
import { buildModel } from '../src/render/models.js';
import { voxelGeometry, modelVoxels, VOXEL_SIZE } from '../src/render/voxel.js';
import { BUILDINGS } from '../src/data/buildings.js';
import { People } from '../src/render/people.js';
import { Game } from '../src/sim/game.js';
import { newGame, makeOffer } from '../src/sim/state.js';
import { makeMaster } from '../src/data/people.js';
import { REAL_RATE } from '../src/core/clock.js';

// Every exposed block face must be finite, axis aligned and point outwards.
for (const kind of ['sphere', 'cylinder', 'cone', 'gable', 'torus']) {
  const g = voxelGeometry(kind), p = g.attributes.position, n = g.attributes.normal;
  assert.ok(p.count > 0, kind);
  for (let i = 0; i < p.count; i++) {
    assert.ok([p.getX(i), p.getY(i), p.getZ(i)].every(Number.isFinite), kind);
    assert.equal([n.getX(i), n.getY(i), n.getZ(i)].filter(v => Math.abs(v) > 0.99).length, 1, kind);
  }
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.x >= -1 && g.boundingBox.max.x <= 1, kind);
}
let models = 0;
// A large roof and a tiny plant use the same physical detail scale.
for (const [kind, dimensions] of [['gable',[4.5,1.6,4.4]], ['sphere',[0.64,0.32,0.64]], ['sphere',[4,3.6,4]], ['cylinder',[2.4,3.6,2.4]]]) {
  const geo = modelVoxels(kind, ...dimensions);
  assert.ok(dimensions.every((size,i)=>size / geo.userData.resolution[i] <= VOXEL_SIZE + 1e-9));
  const ao = geo.attributes.voxelAO.array;
  assert.ok(Array.from(ao).every(x => Number.isFinite(x) && x >= 0.74 && x <= 1));
}
assert.ok(Array.from(modelVoxels('sphere',2,2,2).attributes.voxelAO.array).some(x=>x<1), 'corner AO is baked');
for (const [type, def] of Object.entries(BUILDINGS)) {
  for (let level = 1; level <= (def.levels?.length || 1); level++) {
    const { group, anchors } = buildModel(type, level);
    group.traverse(mesh => {
      if (!mesh.geometry) return;
      const p = mesh.geometry.attributes.position;
      assert.ok(p.count > 0, `${type}/${level}`);
      assert.ok(Array.from(p.array).every(Number.isFinite), `${type}/${level}`);
      assert.ok(mesh.material, `${type}/${level}`);
      if (!mesh.userData.shared) mesh.geometry.dispose();
    });
    for (const point of Object.values(anchors)) if (Array.isArray(point)) assert.ok(point.flat().every(Number.isFinite));
    models++;
  }
}
const people = new People();
for (const mesh of Object.values(people.meshes)) {
  assert.ok(mesh.geometry.attributes.position.count > 0);
  mesh.geometry.dispose();
}
// A foreground day at 60x still settles guests, sessions, goals and costs.
const g = new Game(newGame(makeOffer('beach', 123), 'Voxel QA', makeMaster(77, 1)));
g.warmStart({ paid: true });
const start = g.totalMinutes(), t0 = g.state.clock.at;
for (let i = 1; i <= 960; i++) {
  g.skipAhead(0.25 * REAL_RATE * 59);
  g.syncClock(t0 + i * 250);
}
assert.ok(Math.abs(g.totalMinutes() - start - 240 * REAL_RATE * 60) < 0.01);
assert.ok(g.venue.days.length >= 1, 'day settles');
assert.ok(g.venue.days.some(d => d.guests > 0 && d.costs > 0), 'guests and costs');
assert.ok(g.venue.programs.some(p => p.runs > 0), 'gus sessions ran');
assert.ok(Number.isFinite(g.state.cash), 'finite balance');
const restored = new Game(JSON.parse(JSON.stringify(g.state)));
assert.equal(restored.totalMinutes(), g.totalMinutes());
assert.equal(restored.state.cash, g.state.cash);
console.log(`PASS: ${models} building levels, voxel faces, characters, 60x day settlement and save roundtrip`);
