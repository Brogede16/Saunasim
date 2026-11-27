import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BUILDINGS} from '../src/data/buildings.js';
import {buildModel} from '../src/render/models.js';
import {buildSaunaInterior} from '../src/render/interior.js';
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
const overlaps=(a,b)=>a.maxX>b.minX+1e-5&&a.minX<b.maxX-1e-5&&a.maxZ>b.minZ+1e-5&&a.minZ<b.maxZ-1e-5;
let roofs=0,entrances=0,rays=0;const failures=[];
for(const [type,def] of Object.entries(BUILDINGS))for(let level=1;level<=def.levels.length;level++){
  const model=buildModel(type,level),a=model.anchors.architecture;if(!a)continue;
  model.group.updateMatrixWorld(true);
  // Dense downward rays across the enclosed main roof, including every pod step transition.
  for(let ix=0;ix<29;ix++)for(let iz=0;iz<13;iz++){
    if(type==='arena'&&((ix/28-.5)*1.88)**2+((iz/12-.5)*1.76)**2>.94**2)continue;
    const x=a.cx+(ix/28-.5)*a.w*.94,z=a.cz+(iz/12-.5)*a.d*.88;
    ray.set(new THREE.Vector3(x,12,z),down);
    const hits=ray.intersectObject(model.group,true);rays++;
    if(!hits.some(h=>h.point.y>=a.roofMin-.04))failures.push(`${type}/${level}: roof gap at ${x.toFixed(3)},${z.toFixed(3)}`);
  }
  if(type==='pod'){
    const sx=a.w/2.4;
    for(let i=0;i<20;i++){
      const lx=(-1.32+.0625+i*.125)*sx,rx=lx+.125*sx,z=-.12;
      const top=x=>{ray.set(new THREE.Vector3(x,10,z),down);return ray.intersectObject(model.group,true)[0].point.y;};
      const left=top(lx),right=top(rx);if(Math.abs(left-right)<.015)continue;
      const start=left<right?lx:rx,dir=left<right?1:-1;
      ray.set(new THREE.Vector3(start,(left+right)/2,z),new THREE.Vector3(dir,0,0));ray.far=.13*sx;
      if(!ray.intersectObject(model.group,true).length)failures.push(`${type}/${level}: open curved-roof riser ${i}`);
      ray.far=Infinity;
    }
  }
  roofs++;
  if(def.kind==='sauna'){
    const room=buildSaunaInterior(def,type,level,model.anchors);
    assert.ok(Math.abs(room.entry.x-a.doorX)<1e-6&&Math.abs(room.entry.z-a.doorZ)<1e-6,`${type}/${level}: exterior/interior entrance drift`);
    assert.ok(room.entry.width>=.45,`${type}/${level}: door too narrow after fitting`);
    for(const o of room.obstacles)if(overlaps(o,room.lane))failures.push(`${type}/${level}: ${o.kind} blocks entry`);
    // Verify an actual opening through the front wall at walking height.
    const front=room.walls.find(w=>w.userData.wallSide==='front');front.updateMatrixWorld(true);
    ray.set(new THREE.Vector3(room.entry.x,a.floor+.9,room.entry.z+.3),new THREE.Vector3(0,0,-1));ray.far=.6;
    assert.equal(ray.intersectObject(front,true).length,0,`${type}/${level}: wall blocks door`);ray.far=Infinity;
    entrances++;
    room.group.traverse(o=>{if(o.geometry)o.geometry.dispose();});
  }
  model.group.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose();});
}
if(failures.length){console.error(failures.slice(0,35).join('\n'));console.error(`${failures.length} failures`);process.exit(1);}
console.log(`PASS: ${roofs} enclosed roofs, ${rays} coverage rays, ${entrances} aligned and unobstructed sauna entrances`);
