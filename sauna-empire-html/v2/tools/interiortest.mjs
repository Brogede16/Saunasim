import assert from 'node:assert/strict';
import { BUILDINGS, levelInfo } from '../src/data/buildings.js';
import { buildSaunaInterior, cutawayCandidate } from '../src/render/interior.js';

let levels=0;
for(const [type,def] of Object.entries(BUILDINGS)) {
  if(def.kind!=='sauna')continue;
  for(let level=1;level<=def.levels.length;level++) {
    const room=buildSaunaInterior(def,type,level);
    assert.equal(room.seats.length,levelInfo(def,level).seats,`${type}/${level} occupancy capacity`);
    assert.equal(room.walls.length,4);
    assert.equal(new Set(room.walls.map(w=>w.userData.wallSide)).size,4);
    for(const seat of room.seats){assert.ok(Object.values(seat).every(Number.isFinite));assert.ok(Math.abs(seat.x)<def.fp[0]/2);assert.ok(Math.abs(seat.z)<def.fp[1]/2);}
    room.group.traverse(o=>{if(o.geometry){assert.ok(Array.from(o.geometry.attributes.position.array).every(Number.isFinite));o.geometry.dispose();}});
    levels++;
  }
}
const sauna={id:'sauna',type:'cabin',def:BUILDINGS.cabin,x:0,z:0,built:true};
assert.equal(cutawayCandidate([sauna],{x:0,z:0},19),'sauna');
assert.equal(cutawayCandidate([sauna],{x:0,z:0},80),null,'zoom out restores exterior');
assert.equal(cutawayCandidate([sauna],{x:40,z:40},19),null,'nearby camera must focus the building');
assert.equal(cutawayCandidate([{...sauna,built:false}],{x:0,z:0},19),null,'construction cannot be entered');
assert.equal(cutawayCandidate([{...sauna,upgrading:true}],{x:0,z:0},19),null,'upgrading cannot be entered');
assert.equal(cutawayCandidate([{...sauna,def:BUILDINGS.cafe}],{x:0,z:0},19),null,'only saunas enter cutaway');
const limit=Math.max(27,Math.min(42,Math.max(...sauna.def.fp)*5.5));
assert.equal(cutawayCandidate([sauna],{x:0,z:0},limit+1,'sauna'),'sauna','hysteresis avoids threshold flicker');
assert.equal(cutawayCandidate([sauna],{x:0,z:0},limit+1),null);
console.log(`PASS: ${levels} sauna interiors, real seat capacities, four independently removable walls, zoom/position/construction gates and hysteresis`);
