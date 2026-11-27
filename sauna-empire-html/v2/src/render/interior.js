// Sauna rooms follow fitted exterior envelopes and reserve a clear entrance route.
import * as THREE from 'three';
import { GB } from './builder.js';
import { buildModel } from './models.js';
import { levelInfo } from '../data/buildings.js';

const C={wood:'#b49470',cedar:'#997750',end:'#65513e',stone:'#656b65',linen:'#ddd6c7',metal:'#343d39'};
export function buildSaunaInterior(def,type,level=1,exterior=null,modules=[]) {
  modules=exterior?.development?.installed||modules;
  let shape=exterior?.architecture;
  if(!shape){
    const model=buildModel(type,level,modules);shape=model.anchors.architecture;
    model.group.traverse(o=>{if(o.geometry&&!o.userData.shared)o.geometry.dispose();if(o.material?.map){o.material.map.dispose();o.material.dispose();}});
  }
  const {w,cx,cz,floor,height:h,doorX,doorZ,doorWidth}=shape;
  const x0=cx-w/2,x1=cx+w/2,z0=cz-shape.d/2,z1=doorZ;
  const d=z1-z0,group=new THREE.Group(),b=new GB(),walls=[],obstacles=[];
  const timber=level>=3?'#c9b28d':C.wood;
  const laneWidth=Math.max(.74,doorWidth),lane={minX:doorX-laneWidth/2,maxX:doorX+laneWidth/2,minZ:z1-Math.min(1.04,d*.46),maxZ:z1+.15};
  const entry={x:doorX,z:doorZ,width:doorWidth,route:[{x:doorX,z:doorZ+.15},{x:doorX,z:lane.minZ}]};
  const obstacle=(kind,x,z,ww,dd)=>obstacles.push({kind,minX:x-ww/2,maxX:x+ww/2,minZ:z-dd/2,maxZ:z+dd/2});
  b.box(w,.15,d,C.end,{x:cx,z:(z0+z1)/2,y:floor-.15});
  const n=Math.ceil(w/.125),pitch=w/n;
  for(let i=0;i<n;i++)b.box(pitch-.006,.05,d,timber,{x:x0+(i+.5)*pitch,z:(z0+z1)/2,y:floor});
  for(const side of ['back','right','front','left']){
    const wall=new GB(),horizontal=side==='back'||side==='front',length=horizontal?w:d;
    const wallColor=type==='tent'?(level>=3?'#d8c7a4':'#e0d3b7'):level>=3?'#b69c77':C.cedar;
    const putPanel=(start,end)=>{
      if(end<=start)return;
      wall.box(horizontal?end-start:.11,h,horizontal?.11:end-start,wallColor,{x:horizontal?(start+end)/2:side==='left'?x0:x1,z:horizontal?(side==='back'?z0:z1):(start+end)/2,y:floor+.05});
      for(let t=start+.06;t<end;t+=.125)wall.box(horizontal?.01:.018,h-.08,horizontal?.018:.01,C.end,{x:horizontal?t:side==='left'?x0+.06:x1-.06,z:horizontal?(side==='back'?z0+.06:z1-.06):t,y:floor+.08});
    };
    if(side==='front'){
      putPanel(x0,doorX-doorWidth/2-.04);putPanel(doorX+doorWidth/2+.04,x1);
      wall.box(doorWidth+.18,.12,.15,C.end,{x:doorX,z:z1,y:floor+h-.12});
      for(const x of [doorX-doorWidth/2-.045,doorX+doorWidth/2+.045])wall.box(.08,h,.14,C.end,{x,z:z1,y:floor});
    }else putPanel(horizontal?x0:z0,horizontal?x1:z1);
    wall.box(horizontal?length+.1:.14,.1,horizontal?.14:length+.1,C.end,{x:horizontal?cx:side==='left'?x0:x1,z:horizontal?(side==='back'?z0:z1):(z0+z1)/2,y:floor+h});
    if(level>=3)wall.box(horizontal?length-.12:.025,.025,horizontal?.025:length-.12,'#d6b580',{x:horizontal?cx:side==='left'?x0+.065:x1-.065,z:horizontal?(side==='back'?z0+.065:z1-.065):(z0+z1)/2,y:floor+h-.16},'glow');
    const mesh=wall.build();mesh.userData.wallSide=side;group.add(mesh);walls.push(mesh);
  }
  // The mat and threshold make the actual entrance readable even in the open cutaway.
  b.box(doorWidth,.018,.32,'#716d5d',{x:doorX,z:z1-.18,y:floor+.052});
  b.box(doorWidth+.14,.035,.14,C.end,{x:doorX,z:z1,y:floor+.05});
  const cap=levelInfo(def,level).seats||6,rows=type==='arena'?4:2,seats=[];
  const benchSegments=[];
  for(let row=0;row<rows;row++){
    const z=z0+.3+row*(type==='arena'?.63:.55),y=floor+.48+(rows-1-row)*.36;
    const span=[x0+.12,x1-.12],ranges=z+.23>=lane.minZ?[[span[0],Math.min(span[1],lane.minX-.08)],[Math.max(span[0],lane.maxX+.08),span[1]]]:[span];
    for(const [left,right] of ranges){
      if(right-left<.28)continue;
      const length=right-left,x=(left+right)/2;
      for(let k=0;k<4;k++)b.box(length,.07,.105,timber,{x,z:z-.18+k*.115,y});
      for(const xx of [left+.08,right-.08])b.box(.075,y-floor,.35,C.end,{x:xx,z,y:floor+.05});
      obstacle('bench',x,z,length,.44);benchSegments.push({left,right,z,y,row});
      if(row===0)for(let k=0;k<3;k++)b.box(length,.065,.045,timber,{x,z:z0+.06,y:y+.2+k*.13});
    }
  }
  // Distribute each level's real capacity over the authored benches.
  for(let row=0;row<rows;row++){
    const segments=benchSegments.filter(q=>q.row===row),count=Math.floor(cap/rows)+(row<cap%rows?1:0);
    const span=segments.reduce((sum,q)=>sum+q.right-q.left,0);
    for(let i=0;i<count;i++){
      let offset=(i+.5)*span/count,seg=segments[segments.length-1];
      for(const q of segments){if(offset<=q.right-q.left){seg=q;break;}offset-=q.right-q.left;}
      const x=seg.left+offset;
      seats.push({x,z:seg.z,y:seg.y+.075,ry:0});
      if(level>=2)b.box(Math.min(.36,span/count*.8),.02,.33,C.linen,{x,z:seg.z,y:seg.y+.073});
    }
  }
  const preferRight=type==='tent'||type==='barrel',side=preferRight?1:doorX>=cx?-1:1;
  const heaterWidth=Math.min(.76,(side<0?lane.minX-x0:x1-lane.maxX)-.06);
  const stoveX=side<0?x0+heaterWidth/2+.03:x1-heaterWidth/2-.03,stoveZ=z1-.6;
  const stoves=[];
  const putHeater=(stoveX,heaterWidth)=>{
    const stoveSize=Math.min(level>=2?.58:.5,heaterWidth-.12);
  b.box(heaterWidth-.02,.06,.78,C.stone,{x:stoveX,z:stoveZ,y:floor+.055});obstacle('heater and guard',stoveX,stoveZ,heaterWidth,.8);
  stoves.push([stoveX,floor+.95,stoveZ]);
  b.box(stoveSize,.65,stoveSize,C.metal,{x:stoveX,z:stoveZ,y:floor+.12});
  b.box(.34,.23,.025,'#775030',{x:stoveX,z:stoveZ+stoveSize/2+.02,y:floor+.25});
  for(let i=0;i<5;i++)b.box(.025,.1,.025,'#ce8d51',{x:stoveX-.13+i*.065,z:stoveZ+stoveSize/2+.04,y:floor+.29},'glow');
  for(let i=0;i<(level>=2?12:9);i++)b.box(stoveSize*.27,.1,stoveSize*.27,i%2?'#858b7b':'#636e61',{x:stoveX-stoveSize*.3+(i%3)*stoveSize*.3,z:stoveZ-.16+Math.floor(i/3)%3*.16,y:floor+.77+Math.floor(i/9)*.09});
  for(const x of [stoveX-heaterWidth*.44,stoveX+heaterWidth*.44])b.box(.045,.68,.045,C.end,{x,z:stoveZ+.36,y:floor+.06});
  b.box(heaterWidth-.04,.05,.05,timber,{x:stoveX,z:stoveZ+.36,y:floor+.72});
  };
  putHeater(stoveX,heaterWidth);
  const targetHeaters=(type==='arena'?2:1)+(modules.includes('extraHeater')?1:0);
  for(const [left,right] of [[x0,lane.minX],[lane.maxX,x1]]){
    const width=Math.min(.76,right-left-.06);if(width<.43)continue;
    for(const x of [left+width/2+.03,right-width/2-.03]){
      if(stoves.length>=targetHeaters)break;
      if(stoves.some(p=>Math.abs(p[0]-x)<(width+heaterWidth)/2+.07))continue;
      putHeater(x,width);
    }
  }
  // Bucket stays on the heater side against the front wall, clear of every entrance.
  const bucketX=side<0?x0+.24:x1-.24,bucketZ=z1-.14;
  b.box(.25,.24,.24,C.end,{x:bucketX,z:bucketZ,y:floor+.055});obstacle('bucket',bucketX,bucketZ,.27,.26);
  b.box(.2,.02,.19,'#8ba8a3',{x:bucketX,z:bucketZ,y:floor+.275},'water');
  b.box(.035,.035,.26,timber,{x:bucketX,z:bucketZ,y:floor+.33});
  if(modules.includes('ritualStation')){
    const shelfX=side<0?x0+.24:x1-.24;
    for(const y of [1.12,1.46])b.box(.38,.045,.18,C.end,{x:shelfX,z:z1-.12,y:floor+y});
    for(let i=0;i<3;i++)b.box(.07,.18,.07,i%2?'#789b94':'#ad745b',{x:shelfX-.11+i*.11,z:z1-.15,y:floor+1.51});
  }
  group.add(b.build());
  const glow=new THREE.PointLight('#f0be7d',3.2,8,2);glow.position.set(cx,floor+1.65,cz);group.add(glow);
  return {group,walls,seats,stoves,stove:[stoveX,floor+.95,stoveZ],floor,w,d,cx,cz,entry,lane,obstacles,architecture:shape};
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
