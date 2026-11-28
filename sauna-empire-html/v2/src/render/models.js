// Architectural models, authored as fine voxel scale models with shared Nordic materials. Front is +z. Origin is the ground centre.
// Each model returns { group, anchors } where anchors mark chimneys, fires, water and glow spots for effects.
import * as THREE from 'three';
import { GB, MAT } from './builder.js';
import { treeGeometry } from './nature.js';
import { BUILDINGS } from '../data/buildings.js';
import { architecture, fitArchitecture } from './architecture.js';
import { addUpgradeDetails } from './upgrades.js';
import { addDevelopmentGeometry } from './development.js';
import { CRAFT_TYPES, craftModel } from './craft.js';

const W = {
  wood: '#b49470', woodMid: '#997750', woodDark: '#65513e', char: '#3d3632', charLight: '#4d453f',
  white: '#eeebe3', offwhite: '#e2ded4', grey: '#cfccc4', concrete: '#bdb8ae', stone: '#a3a39a', stoneDark: '#85857e',
  roofGreen: '#748164', roofWood: '#8b6446', roofDark: '#4d4540', canvas: '#ebdfc4', canvasDark: '#cdbb94',
  metal: '#3b3d3e', terracotta: '#ad745b', mustard: '#b59a61', teal: '#789b94', water: '#a9dde2', iceWater: '#cdeef0',
  window: '#455650', cushion: '#dfdacd', leaf: '#607950', brass: '#a59062', linen: '#d1c7af', joint: '#564b3e',
};

function chimney(b, x, z, y, h = 1.6, r = 0.12) {
  b.cyl(r, r, h, 6, W.metal, { x, z, y });
  b.cyl(r * 1.8, r * 1.8, 0.12, 6, W.metal, { x, z, y: y + h });
  return [x, y + h + 0.2, z];
}

function steps(b, x, z, w = 1.1, color = W.woodMid) {
  b.box(w, 0.14, 0.5, color, { x, z, y: 0 });
  b.box(w, 0.14, 0.32, color, { x, z: z - 0.18, y: 0.14 });
}

function lantern(b, x, z, h = 1.3) {
  b.cyl(0.04, 0.05, h, 5, W.metal, { x, z });
  b.box(0.2, 0.26, 0.2, '#ffd9a0', { x, z, y: h }, 'glow');
  b.cone(0.17, 0.12, 4, W.metal, { x, z, y: h + 0.26, ry: Math.PI / 4 });
}

function plantPot(b, x, z, s = 1) {
  b.cyl(0.22 * s, 0.17 * s, 0.34 * s, 7, W.terracotta, { x, z });
  b.blob(0.32 * s, W.leaf, { x, z, y: 0.5 * s, shade: false }, 'solid', 1, 0.1);
}

// Frames, sill, mullions and a recessed warm pane read at normal zoom.
function windowPane(b, x, y, z, w, h, ry = 0) {
  const put=(ww,hh,dd,color,ox,oy,oz,layer)=>b.box(ww,hh,dd,color,{x:x+ox*Math.cos(ry)+oz*Math.sin(ry),y:y+oy,z:z-ox*Math.sin(ry)+oz*Math.cos(ry),ry},layer);
  put(w,h,0.025,W.window,0,0,0.015,'glow');
  put(w+0.16,0.07,0.15,W.char,0,-0.07,0.045);
  put(w+0.12,0.06,0.1,W.char,0,h,0.045);
  for(const ox of [-w/2-0.035,w/2+0.035]) put(0.07,h+0.06,0.1,W.char,ox,-0.03,0.045);
  if(w>0.95) put(0.045,h,0.08,W.char,0,0,0.045);
  // A subtle pale reflection rather than a bright painted square.
  put(Math.min(w*0.22,0.3),h*0.72,0.018,'#738b80',-w*0.26,h*0.17,0.036);
}

function door(b,x,y,z,w=0.9,h=1.9,color=W.woodDark) {
  b.box(w+0.14,h+0.08,0.07,W.char,{x,y:y-0.04,z});
  b.box(w,h,0.09,color,{x,y,z:z+0.025});
  for(let i=1;i<Math.round(w/0.13);i++) b.box(0.012,h-0.08,0.012,W.joint,{x:x-w/2+i*w/Math.round(w/0.13),y:y+0.04,z:z+0.078});
  b.box(0.04,0.2,0.04,W.brass,{x:x+w*0.33,y:y+0.83,z:z+0.12});
  for(const yy of [0.3,h-0.4]) b.box(0.055,0.09,0.025,W.metal,{x:x-w*0.4,y:y+yy,z:z+0.09});
  b.box(w+0.1,0.055,0.22,W.stoneDark,{x,y:y-0.07,z:z+0.08});
}

// Fine siding with quiet variation, deliberately using long timber boards rather than noisy cubes.
function facadeBoards(b,w,h,x,y,z,color=W.woodMid) {
  const count=Math.max(1,Math.round(w/0.125)),pitch=w/count;
  for(let i=0;i<count;i++) b.box(pitch-0.012,h,0.045,shift(color,0.96+(i%5)*0.018),{x:x-w/2+pitch*(i+0.5),y,z});
  b.box(w+0.04,0.07,0.07,W.woodDark,{x,y:y+h-0.02,z});
  b.box(w+0.04,0.07,0.07,W.woodDark,{x,y:y-0.02,z});
}

function roofTrim(b,w,d,y) {
  for(const z of [-d/2,d/2]) b.box(w+0.06,0.09,0.07,W.char,{y,z});
  for(const x of [-w/2,w/2]) b.box(0.07,0.09,d,W.char,{x,y,z:0});
}

function towelStack(b,x,y,z,count=3) {
  for(let i=0;i<count;i++) {
    b.box(0.43,0.055,0.27,i%2?W.linen:W.cushion,{x,y:y+i*0.058,z});
    b.box(0.025,0.012,0.26,W.woodMid,{x:x-0.13,y:y+i*0.058+0.045,z});
  }
}

function vent(b,x,y,z,w=0.42) {
  b.box(w,0.22,0.05,W.char,{x,y,z});
  for(let i=0;i<3;i++) b.box(w-0.04,0.018,0.04,W.metal,{x,y:y+0.045+i*0.055,z:z+0.03});
}

function slats(b, x0, x1, y, z, h, color, step = 0.22, d = 0.06) {
  for (let x = x0; x <= x1 + 1e-6; x += step) b.box(0.08, h, d, color, { x, y, z });
}

function deckPlanks(b, w, d, y, color, dir = 'x') {
  const span=dir==='x'?d:w,length=dir==='x'?w:d,n=Math.max(1,Math.round(span/0.125)),pitch=span/n;
  for(let i=0;i<n;i++) {
    const t=-span/2+pitch*(i+0.5),c=shift(color,0.96+(i%5)*0.018);
    if(dir==='x') b.box(length,0.055,pitch-0.012,c,{z:t,y,shade:false});
    else b.box(pitch-0.012,0.055,length,c,{x:t,y,shade:false});
    const joint=-length/2+length*(i%3+1)/4;
    if(dir==='x') b.box(0.013,0.008,pitch-0.012,W.joint,{x:joint,z:t,y:y+0.055,shade:false});
    else b.box(pitch-0.012,0.008,0.013,W.joint,{x:t,z:joint,y:y+0.055,shade:false});
  }
}

const _col = new THREE.Color();
function shift(hex, k) { return '#' + _col.set(hex).multiplyScalar(k).getHexString(); }

