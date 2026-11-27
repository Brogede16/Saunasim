// Every building, drawn from simple low-poly parts. Front is +z. Origin is the ground centre.
// Each model returns { group, anchors } where anchors mark chimneys, fires, water and glow spots for effects.
import * as THREE from 'three';
import { GB, MAT } from './builder.js';
import { treeGeometry } from './nature.js';

const W = {
  wood: '#c49a6c', woodMid: '#a87b52', woodDark: '#7a5a3e', char: '#3d3632', charLight: '#4d453f',
  white: '#eeebe3', offwhite: '#e2ded4', grey: '#cfccc4', concrete: '#bdb8ae', stone: '#a3a39a', stoneDark: '#85857e',
  roofGreen: '#7aa25e', roofWood: '#8b6446', roofDark: '#4d4540', canvas: '#ebdfc4', canvasDark: '#cdbb94',
  metal: '#3b3d3e', terracotta: '#d9774b', mustard: '#e3b24c', teal: '#5fb3a8', water: '#a9dde2', iceWater: '#cdeef0',
  window: '#33403f', cushion: '#efe6d4', leaf: '#5d8f4e',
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

function windowPane(b, x, y, z, w, h, ry = 0) {
  b.box(w + 0.12, h + 0.12, 0.06, W.woodDark, { x, y: y - 0.06, z, ry });
  b.box(w, h, 0.08, W.window, { x, y, z, ry }, 'glow');
}

function slats(b, x0, x1, y, z, h, color, step = 0.22, d = 0.06) {
  for (let x = x0; x <= x1 + 1e-6; x += step) b.box(0.08, h, d, color, { x, y, z });
}

function deckPlanks(b, w, d, y, color, dir = 'x') {
  const n = Math.round((dir === 'x' ? d : w) / 0.3);
  for (let i = 0; i < n; i++) {
    const t = -((dir === 'x' ? d : w) / 2) + 0.15 + i * 0.3;
    const c = i % 3 === 0 ? color : i % 3 === 1 ? shift(color, 0.94) : shift(color, 1.05);
    if (dir === 'x') b.box(w, 0.08, 0.28, c, { z: t, y, shade: false });
    else b.box(0.28, 0.08, d, c, { x: t, y, shade: false });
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
  slats(b, -2.1, -0.8, 1.55, 1.15, 2.6, W.woodMid);
  b.box(5.3, 0.2, 3.9, W.roofDark, { y: 2.92 });
  b.box(4.7, 0.14, 3.3, W.roofGreen, { y: 3.12, shade: false });
  for (let i = 0; i < 7; i++) b.blob(0.22, '#8fb46a', { x: -2 + i * 0.66, z: -0.8 + (i % 3) * 0.6, y: 3.3, sy: 0.6, shade: false }, 'solid', 0, 0.1);
  b.box(1.05, 2.05, 0.08, W.woodDark, { x: 0.55, z: 1.12, y: 0.22 });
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
  if (level >= 2) {
    b.box(2.0, 2.3, 2.6, W.offwhite, { x: 3.4, z: -0.5, y: 0.2 });
    b.box(2.3, 0.18, 2.9, W.roofDark, { x: 3.4, z: -0.5, y: 2.5 });
    b.box(2.0, 0.12, 2.5, W.roofGreen, { x: 3.4, z: -0.5, y: 2.68, shade: false });
    windowPane(b, 3.4, 1.2, 0.83, 1.1, 0.8);
  }
  if (level >= 3) {
    // towel rack + flags
    b.box(1.6, 0.06, 0.06, W.woodDark, { x: -2.6, y: 1.3, z: 1.4 });
    for (let i = 0; i < 4; i++) b.box(0.32, 0.7, 0.03, ['#f4efe6', W.teal, W.mustard, W.terracotta][i], { x: -3.25 + i * 0.42, y: 0.6, z: 1.42 });
    b.box(0.06, 1.3, 0.06, W.woodDark, { x: -3.4, z: 1.4 });
    b.box(0.06, 1.3, 0.06, W.woodDark, { x: -1.8, z: 1.4 });
  }
  a.sign = [0.2, 3.51, 1.92];
  a.door = [0.55, 0, 1.4];
  return { b, a };
}

function changing(level) {
  const b = new GB();
  b.box(5.9, 0.2, 3.9, W.concrete);
  b.box(5.2, 2.4, 3.0, W.offwhite, { z: -0.2, y: 0.2 });
  slats(b, -2.5, 2.5, 1.4, 1.32, 2.4, W.wood, 0.2);
  b.box(1.0, 2.0, 0.12, W.woodDark, { x: -1.2, z: 1.38, y: 0.2 });
  b.box(1.0, 2.0, 0.12, W.woodDark, { x: 1.2, z: 1.38, y: 0.2 });
  b.gable(3.6, 0.9, 5.8, W.roofWood, { y: 2.6, ry: Math.PI / 2 });
  for (const x of [-2.2, 0, 2.2]) b.cyl(0.25, 0.25, 0.08, 10, W.window, { x, y: 1.9, z: -1.72, rx: Math.PI / 2 }, 'glow');
  b.box(0.7, 0.18, 0.4, W.mustard, { x: 0, y: 2.2, z: 1.45 });
  plantPot(b, 2.6, 1.6, 0.9);
  if (level >= 2) {
    b.box(2.6, 2.2, 2.6, W.white, { x: -3.9, z: -0.2, y: 0.2 });
    b.box(2.9, 0.16, 2.9, W.roofDark, { x: -3.9, z: -0.2, y: 2.4 });
    b.box(1.0, 1.9, 0.1, W.woodDark, { x: -3.9, z: 1.12, y: 0.2 });
  }
  if (level >= 3) {
    b.box(5.2, 0.14, 2.9, W.roofGreen, { y: 3.55, z: -0.2, shade: false });
    lantern(b, -2.9, 1.9);
    lantern(b, 2.9, 1.9);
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
  if (level >= 3) {
    b.cone(0.22, 0.6, 7, '#e8c088', { x: 0.9, y: 2.6, rx: Math.PI });
    b.sphere(0.24, '#f2b8c6', { x: 0.9, y: 2.75, shade: false });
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
  b.cone(1.1, 0.45, 8, W.mustard, { x: 0, z: 2.0, y: 2.0 });
  if (level >= 2) for (let i = 0; i < 6; i++) b.blob(0.3, W.leaf, { x: -2.8 + i * 1.1, y: 2.55, z: 0.2 + (i % 2) * 2, shade: false }, 'solid', 0, 0.1);
  if (level >= 3) for (let i = 0; i < 8; i++) b.sphere(0.07, '#ffd9a0', { x: -2.6 + i * 0.75, y: 2.28, z: 2.2 }, 'neon', 0);
  return { b, a: {} };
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
    for (const z of [-len/2,len/2]) b.box(step-0.015,height,0.12,ix%2?W.wood:W.woodMid,{x,y:centre-height/2,z});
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
    b.box(2.9,0.18,len+0.65,W.roofGreen,{y:2.85});
    for (const x of [-1.35,1.35]) for (const z of [-len/2,len/2]) b.box(0.12,2.85,0.12,W.woodDark,{x,z});
    for (let i=0;i<4;i++) b.box(0.12,0.12,0.12,'#ffd9a0',{x:-0.9+i*0.6,z:len/2+0.25,y:2.66},'neon');
  }
  a.glow=[0,1.6,len/2+0.24]; a.roof=level>=3?3.1:2.8;
  return { b, a };
}

function pod(level) {
  const b = new GB();
  const a = {};
  for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) b.cyl(0.07, 0.1, 0.5, 5, W.metal, { x, z });
  b.sphere(1.5, '#e4e2dc', { y: 1.75, sy: 0.88 }, 'solid', 2);
  b.cyl(1.25, 1.35, 0.25, 14, W.grey, { y: 0.45 });
  b.torus(1.42, 0.05, '#7fe0e8', { y: 2.45, rx: Math.PI / 2 }, 'neon', 18);
  b.cyl(0.5, 0.5, 0.1, 12, W.window, { y: 1.8, z: 1.3, rx: Math.PI / 2 - 0.25 }, 'glow');
  b.torus(0.52, 0.06, W.metal, { y: 1.8, z: 1.32, rx: -0.25 }, 'solid', 12);
  b.box(0.7, 1.3, 0.1, '#c8c4bb', { y: 0.55, z: 1.25, x: 0.65, rx: -0.15, ry: 0.4 });
  steps(b, 0.7, 1.65, 0.8, W.grey);
  a.chimney = chimney(b, -0.6, -0.4, 2.9, 0.8, 0.09);
  if (level >= 2) b.cyl(1.7, 1.7, 0.1, 14, W.wood, { y: 0.05 });
  if (level >= 3) { b.torus(1.5, 0.05, '#ffcf8a', { y: 1.15, rx: Math.PI / 2 }, 'neon', 18); }
  a.glow = [0, 1.8, 1.4];
  a.roof = 3.4;
  return { b, a };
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
  b.box(0.95, 1.9, 0.1, W.woodDark, { z: 1.08, y: 0.48 });
  windowPane(b, 1.15, 1.35, 1.09, 0.7, 0.6);
  windowPane(b, -1.15, 1.35, 1.09, 0.7, 0.6);
  steps(b, 0, 2.35, 1.0, W.wood);
  // stone chimney
  b.box(0.6, 3.6, 0.6, W.stone, { x: -1.2, z: -1.4, y: 0.3 });
  b.box(0.7, 0.14, 0.7, W.stoneDark, { x: -1.2, z: -1.4, y: 3.9 });
  a.chimney = [-1.2, 4.2, -1.4];
  if (level >= 2) {
    b.box(1.0, 0.08, 0.36, W.wood, { x: -1.0, z: 1.95, y: 0.82 });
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
  b.box(3.2, 2.2, 2.6, W.char, { z: -0.8, y: 0.8 });
  for (let i = 0; i < 5; i++) b.box(3.26, 0.05, 2.66, W.charLight, { z: -0.8, y: 1.05 + i * 0.4 });
  b.box(3.6, 0.16, 3.0, W.roofDark, { z: -0.7, y: 3.0, rx: -0.12 });
  if (level >= 3) b.box(2.4, 1.1, 0.06, W.window, { z: 0.52, y: 1.55, x: -0.2 }, 'glow');
  else windowPane(b, -0.6, 1.6, 0.52, 1.0, 0.6);
  b.box(0.8, 1.85, 0.08, W.woodDark, { x: 0.9, z: 0.53, y: 0.8 });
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
  b.box(0.85, 1.6, 0.1, '#2b2522', { z: 1.66, y: 0.25 });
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
  b.box(5.8, 2.7, 3.6, W.wood, { y: 0.25, z: -0.3 });
  slats(b, -2.8, 2.8, 1.6, -2.12, 2.7, W.woodMid, 0.25);
  // glass front with dark frame
  b.box(4.2, 2.3, 0.08, W.char, { x: -0.7, y: 0.45, z: 1.52 });
  b.box(4.0, 2.1, 0.1, '#cfe6ea', { x: -0.7, y: 0.55, z: 1.55 }, 'glass');
  // tiered benches visible through glass
  b.box(3.8, 0.5, 0.9, W.wood, { x: -0.7, y: 0.25, z: 0.9 });
  b.box(3.8, 0.5, 0.9, W.woodMid, { x: -0.7, y: 0.75, z: 0.2 });
  b.box(3.8, 0.5, 0.9, W.wood, { x: -0.7, y: 1.25, z: -0.5 });
  b.box(0.9, 2.1, 0.1, W.char, { x: 2.2, y: 0.25, z: 1.52 });
  b.box(6.4, 0.22, 4.3, W.char, { y: 2.95, z: -0.2 });
  b.box(0.06, 0.06, 0.06, W.window, { x: 2.2, y: 2.0, z: 1.6 }, 'glow');
  a.chimney = chimney(b, 2.2, -1.4, 3.15, 0.9, 0.12);
  if (level >= 3) for (let i = 0; i < 3; i++) b.box(0.9, 0.12, 0.9, '#ffe0b0', { x: -2 + i * 1.6, y: 3.18, z: -0.4 }, 'glow');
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
  b.cone(4.3, 2.4, 12, W.roofDark, { y: 3.7 });
  b.torus(3.95, 0.07, '#ffcf8a', { y: 3.6, rx: Math.PI / 2 }, 'neon', 24);
  b.cyl(0.7, 0.7, 0.6, 8, W.char, { y: 5.9 });
  // grand porch
  b.box(3.4, 0.2, 1.5, W.wood, { z: 4.3, y: 0.3 });
  for (const x of [-1.5, 1.5]) b.box(0.22, 2.9, 0.22, W.char, { x, z: 4.8, y: 0.3 });
  b.box(3.6, 0.2, 1.8, W.char, { z: 4.3, y: 3.2 });
  b.box(1.5, 2.4, 0.12, W.woodDark, { z: 3.9, y: 0.4 });
  b.box(2.6, 0.5, 0.1, '#2f4a3a', { z: 4.9, y: 3.35 });
  a.chimney = [1.6, 6.0, -1.5];
  chimney(b, 1.6, -1.5, 4.4, 1.6, 0.16);
  chimney(b, -1.8, -1.2, 4.4, 1.6, 0.16);
  a.chimney2 = [-1.8, 6.2, -1.2];
  for (const [x, z] of [[-4.4, 3.3], [4.4, 3.3]]) {
    b.cyl(0.05, 0.05, 4.2, 4, W.metal, { x, z });
    b.box(0.9, 0.55, 0.03, level >= 3 ? W.terracotta : W.mustard, { x: x + 0.47, z, y: 3.7 });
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
  if (level >= 2) { b.cyl(0.24, 0.2, 0.36, 8, W.wood, { x: 0, y: 2.75, z: -0.4 }); b.box(0.02, 0.9, 0.02, '#ddd', { x: 0.12, y: 1.8, z: -0.3 }); }
  if (level >= 3) b.box(0.2, 0.2, 0.2, '#e8f6f8', { x: 0, y: 3.0, z: -0.4 });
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
  b.box(4.4, 0.5, 3.4, W.stone);
  b.box(3.6, 0.06, 2.6, W.iceWater, { y: 0.46, shade: false }, 'water');
  for (let i = 0; i < 7; i++) b.box(0.3, 0.16, 0.25, '#f4fbfc', { x: -1.5 + i * 0.5, z: (i % 3 - 1) * 0.6, y: 0.46, ry: i * 0.7, shade: false });
  b.box(1.0, 0.25, 0.4, W.stoneDark, { z: 1.85 });
  if (level >= 2) for (let i = 0; i < 4; i++) b.box(0.2, 0.08, 0.2, '#9feaf2', { x: -1.5 + i, y: 0.3, z: 1.31 }, 'neon');
  if (level >= 3) {
    for (const x of [-1.9, 1.9]) b.box(0.4, 2.4, 0.4, W.stone, { x, z: -1.5 });
    b.box(4.2, 0.4, 0.5, W.stone, { y: 2.4, z: -1.5 });
  }
  a.water = [0, 0.5, 0];
  return { b, a };
}

// ——————————————————————— Relax ———————————————————————
function bench() {
  const b = new GB();
  b.box(1.8, 0.08, 0.45, W.wood, { y: 0.42 });
  b.box(1.8, 0.4, 0.06, W.wood, { y: 0.55, z: -0.22, rx: -0.15 });
  for (const x of [-0.75, 0.75]) b.box(0.08, 0.42, 0.4, W.woodDark, { x });
  return { b, a: {} };
}

function hammock(level) {
  const b = new GB();
  const colors = [W.mustard, W.teal];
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
  const b = new GB();
  b.box(5.2, 0.24, 3.6, W.woodMid);
  deckPlanks(b, 5.1, 3.5, 0.25, W.wood, 'z');
  for (const x of [-1.8, -0.6, 0.6, 1.8]) {
    b.box(0.7, 0.1, 1.8, W.woodDark, { x, y: 0.5, z: -0.2 });
    b.box(0.7, 0.1, 0.6, W.woodDark, { x, y: 0.72, z: -1.1, rx: -0.6 });
    b.box(0.62, 0.08, 1.6, level >= 2 ? W.cushion : '#d8cdb6', { x, y: 0.58, z: -0.15, shade: false });
    for (const z of [-0.9, 0.55]) b.box(0.06, 0.26, 0.06, W.woodDark, { x: x - 0.3, z, y: 0.25 });
  }
  b.cyl(0.25, 0.25, 0.5, 7, W.wood, { x: 2.35, z: 1.2, y: 0.25 });
  if (level >= 3) {
    for (const [x, z] of [[-2.5, -1.7], [2.5, -1.7], [-2.5, 1.7], [2.5, 1.7]]) b.box(0.14, 2.6, 0.14, W.woodDark, { x, z, y: 0.24 });
    for (let i = 0; i < 8; i++) b.box(0.08, 0.1, 3.5, W.woodDark, { x: -2.45 + i * 0.7, y: 2.84 });
    for (let i = 0; i < 6; i++) b.blob(0.28, W.leaf, { x: -2.4 + i, y: 2.95, z: -1.6 + (i % 2) * 3.2, shade: false }, 'solid', 0, 0.1);
  }
  return { b, a: {} };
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
  if (level >= 2) b.cyl(0.3, 0.3, 0.6, 8, W.wood, { x: 0, z: 0.1, y: 0.3 });
  a.glow = [0, 1.6, 0];
  return { b, a };
}

// ——————————————————————— Decor ———————————————————————
function lanternDecor() { const b = new GB(); lantern(b, 0, 0, 1.4); b.cyl(0.14, 0.18, 0.12, 6, W.stoneDark); return { b, a: { light: [0, 1.5, 0] } }; }
function flowers() {
  const b = new GB();
  b.box(1.8, 0.3, 1.0, W.woodMid);
  b.box(1.7, 0.06, 0.9, '#5a4535', { y: 0.3 });
  const cols = ['#f3efe6', '#f2d36b', '#e9a3b7', '#9fb7e8', '#e8836a', '#c9a6e8'];
  for (let i = 0; i < 16; i++) {
    const x = -0.7 + (i % 6) * 0.28, z = -0.3 + Math.floor(i / 6) * 0.3;
    b.box(0.03, 0.3, 0.03, W.leaf, { x, z, y: 0.3, shade: false });
    b.sphere(0.09, cols[i % cols.length], { x, z, y: 0.62, shade: false }, 'solid', 0);
  }
  return { b, a: {} };
}
function rocks() {
  const b = new GB();
  b.dodeca(0.75, '#9a9d93', { y: 0.35, sy: 0.65, ry: 0.3 });
  b.dodeca(0.45, '#8a8e84', { x: 0.75, z: 0.3, y: 0.2, sy: 0.7 });
  b.dodeca(0.3, '#a6a99e', { x: -0.6, z: 0.45, y: 0.12, sy: 0.8 });
  b.blob(0.35, '#6f9a52', { y: 0.68, x: 0.05, sy: 0.35, shade: false }, 'solid', 1, 0.1);
  return { b, a: {} };
}
function bunting() {
  const b = new GB();
  for (const x of [-2.05, 2.05]) b.cyl(0.05, 0.06, 2.6, 5, W.woodDark, { x });
  const cols = [W.terracotta, W.mustard, W.teal, '#f3efe6', '#e9a3b7'];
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
  return { b, a: { sign: [0, 1.42, 0.07] } };
}

const MAKERS = { reception, changing, kiosk, cafe, tent, barrel, pod, cabin, floating, smoke, panorama, arena, shower, plunge, jetty, icepool, bench, hammock, deck, firepit, hottub, lounge, lantern: lanternDecor, flowers, rocks, bunting, sign };

const treeGeoCache = {};
export function buildModel(type, level = 1) {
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
  const maker = MAKERS[type];
  const { b, a } = maker(level);
  const group = b.build();
  return { group, anchors: a };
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
