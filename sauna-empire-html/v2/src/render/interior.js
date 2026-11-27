// Render-only sauna cutaways. Seat assignments come from real facility occupancy.
import * as THREE from 'three';
import { GB } from './builder.js';
import { levelInfo } from '../data/buildings.js';

const C = { wood:'#b49470', cedar:'#997750', end:'#65513e', joint:'#51483d', stone:'#656b65', linen:'#ddd6c7', metal:'#343d39', brass:'#a59062' };

export function buildSaunaInterior(def, type, level=1) {
  const group = new THREE.Group(), b = new GB();
  const w=Math.max(2.1,def.fp[0]-.3), d=Math.max(2.2,def.fp[1]-.65);
  const floor=type==='floating'?.8:.2, h=type==='arena'?3.6:2.45;
  const x0=-w/2,x1=w/2,z0=-d/2,z1=d/2;
  b.box(w,.22,d,C.end,{y:floor-.22});
  const n=Math.ceil(w/.125),pitch=w/n;
  for(let i=0;i<n;i++) b.box(pitch-.008,.055,d-.06,i%4===0?'#a58563':C.wood,{x:x0+(i+.5)*pitch,y:floor,z:0});
  const walls=[];
  for(const side of ['back','right','front','left']) {
    const wall = new GB(), horizontal=side==='back'||side==='front', length=horizontal?w:d;
    const count=Math.ceil(length/.125),p=length/count;
    for(let i=0;i<count;i++) {
      const t=-length/2+(i+.5)*p;
      wall.box(horizontal?p-.006:.12,h,horizontal?.12:p-.006,i%5===0?'#9a754d':C.cedar,
        {x:horizontal?t:side==='left'?x0:x1,z:horizontal?(side==='back'?z0:z1):t,y:floor+.055});
    }
    wall.box(horizontal?length+.12:.16,.12,horizontal?.16:length+.12,C.end,
      {x:horizontal?0:side==='left'?x0:x1,z:horizontal?(side==='back'?z0:z1):0,y:floor+h});
    const mesh=wall.build(); mesh.userData.wallSide=side;group.add(mesh);walls.push(mesh);
  }
  const backZ=z0+.43, lowerZ=z0+1.1, upperY=floor+.94, lowerY=floor+.5;
  // Two-tier open benches with slats, legs, backrests and linen pads.
  const bench=(cx,z,length,y)=>{
    const slats=Math.ceil(.62/.125);
    for(let k=0;k<slats;k++) b.box(length,.075,.11,k%2?C.wood:'#c4a580',{x:cx,z:z-.25+k*.125,y});
    for(const x of [cx-length/2+.16,cx+length/2-.16]) b.box(.09,y-floor,.43,C.end,{x,z,y:floor+.06});
    for(const x of [cx-length*.28,cx+length*.28]) b.box(.46,.025,.43,C.linen,{x,z,y:y+.078});
  };
  bench(0,backZ,w-.35,upperY);
  bench(0,lowerZ,w-.35,lowerY);
  for(let i=0;i<3;i++) b.box(w-.38,.065,.05,C.wood,{z:z0+.1,y:upperY+.23+i*.14});
  const stoveX=x0+.48,stoveZ=z1-.57;
  b.box(.78,.08,.85,C.stone,{x:stoveX,z:stoveZ,y:floor+.06});
  b.box(.55,.72,.58,C.metal,{x:stoveX,z:stoveZ,y:floor+.14});
  b.box(.36,.25,.025,'#775030',{x:stoveX,z:stoveZ+.305,y:floor+.27});
  for(let i=0;i<5;i++) b.box(.027,.12,.03,'#ce8d51',{x:stoveX-.14+i*.07,z:stoveZ+.325,y:floor+.31},'glow');
  for(let i=0;i<9;i++) b.box(.15,.1+(i%3)*.02,.15,i%2?'#858b7b':'#636e61',
    {x:stoveX-.18+(i%3)*.18,z:stoveZ-.18+Math.floor(i/3)*.18,y:floor+.86});
  // Guard rail, water bucket, ladle and a small warm wall fitting.
  for(const x of [stoveX-.43,stoveX+.43]) b.box(.055,.78,.055,C.end,{x,z:stoveZ+.46,y:floor+.06});
  b.box(.92,.055,.055,C.wood,{x:stoveX,z:stoveZ+.46,y:floor+.8});
  b.box(.32,.26,.32,C.end,{x:stoveX+.78,z:stoveZ+.1,y:floor+.06});
  b.box(.25,.025,.25,'#8ba8a3',{x:stoveX+.78,z:stoveZ+.1,y:floor+.3},'water');
  b.box(.04,.04,.48,C.wood,{x:stoveX+.85,z:stoveZ+.1,y:floor+.39});
  b.box(.18,.28,.12,'#bd935f',{x:x1-.18,z:z0+.17,y:floor+1.65},'glow');
  const fixtures=b.build(); group.add(fixtures);
  const glow=new THREE.PointLight('#f0be7d',3.2,8,2);glow.position.set(0,floor+1.8,-.1);group.add(glow);
  const cap=levelInfo(def,level).seats||6,cols=Math.ceil(cap/2),rows=Math.min(2,cap);
  const seats=[];
  for(let row=0;row<rows;row++) for(let col=0;col<cols && seats.length<cap;col++)
    seats.push({x:x0+.35+(col+.5)*(w-.7)/cols,z:row===0?backZ:lowerZ,y:(row===0?upperY:lowerY)+.08,ry:0});
  return {group,walls,seats,stove:[stoveX,floor+1.0,stoveZ],floor,w,d};
}

export function cutawayCandidate(buildings, target, distance, previousId=null) {
  let best=null,bestScore=Infinity;
  for(const b of buildings) {
    const def=b.def;
    if(def?.kind!=='sauna'||!b.built||b.upgrading) continue;
    const size=Math.max(...def.fp),limit=Math.max(27,Math.min(42,size*5.5));
    const hysteresis=b.id===previousId?1.13:1;
    const near=Math.hypot(b.x-target.x,b.z-target.z);
    if(distance>limit*hysteresis||near>Math.max(2,size*.63)*hysteresis)continue;
    const score=near/size;
    if(score<bestScore){best=b.id;bestScore=score;}
  }
  return best;
}