// ——————————————————————— Services ———————————————————————
function reception(level) {
  const b = new GB();
  const a = {};
  b.box(5.8, 0.22, 4.1, W.concrete);
  b.box(4.4, 2.7, 2.9, W.white, { z: -0.35, y: 0.22 });
  b.box(1.6, 2.7, 2.95, W.wood, { x: -1.42, z: -0.33, y: 0.22 });
  slats(b, -2.1, -0.8, 0.24, 1.15, 2.6, W.woodMid);
  b.box(5.3, 0.2, 3.9, W.roofDark, { y: 2.92 });
  b.box(4.7, 0.14, 3.3, W.roofGreen, { y: 3.12, shade: false });
  for (let i = 0; i < 7; i++) b.blob(0.22, '#8fb46a', { x: -2 + i * 0.66, z: -0.8 + (i % 3) * 0.6, y: 3.3, sy: 0.6, shade: false }, 'solid', 0, 0.1);
  door(b,0.55,0.24,1.13,0.95,2.02);
  vent(b,-1.45,2.45,1.21,0.48);
  windowPane(b, 1.75, 1.25, 1.13, 0.8, 1.0);
  b.box(1.9, 0.08, 1.1, W.mustard, { x: 0.55, y: 2.45, z: 1.55, rx: -0.25, shade: false });
  b.box(0.06, 0.6, 0.06, W.metal, { x: -0.3, y: 2.0, z: 1.95 });
  b.box(0.06, 0.6, 0.06, W.metal, { x: 1.4, y: 2.0, z: 1.95 });
  b.box(2.5, 0.62, 0.1, '#2f4a3a', { x: 0.2, y: 3.2, z: 1.86 });
  for (const x of [-0.8, 1.2]) b.box(0.06, 0.4, 0.06, W.metal, { x, y: 3.0, z: 1.82 });
  plantPot(b, -0.55, 1.75, 1.1);
  plantPot(b, 2.45, 1.55, 0.9);
  // little bench
  b.box(1.2, 0.08, 0.4, W.wood, { x: -1.5, z: 1.7, y: 0.42 });
  b.box(0.08, 0.42, 0.36, W.woodDark, { x: -2.0, z: 1.7 });
  b.box(0.08, 0.42, 0.36, W.woodDark, { x: -1.0, z: 1.7 });
  roofTrim(b,5.25,3.85,3.02);
  if(level>=2) {
    facadeBoards(b,1.25,0.74,-1.42,0.36,1.26,W.wood);
    windowPane(b,-1.42,1.26,1.27,1.08,0.72);
    b.box(0.58,0.06,0.5,W.woodDark,{x:2.1,y:1.1,z:1.39});
    towelStack(b,2.1,1.16,1.39,3);
  }
  if(level>=3) {
    b.box(1.1,0.06,0.32,W.woodDark,{x:-1.25,y:1.18,z:1.56});
    towelStack(b,-1.55,1.24,1.56,3); towelStack(b,-1.0,1.24,1.56,2);
    b.box(0.32,0.3,0.05,W.brass,{x:1.23,y:1.4,z:1.22});
    lantern(b,2.35,1.45,0.8);
  }
  a.sign = [0.2, 3.51, 1.92];
  a.door = [0.55, 0, 1.4];
  return { b, a };
}

function changing(level) {
  const b = new GB();
  b.box(5.9, 0.2, 3.9, W.concrete);
  b.box(5.2, 2.4, 3.0, W.offwhite, { z: -0.2, y: 0.2 });
  slats(b, -2.5, 2.5, 0.22, 1.32, 2.4, W.wood, 0.2);
  b.box(1.0, 2.0, 0.12, W.woodDark, { x: -1.2, z: 1.38, y: 0.2 });
  b.box(1.0, 2.0, 0.12, W.woodDark, { x: 1.2, z: 1.38, y: 0.2 });
  b.gable(3.6, 0.9, 5.8, W.roofWood, { y: 2.6, ry: Math.PI / 2 });
  for (const x of [-2.2, 0, 2.2]) b.cyl(0.25, 0.25, 0.08, 10, W.window, { x, y: 1.9, z: -1.72, rx: Math.PI / 2 }, 'glow');
  b.box(0.7, 0.18, 0.4, W.mustard, { x: 0, y: 2.2, z: 1.45 });
  plantPot(b, 2.6, 1.6, 0.9);
  for(const x of [-1.2,1.2]) door(b,x,0.22,1.43,0.88,1.95);
  vent(b,0,2.06,1.43,0.5);
  if(level>=2) {
    for(let i=0;i<5;i++) {
      const x=-0.8+i*0.4;
      b.box(0.32,0.45,0.03,i%2?W.linen:W.cushion,{x,y:1.5,z:-1.76});
      b.box(0.04,0.05,0.07,W.brass,{x,y:2.0,z:-1.73});
    }
    b.box(1.3,0.07,0.38,W.wood,{y:0.48,z:1.62});
  }
  if(level>=3) {
    lantern(b,-2.5,1.5,0.85); lantern(b,2.5,1.5,0.85);
    for(const x of [-1.2,1.2]) b.box(0.8,0.07,0.7,W.linen,{x,y:0.22,z:1.5});
  }
  return { b, a: {} };
}

function kiosk(level) {
  const b = new GB();
  b.box(2.6, 0.16, 2.2, W.woodDark);
  b.box(2.2, 2.1, 1.5, W.wood, { z: -0.25, y: 0.16 });
  b.box(2.4, 0.95, 0.5, W.woodMid, { z: 0.72, y: 0.16 });
  b.box(2.5, 0.08, 0.62, W.offwhite, { z: 0.72, y: 1.1 });
  for (let i = 0; i < 6; i++) b.box(0.42, 0.06, 1.0, i % 2 ? W.terracotta : '#f3ece0', { x: -1.05 + i * 0.42, y: 2.35, z: 0.6, rx: -0.38, shade: false });
  b.box(2.4, 0.14, 1.7, W.roofDark, { y: 2.26, z: -0.25 });
  b.box(0.9, 0.6, 0.05, '#2f4a3a', { x: 0, y: 1.45, z: 0.52 });
  b.box(0.5, 0.42, 0.42, W.teal, { x: 1.55, z: 0.5 });
  b.box(0.52, 0.06, 0.44, '#e8f4f2', { x: 1.55, z: 0.5, y: 0.42 });
  if (level >= 2) b.box(0.3, 0.4, 0.3, W.metal, { x: -0.7, y: 1.18, z: 0.72 });
  facadeBoards(b,2.15,0.8,0,0.22,1.0,W.woodMid);
  b.box(0.32,0.28,0.06,W.char,{x:-0.68,y:1.45,z:0.6});
  for(const x of [-0.73,-0.64]) b.box(0.055,0.12,0.012,W.linen,{x,y:1.52,z:0.638});
  if(level>=3) {
    b.box(0.64,0.52,0.38,W.char,{x:0.7,y:1.18,z:0.72});
    b.box(0.5,0.08,0.32,W.metal,{x:0.7,y:1.43,z:0.86});
    for(const x of [0.55,0.85]) b.cyl(0.06,0.055,0.1,6,W.cushion,{x,y:1.2,z:1.0});
    b.box(1.3,0.1,0.12,W.char,{y:2.5,z:1.06});
  }
  return { b, a: {} };
}

function cafe(level) {
  const b = new GB();
  b.box(6.1, 0.18, 4.9, W.wood);
  deckPlanks(b, 6.0, 3.0, 0.19, W.wood);
  b.box(4.8, 2.6, 1.9, W.white, { z: -1.4, y: 0.18 });
  b.box(1.5, 2.6, 1.95, W.terracotta, { x: -1.6, z: -1.4, y: 0.18 });
  b.box(3.0, 1.0, 0.6, W.woodMid, { x: 0.6, z: -0.2, y: 0.18 });
  b.box(3.1, 0.08, 0.7, W.offwhite, { x: 0.6, z: -0.2, y: 1.18 });
  b.box(5.1, 0.16, 2.2, W.roofDark, { z: -1.4, y: 2.78 });
  windowPane(b, 1.2, 1.9, -0.43, 1.6, 0.6);
  // pergola
  for (const [x, z] of [[-2.8, 2.2], [2.8, 2.2], [-2.8, 0.2], [2.8, 0.2]]) b.box(0.12, 2.4, 0.12, W.woodDark, { x, z });
  for (let i = 0; i < 9; i++) b.box(0.08, 0.1, 2.3, W.woodDark, { x: -2.8 + i * 0.7, y: 2.4, z: 1.2 });
  // tables and stools
  for (const x of [-1.4, 1.4]) {
    b.cyl(0.42, 0.42, 0.06, 8, W.offwhite, { x, z: 1.3, y: 0.85 });
    b.cyl(0.05, 0.05, 0.85, 5, W.metal, { x, z: 1.3 });
  }
  for (const [x, z] of [[-1.9, 1.3], [-0.9, 1.3], [0.9, 1.3], [1.9, 1.3], [-1.4, 2.3], [1.4, 2.3]]) b.cyl(0.2, 0.2, 0.45, 7, W.woodMid, { x, z });
  b.cyl(0.03, 0.03, 2.2, 4, W.offwhite, { x: 0, z: 2.0 });
  b.cone(1.1, 0.45, 8, W.linen, { x: 0, z: 2.0, y: 2.0 });
  // Carafes, citrus crates, blender and serving cups explain the building at a glance.
  b.box(.35,.06,.3,W.char,{x:-.5,y:1.27,z:-.1});
  b.box(.23,.36,.23,'#b6cbc0',{x:-.5,y:1.33,z:-.1},'glass');
  b.box(.24,.04,.24,W.char,{x:-.5,y:1.69,z:-.1});
  for(const [i,color] of ['#c99953','#9aaf82','#b87f63'].entries()){
    const x=.15+i*.35;
    b.box(.22,.04,.22,W.woodDark,{x,y:1.26,z:-.12});
    b.box(.17,.32,.17,color,{x,y:1.3,z:-.12});
    b.box(.05,.08,.05,W.brass,{x,y:1.62,z:-.12});
  }
  b.box(.65,.18,.35,W.wood,{x:1.6,y:1.26,z:-.12});
  for(let i=0;i<6;i++)b.box(.12,.12,.12,i%2?'#c89c56':'#a5ab72',{x:1.38+(i%3)*.17,y:1.45,z:-.2+Math.floor(i/3)*.17});
  for(let i=0;i<3;i++)b.cyl(.055,.05,.13,6,W.offwhite,{x:-.95+i*.16,y:1.26,z:.04});
  for(const x of [-1.4,1.4]) { b.cyl(0.06,0.055,0.12,6,W.cushion,{x,y:0.94,z:1.3}); b.box(0.22,0.018,0.22,W.linen,{x:x+0.2,y:0.94,z:1.3}); }
  if (level >= 2) for (let i = 0; i < 6; i++) b.blob(0.3, W.leaf, { x: -2.8 + i * 1.1, y: 2.55, z: 0.2 + (i % 2) * 2, shade: false }, 'solid', 0, 0.1);
  if (level >= 3) for (let i = 0; i < 8; i++) b.sphere(0.07, '#ffd9a0', { x: -2.6 + i * 0.75, y: 2.28, z: 2.2 }, 'neon', 0);
  return { b, a: {label:{text:level>=3?'JUICE & BAR':'JUICE',x:0,y:2.37,z:-.18,w:1.35,h:.3}} };
}

