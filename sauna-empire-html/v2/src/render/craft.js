// Small, authored constructions. Capacity adds real volumes inside a compact reserved plot.
import * as THREE from 'three';
import {GB} from './builder.js';

function beam(b,from,to,width,color) {
  const a=new THREE.Vector3(...from),v=new THREE.Vector3(...to).sub(a);
  const g=new THREE.BoxGeometry(width,v.length(),width);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
  g.translate(...a.addScaledVector(v,.5).toArray());b.add(g,color);g.dispose();
}
// Small fittings need finer facets than a structural 12.5 cm block, or cups become cubes.
function fitting(b,r,h,color,o={},layer){
  const g=new THREE.CylinderGeometry(r,r,h,10);
  b.add(g,color,{...o,y:(o.y||0)+(o.center?0:h/2)},layer);g.dispose();
}
function foldedTowel(b,x,y,z,C,color=C.offwhite){
  for(let i=0;i<3;i++){
    b.box(.31,.035,.22,color,{x,y:y+i*.038,z});
    b.box(.29,.008,.018,C.linen,{x,y:y+i*.038+.025,z:z+.105});
  }
}
function robeRail(C){
  const b=new GB(),x=-.32,cloth='#e5e2d6',edge='#f5f0e6';
  for(const px of [-.65,.65]){
    b.box(.09,1.77,.09,C.woodDark,{x:px,y:.04});
    b.box(.13,.065,.48,C.woodDark,{x:px});
  }
  b.box(1.48,.11,.12,C.wood,{y:1.72});
  // Hook, neck and triangular hanger are physically connected to the rail.
  beam(b,[x,1.76,0],[x,1.65,.16],.035,C.brass);
  for(let i=0;i<10;i++){
    const a=-Math.PI*.25+i*Math.PI*.15,next=a+Math.PI*.15;
    beam(b,[x+Math.cos(a)*.042,1.605+Math.sin(a)*.042,.16],[x+Math.cos(next)*.042,1.605+Math.sin(next)*.042,.16],.012,C.metal);
  }
  beam(b,[x,1.565,.16],[x,1.49,.16],.012,C.metal);
  for(const dx of [-.205,.205])beam(b,[x,1.49,.16],[x+dx,1.36,.16],.018,C.woodMid);
  beam(b,[x-.205,1.36,.16],[x+.205,1.36,.16],.018,C.woodMid);
  // A flared hem, dropped sleeves and a tied belt give an unmistakable bathrobe silhouette.
  b.box(.37,.67,.095,cloth,{x,y:.61,z:.17});
  b.box(.42,.12,.105,cloth,{x,y:.5,z:.175});
  b.box(.41,.105,.10,cloth,{x,y:1.275,z:.17});
  for(const side of [-1,1]){
    beam(b,[x+side*.2,1.3,.17],[x+side*.285,.98,.2],.125,cloth);
    b.box(.13,.045,.13,edge,{x:x+side*.28,y:.97,z:.2});
    beam(b,[x+side*.075,1.37,.235],[x+side*.025,1.13,.24],.037,edge);
  }
  b.box(.012,.39,.012,C.linen,{x:x+.025,y:.52,z:.23});
  b.box(.39,.04,.025,C.linen,{x,y:.965,z:.237});
  b.box(.065,.055,.045,edge,{x:x+.04,y:.954,z:.255});
  beam(b,[x+.045,.96,.27],[x+.15,.78,.27],.028,C.linen);
  beam(b,[x+.03,.95,.27],[x-.035,.79,.27],.028,edge);
  // One contrasting towel folds continuously over a separate lower bar.
  b.box(.49,.045,.045,C.brass,{x:.365,y:1.31,z:.12});
  beam(b,[.6,1.31,.12],[.65,1.35,0],.035,C.brass);
  b.box(.35,.61,.028,C.teal,{x:.365,y:.7,z:.15});
  b.box(.35,.39,.025,C.teal,{x:.365,y:.92,z:.09});
  b.box(.35,.035,.085,C.teal,{x:.365,y:1.3,z:.12});
  for(const y of [.735,.78])b.box(.33,.014,.008,edge,{x:.365,y,z:.169});
  for(const px of [.225,.5])b.box(.01,.5,.008,'#94b2a6',{x:px,y:.79,z:.17});
  b.box(.53,.06,.29,C.wood,{x:.37,y:.28,z:.005});
  for(const px of [.15,.59])b.box(.04,.26,.04,C.woodDark,{x:px,y:.04,z:0});
  foldedTowel(b,.37,.34,.005,C);
  return {b,a:{}};
}
function drinkingWater(C){
  const b=new GB(),x=-.235,z=-.045,top=1.02;
  boards(b,.92,.94,.58,0,.055,0,C,C.woodDark);
  for(const px of [-.4,.4])for(const pz of [-.24,.24])b.box(.09,.065,.09,C.char,{x:px,z:pz});
  b.box(1.08,.065,.74,C.stone,{y:top-.065});
  // Filled glass jar with a solid base and lid. Water is geometry, not an invisible pane.
  fitting(b,.233,.045,C.metal,{x,y:top+.01,z});
  fitting(b,.215,.52,'#cbdcd4',{x,y:top+.055,z},'glass');
  fitting(b,.192,.435,'#79b8bd',{x,y:top+.065,z},'water');
  fitting(b,.192,.008,'#b3ddd6',{x,y:top+.502,z},'water');
  for(const dx of [-.194,.194])b.box(.013,.52,.018,'#b6ccc5',{x:x+dx,y:top+.055,z:z+.075});
  fitting(b,.232,.035,C.metal,{x,y:top+.575,z});
  fitting(b,.237,.04,C.woodDark,{x,y:top+.61,z});
  b.box(.12,.045,.045,C.char,{x,y:top+.65,z});
  // Connected barrel tap, upright lever and downturned spout over a slotted drip tray.
  fitting(b,.043,.09,C.brass,{x,y:top+.18,z:.205,rx:Math.PI/2,center:true});
  b.box(.06,.055,.115,C.metal,{x,y:top+.152,z:.255});
  fitting(b,.025,.1,C.metal,{x,y:top+.085,z:.31});
  b.box(.023,.09,.025,C.brass,{x,y:top+.205,z:.246});
  b.box(.09,.025,.045,C.char,{x,y:top+.285,z:.246});
  b.box(.29,.016,.16,C.metal,{x,y:top+.005,z:.285});
  for(let i=0;i<5;i++)b.box(.026,.008,.125,C.stoneDark,{x:x-.11+i*.055,y:top+.021,z:.285});
  // Two open cups and a visible clean-cup stack to the right of the jar.
  for(const [cx,cz] of [[.23,.18],[.37,-.045]]){
    fitting(b,.068,.14,C.offwhite,{x:cx,y:top+.006,z:cz});
    fitting(b,.052,.006,'#617b76',{x:cx,y:top+.143,z:cz});
    fitting(b,.069,.012,C.white,{x:cx,y:top+.136,z:cz});
    fitting(b,.051,.007,'#7ca7a5',{x:cx,y:top+.149,z:cz});
  }
  for(let i=0;i<3;i++)fitting(b,.066,.025,C.offwhite,{x:.25,y:top+.006+i*.023,z:-.21});
  // A small water-drop plaque helps at park zoom; the silhouette also works without lettering.
  b.box(.24,.22,.025,'#496962',{x:0,y:.65,z:.306});
  const drop=new THREE.Shape();drop.moveTo(0,.075);drop.quadraticCurveTo(-.075,-.005,-.044,-.043);drop.quadraticCurveTo(0,-.092,.044,-.043);drop.quadraticCurveTo(.075,-.005,0,.075);
  const icon=new THREE.ShapeGeometry(drop,6);b.add(icon,C.offwhite,{y:.765,z:.324,shade:false});icon.dispose();
  return {b,a:{label:{text:'DRINKING WATER',x:0,y:.43,z:.326,w:.73,h:.115}}};
}
function boards(b,w,h,d,x,y,z,C,color=C.wood) {
  b.box(w,h,d,color,{x,y,z});
  const n=Math.round(w/.125);
  for(let i=0;i<n;i++)b.box(.01,h-.05,.015,color===C.offwhite?C.grey:C.woodDark,{x:x-w/2+(i+.5)*w/n,y:y+.025,z:z+d/2+.008});
}
function lamp(b,x,y,z,C) {
  b.box(.19,.28,.14,C.char,{x,y,z});b.box(.11,.18,.16,'#f2c48c',{x,y:y+.045,z:z+.01},'glow');
  b.box(.24,.045,.2,C.metal,{x,y:y+.28,z});
}
function pane(b,x,y,z,w,h,C) {
  b.box(w,h,.035,'#b9cfc6',{x,y,z},'glass');
  for(const xx of [x-w/2,x+w/2])b.box(.055,h+.08,.085,C.char,{x:xx,y:y-.04,z});
  for(const yy of [y-.04,y+h])b.box(w+.06,.055,.085,C.char,{x,y:yy,z});
}
function doorway(b,x,y,z,C,w=.88) {
  b.box(w+.14,2.03,.08,C.char,{x,y,z});pane(b,x,y+.06,z+.05,w,1.91,C);
  b.box(.035,.25,.06,C.brass,{x:x+w*.34,y:y+.9,z:z+.11});
}
function pillow(b,x,y,z,C,color=C.cushion) {
  // Stepped, softened cloth with a compressed edge, never a giant rectangular brick.
  b.box(.46,.07,.5,color,{x,y,z});b.box(.38,.065,.43,color,{x,y:y+.055,z});
  b.box(.27,.03,.31,C.linen,{x,y:y+.105,z});
  for(const dx of [-.2,.2])b.box(.012,.012,.43,C.linen,{x:x+dx,y:y+.06,z});
}
function service(type,level,C) {
  const b=new GB(),reception=type==='reception',baseW=reception?3.55:3.85,step=.59;
  const width=baseW+Math.min(level-1,2)*step,depth=2.72+(level>=4?.25:0),front=1.12;
  const back=front-depth,centre=(front+back)/2,y=.22,height=reception?2.55:2.4;
  b.box(width+.24,.2,depth+.65,C.concrete,{z:centre+.18});
  // Base room and two attached volumes have their own facade rhythm and roof seams.
  const modules=[{x:0,w:baseW}];
  if(level>=2)modules.push({x:-baseW/2-step/2,w:step});
  if(level>=3)modules.push({x:baseW/2+step/2,w:step});
  for(const m of modules){
    boards(b,m.w,height,depth,m.x,y,centre,C,reception?C.offwhite:C.wood);
    b.box(m.w+.16,.16,depth+.18,C.char,{x:m.x,y:y+height,z:centre});
    b.box(.05,height,.05,C.char,{x:m.x+m.w/2,y,z:front+.03});
    if(m.w<1){pane(b,m.x,1.6,front+.04,m.w-.16,.48,C);lamp(b,m.x,1.12,front+.12,C);}
  }
  const entryX=reception?.55:-1.2,entryZ=reception?1.13:1.43;
  doorway(b,entryX,y,entryZ,C);
  if(!reception)doorway(b,1.2,y,entryZ,C);
  if(reception){
    pane(b,-.7,1.04,front+.05,1.17,1.1,C);
    b.box(1.25,.07,.29,C.woodDark,{x:-.7,y:1.02,z:front+.14});
    b.box(.16,.21,.1,C.metal,{x:-.6,y:1.1,z:front+.13});
    b.box(2.42,.43,.1,'#2f4a3a',{x:.1,y:2.65,z:front+.14});
  }else{
    pane(b,0,1.55,front+.06,.65,.48,C);
    for(const x of [-.64,.64])b.box(.065,.13,.13,C.brass,{x,y:1.37,z:front+.12});
    b.box(1.45,.08,.36,C.wood,{y:.46,z:1.47});
    for(const x of [-.54,.54])b.box(.075,.44,.32,C.char,{x,z:1.47});
  }
  // Exactly ten physical locker doors per bank, visible through side glazing.
  const lockerBanks=2+Math.min(level-1,3);
  for(let bank=0;bank<lockerBanks;bank++)for(let col=0;col<5;col++)for(let row=0;row<2;row++){
    const x=-baseW/2+.23+col*.3+(bank%2)*.12,z=back+.11+Math.floor(bank/2)*.32;
    b.box(.28,.72,.22,bank%2?C.woodMid:C.wood,{x,y:.3+row*.77,z});
    b.box(.035,.05,.025,C.brass,{x:x+.08,y:.58+row*.77,z:z+.13});
  }
  if(level>=2){
    for(let i=0;i<5;i++)b.box(.15,.055,.035,C.brass,{x:-1+i*.4,y:1.53,z:back-.03});
    b.box(1.85,.1,.4,C.wood,{x:-.35,y:.47,z:back-.12});
  }
  if(level>=3){
    for(let i=0;i<3;i++)b.box(.46,.055,.3,C.linen,{x:1.3,y:.42+i*.06,z:1.47});
    lamp(b,-baseW/2-.35,1.25,front+.1,C);lamp(b,baseW/2+.35,1.25,front+.1,C);
    b.box(1.3,.045,.055,'#f0c48b',{y:2.66,z:front+.1},'glow');
  }
  if(level>=4){
    // A low utility room grows backwards by just 25 cm. Its full area was reserved on placement.
    b.box(width-.3,.32,.7,C.charLight,{y:y+height+.16,z:back+.4});
    for(const x of [-.48,0,.48])b.box(.34,.14,.025,C.metal,{x,y:y+height+.25,z:back+.77});
    b.box(.46,1,.36,C.woodDark,{x:1.35,y:.22,z:1.46});
    for(let i=0;i<4;i++)b.box(.37,.045,.29,C.linen,{x:1.35,y:1.24+i*.05,z:1.46});
  }
  return {b,a:reception?{sign:[.1,2.865,front+.2],door:[entryX,0,entryZ],label:{text:'WELCOME',x:-.68,y:2.2,z:front+.1,w:1.08,h:.2}}:{label:{text:'CHANGING',x:0,y:2.5,z:front+.13,w:1.5,h:.25}}};
}
function cafe(level,C) {
  const b=new GB(),w=level>=2?5.2:4.35,back=-2.12,front=-.4;
  b.box(w+.3,.16,4.6,C.woodDark);
  for(let i=0;i<36;i++)b.box(w+.2,.05,.115,C.wood,{y:.16,z:-2.2+i*.125});
  boards(b,w,2.45,.13,0,.22,back,C,C.charLight);
  for(const x of [-w/2,w/2])boards(b,.12,2.45,1.8,x,.22,-1.26,C,C.charLight);
  b.box(w+.18,.16,1.96,C.char,{y:2.67,z:-1.26});
  boards(b,w-.1,.95,.32,0,.22,front,C,C.woodMid);b.box(w+.12,.08,.65,C.offwhite,{y:1.17,z:front+.12});
  for(const x of [-w/2,w/2])b.box(.12,1.45,.13,C.char,{x,y:1.22,z:front});
  b.box(w,.23,.16,C.char,{y:2.42,z:front});
  // Open serving hatch: daylight and a glimpse of the actual prep room.
  b.box(2.7,.08,.44,C.wood,{y:1.04,z:-1.83});
  for(let i=0;i<6;i++)b.box(.075,.24,.075,[C.teal,C.brass,C.terracotta][i%3],{x:-1.3+i*.23,y:1.12,z:-1.83});
  b.box(.34,.08,.28,C.metal,{x:.4,y:1.25,z:-.37});
  b.box(.24,.3,.22,'#b6cbc0',{x:.4,y:1.33,z:-.37},'glass');
  b.box(.25,.04,.24,C.char,{x:.4,y:1.63,z:-.37});
  b.box(.62,.19,.34,C.woodDark,{x:1.28,y:1.25,z:-.4});
  for(let i=0;i<6;i++)b.blob(.075,i%2?C.mustard:C.terracotta,{x:1.1+(i%3)*.16,y:1.49,z:-.5+Math.floor(i/3)*.16});
  for(const x of [-1.4,1.4]){
    b.box(.08,.8,.08,C.metal,{x,z:1.3});b.box(.8,.055,.65,C.wood,{x,y:.8,z:1.3});
    for(const dx of [-.5,.5]){b.box(.08,.44,.08,C.metal,{x:x+dx,z:1.3});b.box(.35,.07,.36,C.wood,{x:x+dx,y:.44,z:1.3});}
  }
  for(const x of [-1.4,1.4]){b.box(.055,.45,.055,C.metal,{x,z:2.15});b.box(.42,.07,.35,C.wood,{x,y:.45,z:2.15});}
  if(level>=2){
    b.box(.84,.58,.4,C.char,{x:-1.45,y:1.25,z:-.55});b.box(.7,.33,.03,'#b9cfc6',{x:-1.45,y:1.44,z:-.32},'glass');
    for(const x of [-1.6,-1.3])b.box(.13,.09,.13,C.linen,{x,y:1.38,z:-.22});
  }
  if(level>=3){
    // A glazed side snug replaces the generic dining pergola; the middle entrance stays open.
    for(const x of [-2.53,2.53]){pane(b,x,1.05,.68,.04,1.25,C);lamp(b,x,1.7,.38,C);}
    for(let i=0;i<9;i++)b.box(.075,.25,.075,i%2?C.teal:C.terracotta,{x:-.9+i*.22,y:1.75,z:-1.85});
    b.box(3.2,.04,.045,'#f2c48c',{y:2.36,z:-.4},'glow');
  }
  return {b,a:{label:{text:level>=3?'JUICE & TONIC':'FRESH JUICE',x:0,y:2.43,z:front+.1,w:2.2,h:.22}}};
}
function tent(level,C){
  const b=new GB(),a={},floor=level>=2?.22:.08,half=1.44,depth=3.0;
  b.box(3.25,floor,3.35,C.woodDark);
  if(level>=2)for(let i=0;i<25;i++)b.box(.115,.045,3.3,C.wood,{x:-1.5+i*.125,y:floor});
  // Expedition ridge tent: sealed stepped canvas slopes and clear, vertical fabric seams.
  const wall=1.3,rise=1.55;
  for(const x of [-half,half]){
    // Fabric leans inward under tension, with a slack hem and discreet stitched seams.
    b.box(.055,wall+.04,depth,C.canvas,{x:x-Math.sign(x)*.075,y:floor,rz:Math.sign(x)*.12});
    for(const z of [-1.03,0,1.03])beam(b,[x,floor+.06,z],[x-Math.sign(x)*.21,floor+wall,z],.018,C.canvasDark);
  }
  for(let i=0;i<24;i++){
    const x=-1.5+(i+.5)*.125,top=floor+wall+rise*(1-Math.abs(x)/1.5);
    // 8 cm overlap joins adjacent steps without pinholes or tall timber-looking walls.
    b.box(.132,.17,3.15,level>=3?'#d8c7a4':C.canvas,{x,y:top-.085});
  }
  for(const z of [-depth/2,depth/2]){
    const isFront=z>0;
    if(!isFront)b.box(2.88,wall,.06,C.canvas,{y:floor,z});
    else for(const x of [-.94,.94])b.box(1.0,wall,.065,C.canvas,{x,y:floor,z});
    for(let i=0;i<24;i++){
      const x=-1.5+(i+.5)*.125,h=rise*(1-Math.abs(x)/1.5);
      const low=isFront&&Math.abs(x)<.45?Math.max(wall,1.84):wall-.02;
      if(wall+h+.06>low)b.box(.132,wall+h+.06-low,.07,C.canvas,{x,y:floor+low,z});
    }
    beam(b,[-1.5,floor+wall,z],[0,floor+wall+rise,z],.045,C.canvasDark);
    beam(b,[0,floor+wall+rise,z],[1.5,floor+wall,z],.045,C.canvasDark);
  }
  // Open zipper flap. A real visible stove and bench replace the painted cabin door.
  for(const x of [-.43,.43])b.box(.07,1.78,.08,C.canvasDark,{x,y:floor,z:1.55});
  b.barrel(.11,.94,6,C.canvasDark,{x:0,y:floor+1.86,z:1.57,ry:Math.PI/2});
  b.box(2.12,.08,.44,C.wood,{y:floor+.62,z:-.9});
  b.box(.44,.62,.44,C.metal,{x:1,y:floor+.08,z:.78});
  for(let i=0;i<6;i++)b.box(.12,.1,.12,C.stoneDark,{x:.86+i%3*.13,y:floor+.71,z:.65+Math.floor(i/3)*.15});
  b.box(.28,.18,.025,'#d39b60',{x:1,y:floor+.23,z:1.015},'glow');
  for(const x of [-1.44,1.44])for(const z of [-1.3,1.3]){
    beam(b,[x*.84,floor+1.78,z],[x*1.24,.05,z*1.25],.022,C.charLight);
    b.box(.045,.16,.045,C.metal,{x:x*1.24,y:0,z:z*1.25});
  }
  b.box(.44,.07,.48,C.metal,{x:1.03,y:floor+1.8,z:-.65});
  b.cyl(.095,.095,2.5,6,C.metal,{x:1.03,y:floor+.73,z:-.65});
  b.cyl(.16,.16,.09,6,C.metal,{x:1.03,y:floor+3.23,z:-.65});
  if(level>=2){lamp(b,-1.28,.65,1.58,C);b.box(1,.1,.38,C.wood,{y:.05,z:1.77});}
  if(level>=3){
    for(const x of [-1.4,1.4])b.box(.055,1.65,.055,C.canvasDark,{x,y:floor,z:1.56});
    b.box(2.75,.045,.045,'#efc994',{y:floor+1.74,z:1.59},'glow');
    // Double fabric and a reinforced hem, with no extra wooden roof.
    for(const z of [-1.52,1.52])b.box(3.04,.12,.08,C.canvasDark,{y:floor+.04,z});
  }
  a.chimney=[1.03,floor+3.42,-.65];a.glow=[0,floor+1.1,1.6];a.roof=floor+2.75;
  return {b,a};
}
function container(level,C){
  const b=new GB(),a={},width=level>=3?5.65:5.15,depth=2.48,y=.27,height=2.6;
  b.box(width,.23,depth,C.char);
  const shell=(w,x,z=0,d=depth)=>{
    b.box(w,height,.09,C.char,{x,y,z:z-d/2});
    for(const xx of [x-w/2,x+w/2]){
      b.box(.08,height,d,C.charLight,{x:xx,y,z});
      for(let i=0;i<Math.round(d/.16);i++)b.box(.04,height-.18,.055,'#575a54',{x:xx+Math.sign(xx)*.045,y:y+.09,z:z-d/2+.08+i*.16});
    }
    b.box(w+.04,.13,d+.05,C.char,{x,y:y+height,z});
    for(let i=0;i<Math.round(w/.16);i++)b.box(.055,.045,d,C.metal,{x:x-w/2+.08+i*.16,y:y+height+.13,z});
    for(const xx of [x-w/2,x+w/2])for(const zz of [z-d/2,z+d/2]){
      b.box(.16,height+.16,.16,C.metal,{x:xx,y:y-.03,z:zz});
      for(const yy of [y-.03,y+height-.08])b.box(.2,.16,.2,'#77796d',{x:xx,y:yy,z:zz});
    }
  };
  shell(width,0);
  // Retained cargo doors frame a genuinely glazed entry, separate from the warm room.
  for(const x of [-width/2+.48,width/2-.48]){
    boards(b,.87,2.43,.08,x,y,depth/2,C,C.charLight);
    for(const dx of [-.28,.28])b.box(.04,2.14,.05,'#929385',{x:x+dx,y:y+.14,z:depth/2+.07});
    for(const yy of [.8,1.65])b.box(.17,.035,.07,C.metal,{x,y:y+yy,z:depth/2+.12});
  }
  b.box(width-1.85,.27,.08,C.char,{y,z:depth/2});
  b.box(width-1.85,.19,.08,C.char,{y:y+2.43,z:depth/2});
  pane(b,0,y+.28,depth/2+.01,width-1.88,2.12,C);doorway(b,1.2,y,1.3,C,.82);
  b.box(1.08,.17,.48,C.woodDark,{x:1.2,y:.1,z:1.52});
  b.cyl(.105,.105,1.17,6,C.metal,{x:-1.8,y:2.83,z:-.6});
  b.cyl(.18,.18,.1,6,C.metal,{x:-1.8,y:4,z:-.6});a.chimney=[-1.8,4.25,-.6];
  // Real benches remain visible through the glazing even before opening the cutaway.
  for(const yy of [.66,1.03])for(let i=0;i<4;i++)b.box(width-1,.07,.1,C.wood,{y:yy,z:-.8+i*.12});
  if(level>=2){
    // A shallow service pod fits the already reserved strip behind the container.
    shell(1.95,1.25,-1.35,.64);b.box(1.6,.24,.05,C.woodMid,{x:1.25,y:1.8,z:-1.72});
    lamp(b,2.22,1.35,1.35,C);
  }
  if(level>=3){
    b.box(3.8,.04,.055,'#efc48b',{x:-.3,y:2.73,z:1.34},'glow');
    b.box(.75,.62,.4,C.woodDark,{x:-2.22,y:.25,z:1.55});
    for(let i=0;i<7;i++)b.box(.5,.075,.075,C.woodMid,{x:-2.22,y:.35+(i%4)*.1,z:1.43+Math.floor(i/4)*.14});
  }
  a.glow=[1.2,1.4,1.4];a.roof=2.95;a.label={text:'SAUNA / 01',x:-.75,y:2.34,z:1.32,w:1.4,h:.22};return {b,a};
}
function hammock(level,C){
  const b=new GB();
  for(const [k,z] of [-.62,.62].entries()){
    for(const x of [-1.75,1.75]){
      beam(b,[x*1.08,0,z],[x,1.57,z],.11,C.woodDark);
      beam(b,[x,1.42,z],[x*.79,1.05,z],.025,C.linen);
    }
    for(let i=0;i<24;i++){
      const x=-1.44+(i+.5)*.12,y=.73+.5*(x/1.44)**2;
      b.box(.125,.045,.73,i%6===0?C.linen:k?C.teal:C.linen,{x,y,z,rz:Math.atan(x*.48)});
      for(const dz of [-.37,.37])b.box(.125,.025,.022,C.woodDark,{x,y:y+.025,z:z+dz});
    }
    if(level>=2){pillow(b,.94,.98,z,C);for(let i=0;i<5;i++)b.box(.12,.035,.75,C.cushion,{x:-.5+i*.12,y:.76,z});}
  }
  if(level>=3){
    for(const x of [-1.75,1.75])b.box(.16,.11,2.15,C.wood,{x,y:.06});
    b.box(.42,.62,.4,C.woodDark,{x:0,z:1.12});b.box(.48,.05,.45,C.wood,{y:.62,z:1.12});
    b.cyl(.075,.06,.16,7,C.offwhite,{y:.68,z:1.12});
  }
  return {b,a:{}};
}
function firepit(level,C){
  const b=new GB(),a={},size=1+(level-1)*.3,r=.6*size;
  b.cyl(2.18,2.18,.045,18,'#b0a491');
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;b.blob(.19,C.stoneDark,{x:Math.cos(angle)*r,y:.19,z:Math.sin(angle)*r,sy:.7});
  }
  b.cyl(r*.88,r*.88,.05,12,C.char,{y:.06});
  for(let i=0;i<4+level*2;i++)b.box(.12,.12,.72*size,C.woodDark,{x:Math.sin(i*2)*r*.34,z:Math.cos(i*2)*r*.34,y:.12+(i%3)*.1,ry:i*1.3});
  for(let i=0;i<5+level*2;i++){
    const angle=i*2.4,offset=r*.35;
    b.cone((.12+(i%3)*.035)*size,(.38+(i%4)*.12)*size,5,i%2?'#efa35b':'#f5ca83',{x:Math.sin(angle)*offset,z:Math.cos(angle)*offset,y:.2},'fire');
  }
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3+Math.PI/2,x=Math.cos(angle)*1.75,z=Math.sin(angle)*1.75;
    if(level===1)b.cyl(.27,.3,.43,9,C.woodDark,{x,z});
    else{
      for(const dx of [-.35,.35])b.box(.1,.4,.32,C.char,{x:x+Math.cos(angle)*dx,z:z-Math.sin(angle)*dx,ry:angle});
      b.box(.85,.09,.4,C.wood,{x,y:.42,z,ry:angle});
      if(level>=3)b.box(.85,.32,.075,C.wood,{x:x-Math.sin(angle)*.22,y:.55,z:z-Math.cos(angle)*.22,ry:angle});
    }
  }
  a.fire=[0,.5*size,0];a.fireScale=size;return {b,a};
}
function bunting(C){
  const b=new GB(),top=x=>2.43-Math.sin((x+1.9)/3.8*Math.PI)*.44;
  for(const x of [-2.05,2.05])b.box(.055,2.5,.055,C.woodDark,{x});
  for(let i=0;i<32;i++){
    const x=-1.9+i*3.8/32,next=x+3.8/32;beam(b,[x,top(x),0],[next,top(next),0],.018,C.char);
  }
  // Flat, two-sided triangular fabric, rather than three-dimensional cones.
  for(let i=0;i<9;i++){
    const x=-1.65+i*.41,y=top(x)-.025;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([x-.14,y,0,x+.14,y,0,x,y-.32,0,x+.14,y,.008,x-.14,y,.008,x,y-.32,.008],3));g.computeVertexNormals();
    b.add(g,[C.linen,C.teal,C.terracotta][i%3],{shade:false});g.dispose();
  }
  return {b,a:{}};
}
function planter(type,C){
  const b=new GB(),steel=type==='planterSteel'||type==='planterGalvanized',w=1.7,d=.55,color=type==='planterGalvanized'?'#a4aaa3':steel?'#8c6953':C.woodDark;
  b.box(w,.48,d,color);b.box(w-.1,.035,d-.1,'#4d4637',{y:.47});
  if(!steel)for(let i=0;i<3;i++)b.box(w+.025,.025,.025,C.wood,{y:.08+i*.15,z:d/2+.012});
  for(const x of [-.7,.7])b.box(.05,.46,.05,steel?C.metal:C.wood,{x,y:.02,z:d/2+.02});
  for(let i=0;i<11;i++){
    const x=-.68+(i%6)*.27,z=-.16+Math.floor(i/6)*.29,height=.35+(i%4)*.08;
    for(const dx of [-.09,0,.09])beam(b,[x,.5,z],[x+dx,height+.5,z+(i%2?.07:-.07)],.025,i%3?C.leaf:'#8f9a70');
    b.blob(.085,C.leaf,{x,y:.57,z,sy:.5});
  }
  if(type==='planterBench'){
    for(const list of Object.values(b.layers))for(const g of list)g.translate(0,0,-.35);
    for(const x of [-1,1])b.box(.1,.44,.4,C.char,{x,z:.4});
    for(let i=0;i<4;i++)b.box(2.4,.075,.105,C.wood,{y:.44,z:.22+i*.11});
  }
  return {b,a:{}};
}
function accessories(type,C){
  const b=new GB();
  if(type==='woodstore'){
    for(const x of [-.73,.73])for(const z of [-.26,.26])b.box(.055,1.3,.055,C.char,{x,z});
    b.box(1.5,.07,.62,C.woodDark,{y:.075});
    for(let row=0;row<6;row++)for(let i=0;i<7;i++){
      const x=-.55+i*.18+(row%2?.012:-.012),y=.205+row*.163,r=.074+(i%3)*.004;
      fitting(b,r,.46,C.woodDark,{x,y,z:0,rx:Math.PI/2,center:true});
      for(const end of [-1,1])fitting(b,r*.83,.012,(i+row)%2?C.wood:C.woodMid,{x,y,z:end*.237,rx:Math.PI/2,center:true});
    }
    b.box(1.61,.075,.74,C.char,{y:1.31,rx:-.08});
  }else if(type==='windscreen'){
    for(const x of [-1.05,1.05])b.box(.085,1.65,.085,C.char,{x});
    for(let i=0;i<15;i++)b.box(.105,1.55,.055,C.wood,{x:-.94+i*.134,y:.08});
    for(const y of [.25,1.4])b.box(2.15,.055,.055,C.woodDark,{y,z:-.05});
  }
  return {b,a:{}};
}
export const CRAFT_TYPES=new Set(['reception','changing','cafe','tent','container','hammock','firepit','bunting','planter','planterSteel','planterGalvanized','planterBench','woodstore','windscreen','waterstation','roberack']);
export function craftModel(type,level,C){
  if(type==='roberack')return robeRail(C);
  if(type==='waterstation')return drinkingWater(C);
  if(type==='reception'||type==='changing')return service(type,level,C);
  if(type==='cafe')return cafe(level,C);
  if(type==='tent')return tent(level,C);
  if(type==='container')return container(level,C);
  if(type==='hammock')return hammock(level,C);
  if(type==='firepit')return firepit(level,C);
  if(type==='bunting')return bunting(C);
  if(type.startsWith('planter'))return planter(type,C);
  return accessories(type,C);
}
