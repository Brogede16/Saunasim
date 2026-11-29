import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BUILDINGS,levelInfo,occupiedFootprint} from '../src/data/buildings.js';
import {buildModel} from '../src/render/models.js';
import {collectLights,LocalLighting} from '../src/render/illumination.js';
import {seasonAt} from '../src/core/seasons.js';
import {sample} from '../src/render/palette.js';
import {fmtCountdown,REAL_RATE} from '../src/core/clock.js';
import {Game} from '../src/sim/game.js';
import {newGame,makeOffer,validSave} from '../src/sim/state.js';
import {makeMaster,guestLook} from '../src/data/people.js';
import {People} from '../src/render/people.js';
import {RNG} from '../src/core/rng.js';
import {validate} from '../src/world/placement.js';

const winter=seasonAt(22),summer=seasonAt(8);
assert.equal(winter.id,'winter');assert.equal(seasonAt(29).id,'spring');
assert.ok(sample('forest',17,winter).night>.8);
assert.equal(sample('forest',17,summer).night,0);
assert.equal(fmtCountdown(REAL_RATE*65),'1m 5s');
assert.equal(fmtCountdown(0),'0s');

for(const type of ['reception','changing']){
  const def=BUILDINGS[type],base=buildModel(type,1),last=buildModel(type,4);
  const size=m=>new THREE.Box3().setFromObject(m.group).getSize(new THREE.Vector3());
  assert.ok(size(last).x>size(base).x*1.15,`${type} really expands`);
  assert.equal(levelInfo(def,4).lockers,50);
  assert.ok(occupiedFootprint(def,1)[0]>=def.fp[0]*.75,'bounded growth reservation');
  for(let level=1;level<=4;level++){
    const m=buildModel(type,level),bounds=new THREE.Box3().setFromObject(m.group);
    assert.ok(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))<=def.fp[0]/2+.001);
    assert.ok(Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z))<=def.fp[1]/2+.001);
  }
}
// A new neighbour may not take the reserved strip even before the side room exists.
const flat={waterLevel:-2,inPlot:()=>true,height:()=>0,entry:{x:-20,z:-20}};
assert.equal(validate(flat,'planter',2.7,0,0,[{id:'reception',type:'reception',x:0,z:0,rot:0,level:1}],[]).ok,false);

for(const [type,def] of Object.entries(BUILDINGS))for(let level=1;level<=def.levels.length;level++){
  if(type==='birch'||type==='pine')continue; // Tree crowns intentionally overhang their trunk footprints.
  const {group}=buildModel(type,level),bounds=new THREE.Box3().setFromObject(group);
  assert.ok(bounds.min.x>=-def.fp[0]/2-.001&&bounds.max.x<=def.fp[0]/2+.001,`${type}/${level} width`);
  assert.ok(bounds.min.z>=-def.fp[1]/2-.001&&bounds.max.z<=def.fp[1]/2+.001,`${type}/${level} depth`);
}
const fire1=buildModel('firepit',1),fire3=buildModel('firepit',3);
const flame=m=>{const mesh=m.group.children.find(o=>o.userData.layer==='fire');mesh.geometry.computeBoundingBox();return mesh.geometry.boundingBox.getSize(new THREE.Vector3());};
assert.ok(flame(fire3).y>flame(fire1).y*1.4);assert.ok(flame(fire3).x>flame(fire1).x*1.4);
const container=buildModel('container',3,['extraHeater','ritualStation']);
assert.ok(container.anchors.chimney&&container.anchors.extraChimney);
// Every exposed firewood end must be cut and coloured identically from either side.
// The owner caught the previous one-sided end treatment in the visual review.
const wood=buildModel('woodstore',1).group;wood.updateMatrixWorld(true);
const woodRay=new THREE.Raycaster();
for(let row=0;row<6;row++)for(let col=0;col<7;col++){
  const x=-.55+col*.18+(row%2?.012:-.012),y=.205+row*.163,hits=[];
  for(const end of [-1,1]){
    woodRay.set(new THREE.Vector3(x,y,end*2),new THREE.Vector3(0,0,-end));
    const hit=woodRay.intersectObject(wood,true)[0];assert.ok(hit,'firewood end exists');
    assert.ok(Math.abs(Math.abs(hit.point.z)-.243)<.002,'cut face reaches the end of the log');
    const g=hit.object.geometry,c=g.getAttribute('color'),p=g.getAttribute('position'),idx=g.index;
    const ids=[0,1,2].map(i=>idx?idx.getX(hit.faceIndex*3+i):hit.faceIndex*3+i);
    const triangle=ids.map(i=>new THREE.Vector3().fromBufferAttribute(p,i));
    const weights=new THREE.Triangle(...triangle).getBarycoord(hit.point,new THREE.Vector3());
    hits.push([0,1,2].map(channel=>ids.reduce((sum,id,i)=>sum+c.array[id*3+channel]*weights.getComponent(i),0)));
  }
  for(let channel=0;channel<3;channel++)assert.ok(Math.abs(hits[0][channel]-hits[1][channel])<.002,'both firewood ends have the same plain cut surface');
}
container.group.position.set(12,2,-8);const sources=collectLights(container.group);
assert.ok(sources.length>0&&sources.every(q=>q.position.x>8&&q.position.y>2));
const lights=new LocalLighting(new THREE.Scene());
lights.update(sources,1,new THREE.Vector3(12,0,-8),0);assert.ok(lights.lights.some(l=>l.intensity>0));
lights.update(sources,0,new THREE.Vector3(),0);assert.ok(lights.lights.every(l=>l.intensity===0));