// ——————————————————————— Saunas ———————————————————————
// Authored block silhouettes: canvas pavilion and cedar barrel, rather than scaled generic solids.
function tent(level) {
  const b = new GB(), a = {};
  const base = level >= 2 ? 0.22 : 0.08;
  b.box(3.5, base, 3.5, W.woodDark);
  if (level >= 2) deckPlanks(b, 3.5, 3.5, base, W.wood);
  // Canvas wall panels, corner poles and an fine stepped pyramidal roof.
  b.box(3.0, 1.05, 3.0, W.canvas, { y: base });
  for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5])
    b.box(0.12, 1.2, 0.12, W.woodDark, { x, z, y: base });
  for (let i = 0; i < 15; i++) {
    const w = 3.3 - i * 0.218;
    b.box(w, 0.13, w, i % 2 ? '#e6d6b6' : W.canvas, { y: base + 1.05 + i * 0.12 });
  }
  b.box(0.14, 0.42, 0.14, W.woodDark, { y: base + 2.8 });
  // Rolled entrance flap and a warm, framed inset.
  b.box(1.05, 1.65, 0.08, W.canvasDark, { y: base, z: 1.52 });
  b.box(0.72, 1.35, 0.1, W.woodDark, { y: base + 0.06, z: 1.57 });
  b.box(0.5, 0.62, 0.12, '#b97936', { y: base + 0.65, z: 1.6 }, 'glow');
  b.box(1.12, 0.18, 0.2, W.canvas, { y: base + 1.62, z: 1.58 });
  steps(b, 0, 1.83, 1);
  a.chimney = chimney(b, 1.05, -0.65, base + 1.5, 1.7, 0.11);
  if (level >= 2) lantern(b, -1.8, 1.7, 0.85);
  if (level >= 3) {
    for (const x of [-1.45, 1.45]) b.box(0.12, 0.8, 0.12, W.terracotta, { x, z: 1.57, y: base + 0.15 });
    for (const x of [-1.8, 1.8]) b.box(0.12, 2.1, 0.12, W.woodDark, { x, z: 2.05, y: base });
    b.box(3.8, 0.15, 0.18, W.woodDark, { z: 2.05, y: base + 2.1 });
    for (let i=0;i<7;i++) b.box(0.1,0.12,0.1,'#ffd9a0',{x:-1.5+i*0.5,z:2.05,y:base+1.92},'neon');
  }
  a.glow = [0, base + 1.1, 1.65]; a.roof = base + 3.2;
  return { b, a };
}

function barrel(level) {
  const b = new GB(), a = {};
  const len = level >= 2 ? 4.1 : 3.6, step = 0.125, radius = 1.2, centre = 1.42;
  // Cedar strips follow a stepped circular section. Bands only wrap the outer shell.
  for (let ix = -10; ix < 10; ix++) for (let iy = -10; iy < 10; iy++) {
    const x = (ix + 0.5) * step, y = (iy + 0.5) * step;
    if (x*x+y*y > radius*radius) continue;
    const edge = [[step,0],[-step,0],[0,step],[0,-step]].some(([dx,dy]) => (x+dx)**2+(y+dy)**2 > radius*radius);
    if (!edge) continue;
    const color = ['#bc8a55','#ce9f68','#ad7a48'][(ix+iy+24)%3];
    b.box(step,step,len,color,{x,y:centre+y-step/2});
    for (const z of [-len/2+0.25,0,len/2-0.25])
      b.box(step+0.025,step+0.025,0.12,W.metal,{x,y:centre+y-step/2-0.0125,z});
  }
  // End walls in matching individual planks.
  for (let ix=-8;ix<=8;ix++) {
    const x=ix*step, height=2*Math.sqrt(Math.max(0,1.1**2-x*x));
    for (const z of [-len/2,len/2]) {
      const bottom=centre-height/2,top=centre+height/2,color=ix%2?W.wood:W.woodMid;
      if(level>=3&&z<0&&Math.abs(x)<.75){
        if(bottom<.94)b.box(step-.015,.94-bottom,.12,color,{x,y:bottom,z});
        if(top>1.96)b.box(step-.015,top-1.96,.12,color,{x,y:1.96,z});
      }else b.box(step-0.015,height,.12,color,{x,y:bottom,z});
    }
  }
  if(level>=3){
    b.box(1.5,1.02,.025,'#b7cec3',{y:.94,z:-len/2-.07},'glass');
    for(const x of [-.79,.79])b.box(.065,1.12,.07,W.char,{x,y:.89,z:-len/2-.07});
    for(const y of [.89,1.96])b.box(1.65,.065,.07,W.char,{y,z:-len/2-.07});
    for(const x of [-.72,.72])b.box(.4,.08,len-.45,W.wood,{x,y:.72});
  }
  for (const z of [-len/2+0.5,len/2-0.5]) b.box(2.0,0.3,0.35,W.woodDark,{z});
  b.box(0.88,1.85,0.13,W.woodDark,{y:0.4,z:len/2+0.08});
  b.box(0.6,1.55,0.15,W.wood,{y:0.52,z:len/2+0.1});
  b.box(0.4,0.65,0.17,'#bb803d',{y:1.3,z:len/2+0.12},'glow');
  b.box(0.055,0.22,0.06,W.metal,{x:0.23,y:1.05,z:len/2+0.23});
  b.box(2.4,0.17,1.0,W.woodDark,{z:len/2+0.5,y:0.2});
  for (let i=0;i<7;i++) b.box(0.31,0.06,0.96,i%2?W.wood:W.woodMid,{x:-1.02+i*0.34,z:len/2+0.5,y:0.37});
  steps(b,0,len/2+1.05,1);
  a.chimney=chimney(b,0.5,-len/2+0.7,2.4,1.3,0.1);
  if (level>=2) { lantern(b,-1.05,len/2+0.8,1); plantPot(b,1.05,len/2+0.8,0.75); }
  if (level>=3) {
    // A barrel retains its round silhouette, with no second roof or canopy.
    for (const x of [-.95,.95]) b.box(.08,.05,len,W.charLight,{x,y:2.05});
    b.box(.65,.07,.35,W.wood,{x:-.7,y:.8,z:len/2+.5});
    lantern(b,.95,len/2+.55,.8);
  }
  a.glow=[0,1.6,len/2+0.24]; a.roof=2.8;
  return { b, a };
}

function pod(level) {
  const b=new GB(),a={},half=1.32,depth=2.45,base=.22;
  b.box(2.95,.22,2.9,W.char);
  deckPlanks(b,2.8,2.75,base,W.wood);
  // A recognisable timber capsule: curved boarded roof, flat entry and chimney.
  for(let x=-half+.0625;x<half;x+=.125){
    const y=1.3+Math.sqrt(Math.max(0,half*half-x*x));
    // Each vertical riser reaches the lower neighbouring roof strip, sealing the arch.
    const neighbour=1.3+Math.sqrt(Math.max(0,half*half-(Math.abs(x)+.125)**2));
    const bottom=Math.min(y-.05,neighbour-.05);
    b.box(.132,y+.14-bottom,depth,level>=3?'#746b58':W.charLight,{x,y:bottom,z:-.12});
    b.box(.125,.14,.1,W.wood,{x,y:y-.02,z:1.16});
    b.box(.125,y-base,.1,W.woodMid,{x,y:base,z:-1.34});
  }
  for(const x of [-1.25,1.25]) b.box(.13,1.5,2.5,W.wood,{x,y:base,z:-.12});
  for(const x of [-1.16,-.12,1.16]) b.box(.13,1.95,.12,W.woodDark,{x,y:base,z:1.16});
  b.box(2.45,.26,.12,W.wood,{y:base,z:1.16});
  b.box(2.45,.16,.12,W.woodMid,{y:2.1,z:1.16});
  for(let x=-.94;x<.95;x+=.125){const top=1.3+Math.sqrt(half*half-x*x);if(top>2.26)b.box(.119,top-2.26,.1,W.woodMid,{x,y:2.26,z:1.16});}
  b.box(.84,.2,.12,W.wood,{x:-.63,y:.7,z:1.16});
  windowPane(b,-.63,.94,1.23,.84,.86);
  door(b,.56,base,1.24,.75,1.85,W.woodDark);
  b.box(.4,.65,.015,'#667c73',{x:.56,y:1.24,z:1.342},'glass');
  steps(b,.5,1.48,.95);
  a.chimney=chimney(b,-.77,-.65,2.35,1.0,.095);
  if(level>=2){windowPane(b,0,1.1,-1.405,1.7,.9,Math.PI);lantern(b,-1.24,1.22,.65);}
  if(level>=3){
    for(let x=-half+.0625;x<half;x+=.125){
      const y=1.3+Math.sqrt(Math.max(0,half*half-x*x));
      b.box(.1,.035,.055,'#be9b65',{x,y:y-.1,z:1.255},'glow');
    }
    plantPot(b,1.12,1.23,.65);
  }
  a.roof=2.9;a.glow=[.56,1.5,1.4];return {b,a};
}

