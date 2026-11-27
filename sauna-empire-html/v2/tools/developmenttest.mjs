import assert from 'node:assert/strict';
import {Game} from '../src/sim/game.js';
import {newGame,makeOffer,validSave} from '../src/sim/state.js';
import {BUILDINGS} from '../src/data/buildings.js';
import {makeMaster} from '../src/data/people.js';
import {moduleOptions,moduleInfo,moduleUpkeep,materialCost,investedIn} from '../src/data/building-modules.js';
import {buildModel} from '../src/render/models.js';
import {buildSaunaInterior} from '../src/render/interior.js';
import {venueFit,saunasOf} from '../src/sim/gussim.js';
import {toWorld} from '../src/world/placement.js';

const overlaps=(a,b)=>a.maxX>b.minX+1e-5&&a.minX<b.maxX-1e-5&&a.maxZ>b.minZ+1e-5&&a.minZ<b.maxZ-1e-5;
let rooms=0;
for(const [type,def] of Object.entries(BUILDINGS)){
  if(def.kind!=='sauna')continue;
  const modules=moduleOptions(type).filter(m=>m.id!=='saunaAnnex').map(m=>m.id);
  for(let level=2;level<=3;level++){
    const model=buildModel(type,level,modules),room=buildSaunaInterior(def,type,level,model.anchors);
    assert.equal(room.stoves.length,(type==='arena'?2:1)+(modules.includes('extraHeater')?1:0),type+' real stove count');
    for(const o of room.obstacles)assert.ok(!overlaps(o,room.lane),type+' '+o.kind+' blocks doorway');
    if(modules.includes('extraHeater'))assert.ok(model.anchors.extraChimney?.every(Number.isFinite),type+' actual extra chimney');
    for(const group of [model.group,room.group])group.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose();});rooms++;
  }
}
function fixture(){
  const state=newGame(makeOffer('forest',4242),'Development test',makeMaster(77,1));state.cash=200000;state.venues[0].plotLevel=3;
  const game=new Game(state);game.venue.removedTrees=game.site.plotTrees.map(t=>t.id);game.rebuild();
  state.goals.done.push('develop1','annex1');
  for(let x=-15;x<=15;x+=3)for(let z=-15;z<=15;z+=3){
    if(!game.tryPlace('tent',x,z,0).ok)continue;
    const def=BUILDINGS.tent,dx=def.fp[0]+1.2,proposed={id:'prospective',type:'tent',x,z,rot:0};
    // Verify an entire real pair fits before choosing the fixture position.
    game.venue.buildings.push(proposed);const free=game.tryPlace('tent',x-dx,z,0).ok||game.tryPlace('tent',x+dx,z,0).ok;game.venue.buildings.pop();
    if(!free)continue;
    const result=game.place('tent',x,z,0);assert.ok(result.ok);result.b.built=true;result.b.progress=0;game.rebuild();return {game,b:result.b};
  }
  throw new Error('No legal twin-sauna fixture found');
}
const {game:g,b}=fixture();
for(const id of ['missing','__proto__','constructor'])assert.equal(g.develop(b.id,id).ok,false);
let cash=g.state.cash;assert.equal(g.develop(b.id,'extraHeater').ok,false);assert.equal(g.state.cash,cash,'level gate must not charge');
b.level=2;g.state.cash=100;assert.equal(g.develop(b.id,'extraHeater').ok,false);assert.equal(g.state.cash,100,'funding gate must not charge');g.state.cash=cash;
assert.ok(g.develop(b.id,'extraHeater').ok);assert.equal(g.state.cash,cash-9000);assert.equal(b.level,2);assert.ok(validSave(structuredClone(g.state)),'save in-progress module');assert.ok(!b.modules?.includes('extraHeater'),'not active before construction');
assert.equal(g.develop(b.id,'extraHeater').ok,false,'cannot buy twice during construction');
g.construction(40);assert.ok(b.modules.includes('extraHeater'));assert.equal(b.level,2,'module construction must not invent level 4');assert.equal(moduleUpkeep(b),90);
cash=g.state.cash;assert.equal(g.develop(b.id,'extraHeater').ok,false);assert.equal(g.state.cash,cash,'installed module cannot be charged twice');
const p={...g.venue.programs[0],heat:'High-Heat Finale',intent:'Show Journey',finish:'No Added Finish'};
const before=venueFit(g.venue,p,{...b,modules:[]}),after=venueFit(g.venue,p,b);assert.ok(after.score>before.score);assert.ok(after.reasons.some(r=>r.text.includes('extra stove')));
const quiet={...p,heat:'Gentle Build'};assert.equal(venueFit(g.venue,quiet,b).score,venueFit(g.venue,quiet,{...b,modules:[]}).score,'stove must not be a universal score multiplier');
assert.ok(g.develop(b.id,'ritualStation').ok);g.construction(30);assert.equal(materialCost(100,b),80);assert.equal(moduleUpkeep(b),110);
assert.equal(investedIn(BUILDINGS.tent,b),BUILDINGS.tent.cost+BUILDINGS.tent.levels[1].cost+15500);
b.level=3;g.rebuild();
// Fully obstruct both annex candidates: refuse without charging or creating a child.
const blockers=[];for(const side of [-1,1]){const [x,z]=toWorld(side*(BUILDINGS.tent.fp[0]+1.2),0,b.x,b.z,b.rot);const q={id:'block'+side,type:'cabin',x,z,rot:b.rot,level:1,built:true,progress:0};blockers.push(q);g.venue.buildings.push(q);}
cash=g.state.cash;const count=g.venue.buildings.length;assert.equal(g.develop(b.id,'saunaAnnex').ok,false);assert.equal(g.state.cash,cash);assert.equal(g.venue.buildings.length,count);
g.venue.buildings=g.venue.buildings.filter(q=>!blockers.includes(q));g.rebuild();
const saunasBefore=saunasOf(g.venue).length,result=g.develop(b.id,'saunaAnnex');assert.ok(result.ok,result.reason);const child=result.b;
assert.equal(g.state.cash,cash-moduleInfo('saunaAnnex',BUILDINGS.tent).cost);assert.equal(child.parentId,b.id);assert.equal(saunasOf(g.venue).length,saunasBefore,'new room is unavailable while building');
g.construction(80);assert.equal(saunasOf(g.venue).length,saunasBefore+1);assert.ok(g.facilities.has(child.id));assert.equal(g.facilities.get(child.id).cap,BUILDINGS.tent.seats);
// Two real rooms and two real masters can carry simultaneous sessions.
g.venue.staff.push({...makeMaster(443,1),hiredDay:g.day,sessionsToday:0});
g.venue.programs=[{...p,id:'one',saunaId:b.id,sessions:2},{...p,id:'two',saunaId:child.id,sessions:2}];g.ensureSchedule(true);
assert.ok(g.schedule.slots.some(s=>s.saunaId===child.id));assert.ok(g.schedule.slots.some(s=>s.saunaId===b.id));
assert.ok(g.schedule.slots.some(a=>g.schedule.slots.some(c=>a.saunaId!==c.saunaId&&a.masterId!==c.masterId&&a.t<c.t+c.room&&c.t<a.t+a.room)),'independent rooms support actual parallel gus slots');
assert.ok(validSave(JSON.parse(JSON.stringify(g.state))),'module and annex save loads');
const invalid=structuredClone(g.state);invalid.venues[0].buildings[0].modules=['unknown-module'];assert.equal(validSave(invalid),false);
assert.equal(g.move(b.id,b.x+1,b.z,b.rot).ok,false,'attached family cannot stretch its bridge by moving only the parent');
const removal=g.remove(child.id);assert.ok(removal.ok);assert.ok(!b.modules.includes('saunaAnnex'));assert.equal(g.venue.buildings.some(q=>q.id===child.id),false);
const inactive=structuredClone(g.venue);inactive.id='inactive';const project=inactive.buildings.find(q=>q.id===b.id);project.level=3;project.modules=['ritualStation'];project.upgrading=true;project.upgradeModule='extraHeater';project.progress=10;g.state.venues.push(inactive);
g.settleOthers();assert.equal(project.level,3,'inactive venue module must not become level 4');assert.ok(project.modules.includes('extraHeater'));assert.equal(project.upgradeModule,undefined);assert.ok(validSave(g.state));
console.log(`PASS: ${rooms} developed sauna interiors, real stove/chimney counts, clear doors, purchase/construction gates, targeted gus fit, material savings, blocked annex rollback, independent parallel rooms, save recovery and removal cleanup`);