const game=new Game(newGame(makeOffer('forest',345),'Fixed clock QA',makeMaster(55,1)));
game.state.cash=100000;
const target={id:'job1',type:'container',x:10,z:0,rot:0,level:1,built:false,progress:40};
const other={id:'job2',type:'changing',x:-10,z:0,rot:0,level:1,built:false,progress:55};
game.venue.buildings.push(target,other);game.rebuild();
const time=game.totalMinutes(),at=game.state.clock.at,cash=game.state.cash,quote=game.rushQuote(target.id),costs=game.venue.today.other;
assert.equal(game.rushConstruction(target.id).ok,true);
assert.equal(game.state.cash,cash-quote.cost);assert.equal(game.venue.today.other,costs+quote.cost);
assert.equal(game.totalMinutes(),time);assert.equal(game.state.clock.at,at);assert.equal(other.progress,55);assert.equal(other.built,false);
assert.equal(target.built,true);assert.equal(target.level,1);
const paid=game.state.cash;assert.equal(game.rushConstruction(target.id).ok,false);assert.equal(game.state.cash,paid);
game.state.cash=0;assert.equal(game.rushConstruction(other.id).ok,false);assert.equal(other.progress,55);
game.state.cash=100000;
target.level=2;target.upgrading=true;target.upgradeModule='extraHeater';target.progress=35;
assert.equal(game.rushConstruction(target.id).ok,true);assert.equal(target.level,2);assert.ok(target.modules.includes('extraHeater'));
assert.equal(game.rushConstruction('__missing').ok,false);
assert.equal(validSave(JSON.parse(JSON.stringify(game.state))),true);
const restored=new Game(JSON.parse(JSON.stringify(game.state)));assert.equal(restored.venue.buildings.find(b=>b.id==='job2').progress,55);
const reception=game.venue.buildings.find(b=>b.type==='reception');reception.level=3;game.rebuild();
assert.equal(game.upgrade(reception.id).ok,true);assert.equal(game.rushConstruction(reception.id).ok,true);
assert.equal(reception.level,4);assert.equal(levelInfo(BUILDINGS.reception,reception.level).lockers,50);
assert.equal(game.upgrade(reception.id).ok,false,'the three service upgrades stop at level four');

const people=new People(),rng=new RNG(78);
const person=people.add(guestLook(rng));
for(const pose of ['walk','sit','lie','drink','warmHands','shiver']){
  person.pose=pose;person.coat=pose==='walk';people.applyColors(person);people.update(1);
  for(const mesh of Object.values(people.meshes))assert.ok(Array.from(mesh.instanceMatrix.array).every(Number.isFinite));
}
console.log('PASS: compact reserved growth, all model bounds, larger flames, container modules, seasonal dusk, real surface lights, detailed guest poses, fixed-clock rush accounting/duplicates/funding/module/save lifecycle');