function cabin(level) {
  const b = new GB();
  const a = {};
  b.box(4.4, 0.3, 4.2, W.stoneDark);
  b.box(3.7, 2.3, 3.1, W.woodMid, { z: -0.45, y: 0.3 });
  for (let i = 0; i < 6; i++) b.box(3.76, 0.06, 3.16, W.woodDark, { z: -0.45, y: 0.55 + i * 0.36 });
  for (const [x, z] of [[-1.85, 1.1], [1.85, 1.1], [-1.85, -2.0], [1.85, -2.0]]) b.box(0.24, 2.4, 0.24, W.wood, { x, z, y: 0.3 });
  const roofColor = level >= 3 ? W.roofGreen : W.roofDark;
  b.gable(4.5, 1.6, 4.4, roofColor, { y: 2.6, z: -0.15 });
  b.box(4.5, 0.1, 4.4, W.woodDark, { y: 2.58, z: -0.15 });
  if (level >= 3) for (let i = 0; i < 8; i++) b.blob(0.22, '#8fb46a', { x: -1.6 + (i % 4) * 1.05, y: 3.15 + (i < 4 ? 0 : 0.35), z: -1.2 + (i < 4 ? 0 : 1.6), sy: 0.6, shade: false }, 'solid', 0, 0.1);
  // porch
  b.box(3.8, 0.18, 1.3, W.wood, { z: 1.55, y: 0.3 });
  for (const x of [-1.75, 1.75]) b.box(0.14, 2.2, 0.14, W.woodDark, { x, z: 2.1, y: 0.4 });
  b.box(3.9, 0.12, 1.5, roofColor === W.roofGreen ? W.roofDark : W.roofDark, { z: 1.6, y: 2.55, rx: 0.2 });
  door(b,0,0.48,1.09,0.88,1.9);
  deckPlanks(b,3.7,1.2,0.49,W.wood);
  vent(b,0,2.61,1.15,0.46);
  b.box(0.1,0.1,4.4,W.char,{y:4.16,z:-0.15});
  windowPane(b, 1.15, 1.35, 1.09, 0.7, 0.6);
  windowPane(b, -1.15, 1.35, 1.09, 0.7, 0.6);
  steps(b, 0, 2.35, 1.0, W.wood);
  // stone chimney
  b.box(0.6, 3.6, 0.6, W.stone, { x: -1.2, z: -1.4, y: 0.3 });
  b.box(0.7, 0.14, 0.7, W.stoneDark, { x: -1.2, z: -1.4, y: 3.9 });
  a.chimney = [-1.2, 4.2, -1.4];
  if (level >= 2) {
    b.box(1.0, 0.08, 0.36, W.wood, { x: -1.0, z: 1.95, y: 0.82 });
    towelStack(b,-1,0.9,1.95,2);
    lantern(b, 1.75, 2.35, 1.0);
  }
  if (level >= 3) lantern(b, -1.75, 2.35, 1.0);
  a.glow = [0, 1.3, 1.2];
  a.roof = 4.2;
  return { b, a };
}

function floating(level) {
  const b = new GB();
  const a = {};
  const s = level >= 2 ? 5.4 : 5;
  // floats
  for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7], [0, -1.7], [0, 1.7]]) b.cyl(0.42, 0.42, 1.2, 8, '#5b7f95', { x, z, y: 0.25, rx: Math.PI / 2, center: true });
  b.box(s, 0.22, s, W.wood, { y: 0.55 });
  deckPlanks(b, s - 0.1, s - 0.1, 0.78, W.wood);
  if(level>=3){
    b.box(3.2,2.2,.12,W.char,{z:-2.04,y:.8});
    for(const x of [-1.54,1.54])b.box(.12,2.2,2.6,W.char,{x,z:-.8,y:.8});
    b.box(3.1,.25,.12,W.char,{z:.48,y:.8});b.box(3.1,.3,.12,W.char,{z:.48,y:2.7});
    b.box(.96,2.2,.12,W.char,{x:1.06,z:.48,y:.8});
    b.box(1.95,1.6,.025,'#bbcec2',{x:-.55,z:.55,y:1.05},'glass');
    for(const x of [-1.57,.48])b.box(.07,1.75,.09,W.wood,{x,z:.59,y:1.0});
    for(const y of [1.0,2.68])b.box(2.12,.07,.09,W.wood,{x:-.55,z:.59,y});
    b.box(2.25,.08,.52,W.wood,{x:-.3,z:-1.55,y:1.16});
    for(const x of [-1.25,.65])b.box(.09,.4,.4,W.woodDark,{x,z:-1.55,y:.8});
  }else{
    b.box(3.2,2.2,2.6,W.char,{z:-.8,y:.8});
    for(let i=0;i<5;i++)b.box(3.26,.05,2.66,W.charLight,{z:-.8,y:1.05+i*.4});
  }
  b.box(3.6, 0.16, 3.0, W.roofDark, { z: -0.7, y: 3.0, rx: -0.12 });
  if (level < 3) windowPane(b, -0.6, 1.6, 0.52, 1.0, 0.6);
  door(b,0.9,0.8,0.54,0.76,1.85,W.charLight);
  vent(b,0.9,2.75,0.56,0.36);
  for(const x of [-2.2,2.2]) for(const z of [-2.2,2.2]) { b.box(0.07,0.35,0.07,W.metal,{x,z,y:0.82}); b.box(0.25,0.05,0.07,W.metal,{x,z,y:1.15}); }
  // ladder on the side
  for (let i = 0; i < 4; i++) b.box(0.6, 0.05, 0.05, W.metal, { x: s / 2 + 0.05, y: 0.1 + i * 0.25, z: 1.2, ry: Math.PI / 2 });
  b.box(0.05, 1.2, 0.05, W.metal, { x: s / 2 + 0.05, y: -0.2, z: 0.9 });
  b.box(0.05, 1.2, 0.05, W.metal, { x: s / 2 + 0.05, y: -0.2, z: 1.5 });
  a.chimney = chimney(b, -1.2, -1.6, 3.1, 1.0, 0.1);
  lantern(b, -s / 2 + 0.3, s / 2 - 0.3, 1.0);
  a.glow = [0, 1.5, 0.6];
  a.roof = 3.6;
  a.deck = 0.82;
  return { b, a };
}

function smoke(level) {
  const b = new GB();
  const a = {};
  b.box(4.0, 0.25, 4.0, W.stoneDark);
  b.box(3.3, 2.0, 3.3, W.char, { y: 0.25 });
  for (let i = 0; i < 5; i++) {
    b.box(3.42, 0.08, 3.42, W.charLight, { y: 0.45 + i * 0.38 });
    for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) b.cyl(0.13, 0.13, 0.35, 6, '#5a4e45', { x, z, y: 0.35 + i * 0.38, rz: Math.PI / 2, center: true });
  }
  b.gable(4.1, 1.5, 4.0, '#6d8f4e', { y: 2.25 });
  for (let i = 0; i < 10; i++) b.blob(0.24, i % 2 ? '#7fa25c' : '#6a904c', { x: -1.5 + (i % 5) * 0.75, y: 2.8 + (i < 5 ? 0.3 : 0), z: i < 5 ? -0.9 : 0.9, sy: 0.7, shade: false }, 'solid', 0, 0.12);
  door(b,0,0.27,1.69,0.82,1.6,W.char);
  vent(b,-1.08,1.65,1.71,0.35);
  // firewood stack
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.cyl(0.13, 0.13, 1.1, 6, i % 2 ? '#a07a52' : '#8e6c48', { x: 2.05 + 0, z: -1.0 + i * 0.27 + r * 0.13, y: 0.13 + r * 0.24, rx: Math.PI / 2, center: true });
  a.chimney = [0, 3.4, 0];
  a.smokeRoof = true;
  if (level >= 2) { b.box(2.2, 0.1, 0.4, '#8e6c48', { x: -1.0, z: 2.0, y: 0.45 }); }
  if (level >= 3) { lantern(b, 1.2, 2.2, 1.1); b.cyl(0.25, 0.3, 0.6, 7, W.stone, { x: -2.1, z: 1.6 }); }
  a.glow = [0, 1.0, 1.7];
  a.roof = 3.8;
  return { b, a };
}

function panorama(level) {
  const b = new GB();
  const a = {};
  b.box(6.3, 0.25, 4.5, W.concrete);
  b.box(5.8,2.7,0.14,W.wood,{y:0.25,z:-2.03});
  for(const x of [-2.83,2.83]) b.box(0.14,2.7,3.6,W.wood,{x,y:0.25,z:-0.3});
  b.box(1.35,2.7,0.14,W.wood,{x:2.2,y:0.25,z:1.43});
  facadeBoards(b,1.26,2.6,2.2,0.3,1.52,W.woodMid);
  slats(b, -2.8, 2.8, 0.25, -2.12, 2.7, W.woodMid, 0.125);
  // glass front with dark frame
  for(const x of [-2.77,1.37]) b.box(0.09,2.3,0.1,W.char,{x,y:0.45,z:1.56});
  for(const y of [0.45,2.69]) b.box(4.2,0.08,0.1,W.char,{x:-0.7,y,z:1.56});
  b.box(0.065,2.3,0.1,W.char,{x:-0.7,y:0.45,z:1.56});
  b.box(4.0, 2.1, 0.1, '#cfe6ea', { x: -0.7, y: 0.55, z: 1.55 }, 'glass');
  // Interior timber benches, open underneath, visible through the full-height pane.
  for(const [z,y] of [[-1.1,.98],[-.28,.52]]){
    for(let i=0;i<5;i++)b.box(3.7,.07,.105,i%2?W.wood:W.woodMid,{x:-.65,y,z:z+i*.115});
    for(const x of [-2.25,.95])b.box(.1,y-.25,.42,W.woodDark,{x,y:.25,z:z+.22});
  }
  b.box(.7,.7,.7,W.metal,{x:1.8,y:.25,z:-.9});
  for(let i=0;i<6;i++)b.box(.17,.12,.17,i%2?W.stone:W.stoneDark,{x:1.58+(i%3)*.19,y:.95,z:-1.04+Math.floor(i/3)*.2});
  door(b,2.2,0.27,1.55,0.84,2.1,W.charLight);
  deckPlanks(b,5.8,3.6,0.26,W.wood);
  if(level>=3){
    // Roof is physically cut around glazed skylights; no opaque slab under the glass.
    const holes=[-2,-.4,1.2];
    for(let i=0;i<64;i++){
      const x=-3.2+(i+.5)*.1;
      if(holes.some(h=>Math.abs(x-h)<.451)){
        b.box(.101,.22,1.5,W.char,{x,y:2.95,z:-1.6});
        b.box(.101,.22,1.85,W.char,{x,y:2.95,z:.975});
      }else b.box(.101,.22,4.3,W.char,{x,y:2.95,z:-.2});
    }
    for(const x of holes)b.box(.94,.035,.94,'#aec3b5',{x,y:3.08,z:-.4},'glass');
  }else b.box(6.4,.22,4.3,W.char,{y:2.95,z:-.2});
  b.box(0.06, 0.06, 0.06, W.window, { x: 2.2, y: 2.0, z: 1.6 }, 'glow');
  a.chimney = chimney(b, 2.2, -1.4, 3.15, 0.9, 0.12);

  if (level >= 2) { plantPot(b, -3.0, 1.9); plantPot(b, 3.0, 1.9, 0.8); }
  a.glow = [-0.7, 1.4, 1.6];
  a.roof = 3.3;
  return { b, a };
}

function arena(level) {
  const b = new GB();
  const a = {};
  b.cyl(4.4, 4.5, 0.3, 12, W.concrete);
  b.cyl(3.9, 3.9, 3.3, 12, W.wood, { y: 0.3 });
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    b.box(0.12, 3.2, 0.1, W.woodMid, { x: Math.cos(ang) * 3.92, z: Math.sin(ang) * 3.92, y: 0.35, ry: -ang + Math.PI / 2 });
  }
  b.cyl(4.2, 4.2, 0.2, 12, W.char, { y: 3.55 });
  b.cone(4.3,2.4,12,level>=3?'#8c7a5b':level>=2?'#665b48':W.roofDark,{y:3.7});
  b.torus(3.95, 0.07, '#ffcf8a', { y: 3.6, rx: Math.PI / 2 }, 'neon', 24);
  b.cyl(0.7, 0.7, 0.6, 8, W.char, { y: 5.9 });
  // grand porch
  b.box(3.4, 0.2, 1.5, W.wood, { z: 4.3, y: 0.3 });
  for (const x of [-1.5, 1.5]) b.box(0.22, 2.9, 0.22, W.char, { x, z: 4.8, y: 0.3 });
  b.box(3.6, 0.2, 1.8, W.char, { z: 4.3, y: 3.2 });
  door(b,-0.39,0.42,3.92,0.71,2.35,W.charLight);
  door(b,0.39,0.42,3.92,0.71,2.35,W.charLight);
  deckPlanks(b,3.2,1.35,0.51,W.wood);
  steps(b,0,5.0,1.8,W.stoneDark);
  b.box(2.6, 0.5, 0.1, '#2f4a3a', { z: 4.9, y: 3.35 });
  a.chimney = [1.6, 6.0, -1.5];
  chimney(b, 1.6, -1.5, 4.4, 1.6, 0.16);
  chimney(b, -1.8, -1.2, 4.4, 1.6, 0.16);
  a.chimney2 = [-1.8, 6.2, -1.2];
  for (const [x, z] of [[-4.4, 3.3], [4.4, 3.3]]) {
    b.cyl(0.05, 0.05, 4.2, 4, W.metal, { x, z });
    b.box(0.9, 0.55, 0.03, level >= 3 ? W.linen : W.teal, { x: x + 0.47, z, y: 3.7 });
  }
  if (level >= 2) for (let i = 0; i < 8; i++) { const ang = (i / 8) * Math.PI * 2; b.box(0.25, 0.25, 0.25, '#ffe9c2', { x: Math.cos(ang) * 4.3, z: Math.sin(ang) * 4.3, y: 0.32 }, 'glow'); }
  a.glow = [0, 2.0, 4.0];
  a.roof = 6.4;
  return { b, a };
}

// ——————————————————————— Cooling ———————————————————————
function shower(level) {
  const b = new GB();
  const a = {};
  b.box(1.9, 0.14, 1.5, W.wood);
  deckPlanks(b, 1.85, 1.45, 0.15, W.wood, 'z');
  for (const x of [-0.85, 0.85]) b.box(0.14, 2.6, 0.14, W.woodDark, { x, z: -0.55 });
  b.box(1.9, 0.14, 0.18, W.woodDark, { y: 2.6, z: -0.55 });
  for (const x of [-0.42, 0.42]) {
    b.box(0.06, 0.06, 0.5, W.metal, { x, y: 2.45, z: -0.32 });
    b.cyl(0.16, 0.12, 0.06, 8, W.metal, { x, y: 2.36, z: -0.08 });
  }
  b.box(1.6, 1.7, 0.06, W.woodMid, { y: 0.3, z: -0.62 });
  for(const x of [-0.42,0.42]) { b.box(0.04,1.75,0.04,W.metal,{x,y:0.4,z:-0.54}); b.box(0.14,0.05,0.06,W.brass,{x,y:1.0,z:-0.48}); }
  for(let i=0;i<5;i++) b.box(0.025,0.012,0.44,W.metal,{x:-0.16+i*0.08,y:0.21,z:0.3});
  if (level >= 2) { b.cyl(0.24, 0.2, 0.36, 8, W.wood, { x: 0, y: 2.75, z: -0.4 }); b.box(0.02, 0.9, 0.02, '#ddd', { x: 0.12, y: 1.8, z: -0.3 }); }
  if(level>=3) { b.box(0.3,0.09,0.22,W.metal,{x:0,y:2.92,z:-0.4}); towelStack(b,0,0.3,-0.45,2); }
  a.drips = [[-0.42, 2.3, -0.08], [0.42, 2.3, -0.08]];
  return { b, a };
}

function plunge(level) {
  const b = new GB(), a = {};
  b.box(2.2,0.16,2.2,W.woodDark);
  // An actual open basin: the water remains visible inside four stave walls.
  for (const z of [-1.0,1.0]) b.box(2.2,0.9,0.2,W.woodMid,{z,y:0.16});
  for (const x of [-1.0,1.0]) b.box(0.2,0.9,1.8,W.wood,{x,y:0.16});
  for (const y of [0.3,0.82]) {
    for (const z of [-1.11,1.11]) b.box(2.24,0.08,0.04,W.metal,{z,y});
    for (const x of [-1.11,1.11]) b.box(0.04,0.08,2.24,W.metal,{x,y});
  }
  b.box(1.8,0.04,1.8,W.iceWater,{y:0.81,shade:false},'water');
  for (let i=0;i<9;i++) for (const z of [-1.115,1.115])
    b.box(0.025,0.86,0.025,W.woodDark,{x:-0.88+i*0.22,z,y:0.17});
  steps(b,0,1.38,0.9);
  if (level>=2) {
    b.box(0.08,0.9,0.08,W.metal,{x:0.64,z:1.2,y:0.4});
    b.box(0.08,0.08,0.6,W.metal,{x:0.64,z:1.02,y:1.3});
    for (let i=0;i<4;i++) b.box(0.18,0.12,0.18,'#f4fbfc',{x:Math.cos(i*1.7)*0.5,z:Math.sin(i*1.7)*0.5,y:0.82});
  }
  if (level>=3) {
    b.box(0.6,0.6,0.5,'#d6d6d0',{x:-1.4,z:-0.4});
    b.box(0.4,0.18,0.04,W.teal,{x:-1.4,z:-0.13,y:0.3},'neon');
  }
  b.box(0.12,0.12,0.035,W.brass,{x:0,y:0.5,z:1.14});
  a.water=[0,0.84,0]; return {b,a};
}

function jetty(level) {
  const b = new GB();
  const a = {};
  // deck sits a little above the water line; posts drop into the lake
  const y = 0.55;
  b.box(1.9, 0.12, 9.4, W.wood, { y });
  for (let i = 0; i < 18; i++) b.box(1.92, 0.03, 0.05, W.woodDark, { y: y + 0.12, z: -4.5 + i * 0.52, shade: false });
  for (let z = -4.4; z <= 4.4; z += 1.8) for (const x of [-0.85, 0.85]) b.cyl(0.09, 0.09, 2.6, 5, W.woodDark, { x, z, y: y - 2.45 });
  // ladder at the far end
  for (let i = 0; i < 4; i++) b.box(0.6, 0.05, 0.05, W.metal, { y: y - 0.2 - i * 0.3, z: -4.75 });
  for (const x of [-0.3, 0.3]) b.box(0.05, 1.4, 0.05, W.metal, { x, y: y - 1.1, z: -4.75 });
  if (level >= 2) { b.box(0.05, 1.0, 0.05, W.metal, { x: -0.8, y: y + 0.12, z: -4.3 }); b.box(0.05, 1.0, 0.05, W.metal, { x: 0.8, y: y + 0.12, z: -4.3 }); }
  if (level >= 3) { b.box(1.0, 0.1, 1.4, W.wood, { y: y + 1.0, z: -4.3 }); for (const x of [-0.4, 0.4]) b.box(0.08, 1.0, 0.08, W.woodDark, { x, z: -3.8, y: y + 0.1 }); }
  lantern(b, 0.85, 4.2, 1.0 + y);
  a.deckY = y + 0.12;
  return { b, a };
}

function icepool(level) {
  const b = new GB();
  const a = {};
  b.box(4.4,0.16,3.4,W.stoneDark);
  for(const z of [-1.55,1.55]) b.box(4.4,0.38,0.3,W.stone,{z,y:0.16});
  for(const x of [-2.05,2.05]) b.box(0.3,0.38,2.8,W.stone,{x,y:0.16});
  for(const z of [-1.52,1.52]) b.box(4.4,0.06,0.34,W.offwhite,{z,y:0.54});
  for(const x of [-2.02,2.02]) b.box(0.34,0.06,2.8,W.offwhite,{x,y:0.54});
  b.box(3.6, 0.06, 2.6, '#69a6b0', { y: 0.46, shade: false }, 'water');
  for (let i = 0; i < 7; i++) b.box(0.3, 0.16, 0.25, '#f4fbfc', { x: -1.5 + i * 0.5, z: (i % 3 - 1) * 0.6, y: 0.46, ry: i * 0.7, shade: false });
  b.box(1.0, 0.25, 0.4, W.stoneDark, { z: 1.85 });
  if (level >= 2) for (let i = 0; i < 4; i++) b.box(0.2, 0.08, 0.2, '#9feaf2', { x: -1.5 + i, y: 0.3, z: 1.31 }, 'neon');
  if (level >= 3) {
    for (const x of [-1.9, 1.9]) b.box(0.4, 2.4, 0.4, W.stone, { x, z: -1.5 });
    b.box(4.2, 0.4, 0.5, W.stone, { y: 2.4, z: -1.5 });
  }
  for(const x of [-.42,.42]){
    b.box(.055,.85,.055,W.metal,{x,z:1.32,y:.18});
    b.box(.055,.055,.55,W.metal,{x,z:1.13,y:1.03});
  }
  for(const y of [.16,.36,.56]) b.box(.8,.055,.055,W.metal,{y,z:.94});
  a.label={text:'ICE  6°C',x:1.3,y:.28,z:1.725,w:.72,h:.2};
  a.water = [0, 0.5, 0];
  return { b, a };
}

// ——————————————————————— Relax ———————————————————————
function bench() {
  const b = new GB();
  for(let i=0;i<4;i++) b.box(1.8,0.075,0.1,shift(W.wood,0.97+i*0.018),{y:0.42,z:-0.165+i*0.11});
  for(let i=0;i<3;i++) b.box(1.8,0.1,0.06,W.wood,{y:0.57+i*0.12,z:-0.22,rx:-0.15});
  for(const x of [-0.75,0.75]) for(const y of [0.62,0.86]) b.box(0.025,0.025,0.025,W.brass,{x,y,z:-0.175});
  for (const x of [-0.75, 0.75]) b.box(0.08, 0.42, 0.4, W.woodDark, { x });
  return { b, a: {} };
}

function hammock(level) {
  const b = new GB();
  const colors = [W.linen, W.teal];
  [-0.62, 0.62].forEach((z, k) => {
    for (const x of [-1.7, 1.7]) b.box(0.14, 1.6, 0.14, W.woodDark, { x, z });
    // sagging cloth in three pieces
    b.box(1.1, 0.06, 0.75, colors[k], { x: -1.05, y: 0.95, z, rz: -0.32, shade: false });
    b.box(1.0, 0.06, 0.8, colors[k], { x: 0, y: 0.78, z, shade: false });
    b.box(1.1, 0.06, 0.75, colors[k], { x: 1.05, y: 0.95, z, rz: 0.32, shade: false });
    if (level >= 2) b.box(0.6, 0.08, 0.7, '#e8e0d0', { x: 0.75, y: 0.86, z, rz: 0.2 });
  });
  if (level >= 3) { b.box(4.0, 0.05, 2.4, '#f2ece0', { y: 2.3, rx: 0.05, shade: false }); for (const [x, z] of [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]]) b.box(0.08, 2.3, 0.08, W.woodDark, { x, z }); }
  return { b, a: {} };
}

function deck(level) {
  const b=new GB();b.box(5.2,.22,3.6,W.woodDark);deckPlanks(b,5.1,3.5,.23,W.wood,'z');
  for(const x of [-1.8,-.6,.6,1.8]){
    for(const xx of [x-.3,x+.3]){
      b.box(.075,.3,1.9,W.char,{x:xx,y:.24,z:-.15});
      for(const z of [-.85,.58])b.box(.075,.18,.075,W.char,{x:xx,y:.23,z});
      b.box(.065,.08,1.08,W.wood,{x:xx,y:.72,z:.03});
    }
    b.box(.64,.09,1.42,W.wood,{x,y:.51,z:.15});
    b.box(.64,.09,.7,W.woodDark,{x,y:.83,z:-.78,rx:.68,center:true});
    b.box(.58,.08,1.35,level>=2?W.cushion:'#aeb4a7',{x,y:.6,z:.15,shade:false});
    b.box(.58,.075,.64,level>=2?W.linen:'#c5c8ba',{x,y:.91,z:-.78,rx:.68,center:true,shade:false});
    b.box(.44,.12,.24,W.offwhite,{x,y:1.10,z:-1.01,rx:.68,center:true,shade:false});
    if(level>=2){b.box(.6,.05,.5,'#72847c',{x,y:.69,z:.62});for(let i=0;i<4;i++)b.box(.6,.012,.018,W.linen,{x,y:.743,z:.44+i*.1});}
  }
  b.box(.38,.49,.4,W.wood,{x:2.3,z:1.1,y:.24});towelStack(b,2.3,.74,1.1,2);
  if(level>=3){
    // An open view deck gains a low privacy back, rather than another generic pergola.
    for(let i=0;i<35;i++)b.box(.09,1.05,.055,W.woodDark,{x:-2.38+i*.14,y:.24,z:-1.68});
    for(let i=0;i<4;i++)plantPot(b,-2.32+i*1.55,-1.46,.6);
  }
  return {b,a:{}};
}

function firepit(level) {
  const b = new GB();
  const a = {};
  b.cyl(2.3, 2.3, 0.06, 12, '#b8a98d', { shade: false });
  const ringR = level >= 3 ? 0.85 : 0.7;
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    b.dodeca(0.24, i % 2 ? W.stone : W.stoneDark, { x: Math.cos(ang) * ringR, z: Math.sin(ang) * ringR, y: 0.15, sy: 0.75 });
  }
  b.cyl(0.55, 0.6, 0.08, 9, '#3a302a', { y: 0.04 });
  for (let i = 0; i < 4; i++) b.cyl(0.07, 0.07, 0.8, 5, '#6b4e36', { y: 0.2, rz: Math.PI / 2, ry: i * 0.8, center: true });
  b.cone(0.38, 0.85, 6, '#ff9a3c', { y: 0.12 }, 'fire');
  b.cone(0.24, 0.6, 5, '#ffd27a', { y: 0.14, x: 0.06 }, 'fire');
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + Math.PI / 2;
    b.cyl(0.28, 0.3, 0.42, 7, i % 2 ? '#8e6c48' : '#7d5f40', { x: Math.cos(ang) * 1.75, z: Math.sin(ang) * 1.75 });
    if (level >= 2) b.box(0.42, 0.06, 0.42, '#efe6d4', { x: Math.cos(ang) * 1.75, z: Math.sin(ang) * 1.75, y: 0.42, ry: ang, shade: false });
  }
  a.fire = [0, 0.5, 0];
  return { b, a };
}

function hottub(level) {
  const b = new GB(), a = {};
  const r=1.3, step=0.125;
  b.box(2.7,0.16,2.7,W.woodDark);
  // A stepped circular rim made from individual staves, with no opaque lid.
  for(let ix=-11;ix<11;ix++) for(let iz=-11;iz<11;iz++){
    const x=(ix+.5)*step,z=(iz+.5)*step,d=x*x+z*z;
    if(d>r*r || d<1.04*1.04) continue;
    b.box(step-0.01,0.84,step-0.01,(ix+iz)%2?W.wood:W.woodMid,{x,z,y:0.16});
    b.box(step+0.015,0.08,step+0.015,W.woodDark,{x,z,y:1.0});
    for(const y of [0.3,0.78]) b.box(step+0.025,0.06,step+0.025,W.metal,{x,z,y});
  }
  b.cyl(1.05,1.05,0.04,16,'#67bfb8',{y:0.87,shade:false},'water');
  steps(b,0,1.62,0.95);
  b.box(0.48,0.75,0.48,W.metal,{x:-1.45,z:-0.5});
  b.box(0.28,0.26,0.04,'#b06d35',{x:-1.45,z:-0.25,y:0.19},'glow');
  a.chimney=chimney(b,-1.45,-0.5,0.75,1.65,0.1);
  if(level>=2){
    b.box(0.8,0.07,0.38,W.woodDark,{x:1.2,z:0,y:1.05});
    for(const z of [-.1,.12]) b.box(0.13,0.18,0.13,W.offwhite,{x:1.2,z,y:1.12});
    b.box(0.16,0.65,0.16,W.woodDark,{x:1.42,z:-1.15,y:0.16});
    b.box(0.36,0.07,0.36,W.wood,{x:1.42,z:-1.15,y:.81});
  }
  if(level>=3){
    for(const [x,z] of [[1.6,-1.3],[1.6,1.3],[-1.6,1.3]]) b.box(.1,2.6,.1,W.woodDark,{x,z});
    b.box(.1,.08,2.7,W.woodDark,{x:1.6,y:2.6});
    b.box(3.3,.08,.1,W.woodDark,{z:1.3,y:2.6});
    for(let i=0;i<10;i++) b.box(.1,.12,.1,'#ffd9a0',{x:1.6-(i<5?0:(i-5)*.64),z:i<5?-1.3+i*.65:1.3,y:2.4},'neon');
  }
  a.water=[0,.9,0];a.steam=[0,1.0,0];return {b,a};
}

function lounge(level) {
  const b = new GB();
  const a = {};
  b.box(6.2, 0.25, 4.6, W.concrete);
  b.box(6.0, 0.08, 4.4, W.wood, { y: 0.25 });
  // frame
  const fc = W.char;
  for (const x of [-3, -1, 1, 3]) for (const z of [-2.2, 2.2]) b.box(0.08, 2.4, 0.08, fc, { x, z, y: 0.25 });
  for (const z of [-2.2, 2.2]) b.box(6.0, 0.08, 0.08, fc, { y: 2.65, z });
  for (const x of [-3, 3]) b.box(0.08, 0.08, 4.4, fc, { x, y: 2.65 });
  b.box(6.0, 2.4, 0.04, '#cfe6ea', { y: 0.25, z: -2.2 }, 'glass');
  b.box(0.04, 2.4, 4.4, '#cfe6ea', { x: -3, y: 0.25 }, 'glass');
  b.box(0.04, 2.4, 4.4, '#cfe6ea', { x: 3, y: 0.25 }, 'glass');
  b.box(2.2, 2.4, 0.04, '#cfe6ea', { x: -1.9, y: 0.25, z: 2.2 }, 'glass');
  b.box(2.2, 2.4, 0.04, '#cfe6ea', { x: 1.9, y: 0.25, z: 2.2 }, 'glass');
  b.gable(4.5, 1.3, 6.1, '#cfe6ea', { y: 2.69, ry: Math.PI / 2 }, 'glass');
  b.box(0.08, 0.08, 6.1, fc, { y: 3.95, ry: Math.PI / 2 });
  // plants
  for (const [x, z] of [[-2.6, -1.8], [2.6, -1.8], [-2.6, 1.6], [2.6, 1.6]]) { b.cyl(0.3, 0.24, 0.5, 7, W.terracotta, { x, z, y: 0.3 }); b.blob(0.55, W.leaf, { x, z, y: 1.15, shade: false }, 'solid', 1, 0.12); }
  if (level >= 3) for (const x of [-1, 1]) { b.cyl(0.3, 0.24, 0.5, 7, W.terracotta, { x, z: -1.8, y: 0.3 }); b.blob(0.5, '#6a9a50', { x, z: -1.8, y: 1.3, shade: false }, 'solid', 1, 0.1); b.sphere(0.08, '#f0d060', { x: x + 0.2, z: -1.6, y: 1.4 }, 'solid', 0); }
  // loungers and seats
  for (const x of [-2, -0.7, 0.7, 2]) {
    b.box(0.62, 0.1, 1.5, W.woodDark, { x, y: 0.55, z: -0.9 });
    b.box(0.58, 0.08, 1.3, W.cushion, { x, y: 0.63, z: -0.85, shade: false });
  }
  for (const x of [-1.6, -0.5, 0.6, 1.7]) b.box(0.6, 0.45, 0.5, '#d8c9a8', { x, z: 0.9, y: 0.3 });
  if(level>=2) { b.cyl(0.3,0.3,0.6,8,W.wood,{x:0,z:0.1,y:0.3}); b.cyl(0.1,0.1,0.22,8,W.cushion,{x:0,z:0.1,y:0.9}); towelStack(b,-1.6,0.78,0.9,3); }
  for(const x of [-2,-0.7,0.7,2]) b.box(0.48,0.1,0.26,W.linen,{x,y:0.73,z:-1.3});
  b.box(0.7,2.25,0.06,W.char,{y:0.28,z:2.24});
  b.box(0.53,2.1,0.065,'#cfe6ea',{y:0.35,z:2.28},'glass');
  b.box(0.035,0.26,0.06,W.brass,{x:0.19,y:1.12,z:2.33});
  a.glow = [0, 1.6, 0];
  return { b, a };
}

// ——————————————————————— Decor ———————————————————————
function lanternDecor() { const b = new GB(); lantern(b, 0, 0, 1.4); b.cyl(0.14, 0.18, 0.12, 6, W.stoneDark); return { b, a: { light: [0, 1.5, 0] } }; }
function flowers() {
  const b = new GB();
  b.box(1.8, 0.3, 1.0, W.woodMid);
  b.box(1.7, 0.06, 0.9, '#5a4535', { y: 0.3 });
  const cols = ['#e7e2d4','#b7aa77','#b88f95','#9aaab4','#b78670','#a097b1'];
  for (let i = 0; i < 16; i++) {
    const x = -0.7 + (i % 6) * 0.28, z = -0.3 + Math.floor(i / 6) * 0.3;
    b.box(0.03, 0.3, 0.03, W.leaf, { x, z, y: 0.3, shade: false });
    b.sphere(0.09, cols[i % cols.length], { x, z, y: 0.62, shade: false }, 'solid', 0);
  }
  return { b, a: {} };
}
function rocks() {
  const b=new GB();
  // Interlocking weathered volumes retain a natural outline at the 12.5 cm scale.
  const rock=(x,z,r,sy,colour)=>{
    const y=r*sy*.73;
    b.blob(r,colour,{x,z,y,sx:1,sy,sz:.83});
    b.blob(r*.62,'#8c938a',{x:x-r*.28,z:z+r*.22,y:y*.78,sy:sy*.9,sz:.9});
    // Thin moss tufts follow the top of the stone rather than forming a lid.
    for(const [dx,dz,scale] of [[-.22,-.1,.19],[.06,.06,.23],[.24,-.14,.14]]){
      const yy=y+r*sy*Math.sqrt(1-dx*dx-dz*dz);
      b.blob(r*scale,'#748465',{x:x+dx*r,z:z+dz*r,y:yy-.018,sy:.18,sz:.8,shade:false});
    }
  };
  rock(-.29,-.16,.48,.79,'#969c94');
  rock(.42,.27,.33,.7,'#858f86');
  rock(-.5,.42,.22,.64,'#a0a599');
  for(const [x,z] of [[.63,-.4],[.05,.55],[-.73,-.35]])b.blob(.09,'#9b9e94',{x,z,y:.04,sy:.65});
  return {b,a:{}};
}

function bunting() {
  const b = new GB();
  for (const x of [-2.05, 2.05]) b.cyl(0.05, 0.06, 2.6, 5, W.woodDark, { x });
  const cols = [W.terracotta,W.linen,W.teal,'#ded9cd','#9b8d85'];
  for (let i = 0; i < 11; i++) {
    const t = i / 10, x = -1.9 + t * 3.8, y = 2.45 - Math.sin(t * Math.PI) * 0.5;
    b.cone(0.13, 0.32, 3, cols[i % cols.length], { x, y: y - 0.32, rx: Math.PI, shade: false, sz: 0.25 });
  }
  b.box(4.1, 0.02, 0.02, '#ddd', { y: 2.4 });
  return { b, a: {} };
}
function sign() {
  const b = new GB();
  for (const x of [-0.75, 0.75]) b.box(0.12, 1.6, 0.12, W.woodDark, { x });
  b.box(1.9, 0.75, 0.1, '#2f4a3a', { y: 1.05 });
  b.box(1.95, 0.1, 0.16, W.woodDark, { y: 1.82 });
  for(const x of [-0.78,0.78]) for(const y of [1.16,1.65]) b.box(0.045,0.045,0.025,W.brass,{x,y,z:0.065});
  return { b, a: { sign: [0, 1.42, 0.07] } };
}

const MAKERS = { reception, changing, kiosk, cafe, tent, barrel, pod, cabin, floating, smoke, panorama, arena, shower, plunge, jetty, icepool, bench, hammock, deck, firepit, hottub, lounge, lantern: lanternDecor, flowers, rocks, bunting, sign };
const make=(type,level)=>CRAFT_TYPES.has(type)?craftModel(type,level,W):MAKERS[type](level);

const treeGeoCache = {};
const familyFits=new Map();
function familyFit(type) {
  if(familyFits.has(type))return familyFits.get(type);
  const def=BUILDINGS[type];let width=0,depth=0;
  for(let level=1;level<=def.levels.length;level++){
    const {b}=make(type,level);addUpgradeDetails(b,type,level,W);
    const group=b.build(),bounds=new THREE.Box3().setFromObject(group);
    width=Math.max(width,Math.abs(bounds.min.x)*2,Math.abs(bounds.max.x)*2);
    depth=Math.max(depth,Math.abs(bounds.min.z)*2,Math.abs(bounds.max.z)*2);
    group.traverse(o=>{if(o.geometry)o.geometry.dispose();});
  }
  const scale={sx:Math.min(1,def.fp[0]/width),sz:Math.min(1,def.fp[1]/depth)};
  familyFits.set(type,scale);return scale;
}
export function buildModel(type, level = 1, modules = [], {annexPreview=false}={}) {
  if (type === 'birch' || type === 'pine') {
    const geo = (treeGeoCache[type] ||= treeGeometry(type, 1));
    const m = new THREE.Mesh(geo, MAT.solid);
    m.castShadow = true; m.receiveShadow = true;
    m.scale.setScalar(type === 'pine' ? 0.62 : 0.72);
    m.userData.shared = true;
    const group = new THREE.Group();
    group.add(m);
    return { group, anchors: {} };
  }
  const { b, a } = make(type,level);
  addUpgradeDetails(b,type,level,W);
  addDevelopmentGeometry(b,type,level,modules,a,W);
  const group = b.build();
  if(a.label && typeof document !== 'undefined'){
    const l=a.label,sign=textSign(l.text,l.w,l.h,{font:'Nunito'});
    sign.position.set(l.x,l.y+l.h/2,l.z);group.add(sign);
  }
  const scale=fitFootprint(group,a,BUILDINGS[type]?.fp,familyFit(type));
  a.architecture=fitArchitecture(architecture(type,level),scale.sx,scale.sz);
  a.development={installed:[...modules]};
  if(annexPreview&&modules.includes('saunaAnnex')){
    const dx=-(BUILDINGS[type].fp[0]+1.2),child=buildModel(type,1).group;child.position.x=dx;group.add(child);group.add(annexLink(type,dx));
  }
  return { group, anchors: a };
}

export function annexLink(type,dx) {
  const b=new GB(),def=BUILDINGS[type],z=def.fp[1]*.34;
  b.box(Math.abs(dx),.16,.85,W.wood,{x:dx/2,y:.18,z});
  for(let i=0;i<Math.ceil(Math.abs(dx)/.125);i++)b.box(.11,.04,.83,W.woodMid,{x:Math.min(0,dx)+i*.125,y:.34,z});
  for(const x of [dx*.18,dx*.82])b.box(.09,2.35,.09,W.woodDark,{x,z:z+.38,y:.2});
  b.box(Math.abs(dx)+.2,.12,1.05,W.char,{x:dx/2,y:2.55,z});
  b.box(Math.abs(dx),.04,.05,W.linen,{x:dx/2,y:2.49,z:z+.48},'glow');
  return b.build();
}

// Decorations and roof overhangs must not silently grow collision footprints at higher tiers.
// Apply only horizontal compression where an authored envelope previously exceeded the catalogue.
function fitFootprint(group,anchors,fp,scale) {
  if(!fp) return {sx:1,sz:1};
  const bounds=new THREE.Box3().setFromObject(group),extentX=Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))*2,extentZ=Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z))*2;
  const sx=scale?.sx??Math.min(1,fp[0]/extentX),sz=scale?.sz??Math.min(1,fp[1]/extentZ);
  if(sx===1&&sz===1) return {sx,sz};
  // Bake the adjustment into the geometry: the world animates the group scale during construction.
  group.traverse(o=>{if(o.geometry)o.geometry.scale(sx,1,sz);});
  group.traverse(o=>{for(const q of o.userData.lightSources||[]){q.position[0]*=sx;q.position[2]*=sz;}});
  const scalePoints=value=>{
    if(Array.isArray(value)&&value.length===3&&value.every(Number.isFinite)){value[0]*=sx;value[2]*=sz;}
    else if(Array.isArray(value)) value.forEach(scalePoints);
  };
  Object.values(anchors).forEach(scalePoints);
  return {sx,sz};
}

// A text sign rendered to a canvas texture.
export function textSign(text, w, h, { fg = '#f4efe2', bg = '#2f4a3a', font = 'Fredoka' } = {}) {
  const c = document.createElement('canvas');
  const scale = 128;
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = c.height * 0.62;
  g.font = `600 ${size}px ${font}, sans-serif`;
  while (g.measureText(text).width > c.width * 0.9 && size > 8) { size -= 2; g.font = `600 ${size}px ${font}, sans-serif`; }
  g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return mesh;
}

// Wooden scaffold around something being built.
export function scaffold(fp) {
  const b = new GB();
  const [w, d] = fp;
  const hw = w / 2 + 0.3, hd = d / 2 + 0.3, h = 2.6;
  for (const [x, z] of [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) b.box(0.1, h, 0.1, '#c9a074', { x, z });
  for (const y of [0.9, 1.8, 2.6]) {
    b.box(w + 0.6, 0.08, 0.08, '#b88a5e', { y, z: -hd });
    b.box(w + 0.6, 0.08, 0.08, '#b88a5e', { y, z: hd });
    b.box(0.08, 0.08, d + 0.6, '#b88a5e', { y, x: -hw });
    b.box(0.08, 0.08, d + 0.6, '#b88a5e', { y, x: hw });
  }
  b.box(w + 0.6, 0.06, 0.4, '#d9b98a', { y: 1.8, z: hd + 0.15 });
  b.box(0.6, 0.4, 0.5, '#e3b24c', { x: hw + 0.6, z: hd - 0.2 });
  b.cyl(0.12, 0.12, 0.6, 6, '#cdbb94', { x: hw + 0.6, z: -hd + 0.4, rz: Math.PI / 2, y: 0.12, center: true });
  return b.build();
}
