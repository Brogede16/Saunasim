// Low-poly trees, plants and props, inspired by the clumpy, hazy forest references.
import * as THREE from 'three';
import { GB } from './builder.js';
import { RNG } from '../core/rng.js';

const TRUNK = '#685a49';
const LEAF = { deep: '#405e4b', mid: '#58745a', light: '#70856a' };

// Timber is authored as long members; foliage retains the shared 12.5 cm detail.
function branch(b, from, to, width, color = TRUNK) {
  const delta = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), delta.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  b.box(width, delta.length(), width, color, { x:(from[0]+to[0])/2, y:(from[1]+to[1])/2, z:(from[2]+to[2])/2, center:true, rx:e.x, ry:e.y, rz:e.z });
}

function foliage(b, rng, centre, radius, colors, far = false, flat = 0.78) {
  if (far) {
    // Distant crowns are a handful of overlapping silhouettes, not full-detail voxels.
    for (let i=0;i<3;i++) b.box(radius*(1.45-i*.18), radius*(.54+i*.1), radius*(1.35-i*.13), colors[i%colors.length],
      {x:centre[0]+(i-1)*radius*.22,y:centre[1]+i*.22,z:centre[2]+(i%2)*radius*.2,ry:i*.38,shade:true});
    return;
  }
  b.blob(radius, colors[0], {x:centre[0],y:centre[1],z:centre[2],sy:flat,shade:true}, 'solid', 1);
  // Offset lobes catch the light without the repeated concentric lollipop outline.
  for (let i=0;i<(flat<.55?0:2);i++) {
    const angle=i*2.399+rng.range(-.25,.25),r=radius*.55;
    b.blob(radius*rng.range(.42,.58), colors[(i+1)%colors.length], {
      x:centre[0]+Math.cos(angle)*r,y:centre[1]+rng.range(-.2,.35)*radius,z:centre[2]+Math.sin(angle)*r,
      sy:flat*rng.range(.8,1),shade:true
    },'solid',1);
  }
}

export function treeGeometry(type, variant = 0, far = false) {
  const rng = new RNG(1000 + variant * 17 + type.length * 131);
  const b = new GB();
  if (type === 'pine') {
    // Open conifer whorls: a visible trunk, radial boughs and small needle masses.
    b.cyl(.13,.25,7.8,6,TRUNK);
    const greens=['#365744','#45664b','#567557'];
    for(let tier=0;tier<5;tier++){
      const y=3.0+tier*.9,r=2.05-tier*.32;
      const count=3;
      for(let i=0;i<count;i++){
        const angle=i/count*Math.PI*2+tier*.87+variant*.3;
        const end=[Math.cos(angle)*r,y+.15,Math.sin(angle)*r];
        if(!far) branch(b,[0,y+.32,0],end,.07);
        foliage(b,rng,[end[0]*.75,y+.35,end[2]*.75],r*.58,greens,far,.38);
      }
    }
    foliage(b,rng,[0,7.9,0],.43,greens,far,1.15);
  } else if (type === 'birch') {
    const h=7.0;
    branch(b,[0,0,0],[.16,h,0],.22,'#d8d5c8');
    branch(b,[.08,2.8,0],[-.42,6.5,.22],.13,'#d8d5c8');
    // Short broken bark marks rather than large dark rings.
    for(let i=0;i<15;i++){
      const y=.5+i*.4+ rng.range(-.08,.08);
      b.box(rng.range(.07,.16),.035,.025,'#68675d',{x:.04+(i%2?-.075:.075),y,z:.12});
    }
    const greens=['#708365','#809272','#62795d'];
    for(let i=0;i<(far?3:6);i++){
      const angle=i*2.399, spread=i<2?.8:1.45;
      const c=[Math.cos(angle)*spread,4.8+(i%3)*.82,Math.sin(angle)*spread];
      if(!far) branch(b,[.1,3.6+i*.22,0],c,.06,'#817b68');
      foliage(b,rng,c,rng.range(.72,.94),greens,far,1.02);
    }
  } else if (type === 'coastpine') {
    branch(b,[0,0,0],[.65,5,0],.24);
    const greens=['#496b55','#5c7c60','#3e5e4c'];
    for(let i=0;i<(far?3:5);i++){
      const angle=i*2.399,r=i?.95:0;
      const c=[.6+Math.cos(angle)*r,4.7+(i%2)*.6,Math.sin(angle)*r];
      if(!far) branch(b,[.45,3.9,0],c,.1);
      foliage(b,rng,c,rng.range(1,1.45),greens,far,.45);
    }
  } else {
    const broad=type==='broad',h=broad?6.8:4.6;
    branch(b,[0,0,0],[.14,h+.6,0],broad?.3:.25);
    const greens=broad?['#506e52','#658065','#425e49']:['#627e5b','#748c68','#536f50'];
    for(let i=0;i<(far?3:5);i++){
      const angle=i*2.399,spread=broad?1.5:1.05;
      const c=[Math.cos(angle)*spread,h+(i%3-1)*.7,Math.sin(angle)*spread];
      if(!far) branch(b,[.05,h-2+i*.22,0],c,broad?.1:.08);
      foliage(b,rng,c,broad?rng.range(1.02,1.28):rng.range(.85,1.1),greens,far,.85);
    }
    if(broad&&!far){
      // Root flare and a little bracket fungus give a sense of age.
      for(let i=0;i<4;i++){const a=i*Math.PI/2;branch(b,[0,.38,0],[Math.cos(a)*.5,.02,Math.sin(a)*.5],.11);}
      b.box(.24,.07,.22,'#a67c50',{x:.19,y:1.12,z:.08});
    }
  }
  return b.geometry();
}

export function propGeometry(type) {
  const b = new GB();
  const rng = new RNG(type.length * 977);
  switch (type) {
    case 'fern':
      for (let i = 0; i < 6; i++) b.cone(0.16, 0.9, 4, i % 2 ? '#4f8448' : '#5c9150', { ry: (i / 6) * Math.PI * 2, rx: 1.0, y: 0.05, sz: 0.3, shade: false });
      break;
    case 'bush':
      b.sphere(0.7, '#597454', { y: 0.45, sy: 0.75, jitter: 0.15 }, 'solid', 0);
      b.sphere(0.55, '#6a8060', { y: 0.4, x: 0.55, sy: 0.75, jitter: 0.15 }, 'solid', 0);
      b.sphere(0.5, '#49664c', { y: 0.35, x: -0.45, z: 0.3, sy: 0.8, jitter: 0.15 }, 'solid', 0);
      break;
    case 'rock':
      b.dodeca(0.7, '#8a8f81', { y: 0.25, sy: 0.6, jitter: 0.1 });
      b.dodeca(0.35, '#737d70', { y: 0.12, x: 0.65, sy: 0.6 });
      break;
    case 'log':
      b.cyl(0.26, 0.26, 3, 7, '#6f5a47', { rz: Math.PI / 2, y: 0.26, center: true });
      b.disc(0.24, 7, '#c9a77b', { rz: Math.PI / 2, x: 1.51, y: 0.26 });
      break;
    case 'stump':
      b.cyl(0.36, 0.44, 0.5, 7, '#6f5a47');
      b.disc(0.35, 7, '#cfae80', { y: 0.51 });
      break;
    case 'shroom':
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.18, s = 1 - i * 0.2;
        b.cyl(0.03, 0.04, 0.16 * s, 5, '#efe6d2', { x });
        b.cone(0.11 * s, 0.09 * s, 7, i === 1 ? '#c8553f' : '#d9893f', { x, y: 0.15 * s, shade: false });
      }
      break;
    case 'rosebush':
      b.sphere(0.6, '#657b58', { y: 0.38, sy: 0.7, jitter: 0.15 }, 'solid', 0);
      for (let i = 0; i < 6; i++) b.sphere(0.09, '#c99c9b', { y: 0.55 + rng.range(0, 0.2), x: rng.range(-0.45, 0.45), z: rng.range(-0.4, 0.4), shade: false }, 'solid', 0);
      break;
    case 'driftwood':
      b.cyl(0.13, 0.17, 2.4, 6, '#c9bca8', { rz: Math.PI / 2, ry: 0.2, y: 0.14, center: true });
      b.cyl(0.07, 0.1, 0.9, 5, '#c9bca8', { rz: 1.0, x: 0.7, y: 0.3, center: true });
      break;
    case 'shell':
      b.sphere(0.12, '#f4ece0', { y: 0.04, sy: 0.4 }, 'solid', 0);
      break;
    case 'crate':
      for(let i=0;i<5;i++) {
        b.box(.16,.7,.88,i%2?'#ac8b62':'#b69870',{x:-.36+i*.18});
        b.box(.88,.7,.16,i%2?'#ac8b62':'#b69870',{z:-.36+i*.18});
      }
      for(const y of [.12,.5]) b.box(.92,.07,.92,'#736451',{y});
      for(const x of [-.38,.38]) b.box(.07,.68,.94,'#8b7254',{x,y:.01});
      break;
    case 'bollard':
      b.cyl(0.2, 0.24, 0.6, 7, '#3c3f40');
      b.cyl(0.26, 0.26, 0.1, 7, '#3c3f40', { y: 0.55 });
      break;
    default:
      b.box(0.5, 0.5, 0.5, '#888');
  }
  return b.geometry();
}

export function tuftGeometry() {
  const b=new GB();
  // Fine square-section blades. Instance colours select each biome's grasses.
  for(let i=0;i<3;i++){
    const angle=i*2.399, height=.19+i*.065;
    b.box(.028,height,.028,i===1?'#d2d6c8':'#b7c3a5',{
      x:Math.cos(angle)*.08,y:0,z:Math.sin(angle)*.08,rx:Math.sin(angle)*.12,rz:Math.cos(angle)*.15,shade:false
    });
    if(i===2) b.box(.045,.035,.045,'#d4c9a3',{x:Math.cos(angle)*.08,y:height-.025,z:Math.sin(angle)*.08,shade:false});
  }
  return b.geometry();
}

export function flowerGeometry() {
  const b = new GB();
  b.box(.025,.19,.025,'#63765a',{shade:false});
  b.box(.08,.025,.045,'#728567',{x:.035,y:.09,rz:.2,shade:false});
  for(const [x,z] of [[-.042,0],[.042,0],[0,-.042],[0,.042]])
    b.box(.055,.035,.055,'#f0eee4',{x,y:.19,z,shade:false});
  b.box(.035,.04,.035,'#c0a36a',{y:.205,shade:false});
  return b.geometry();
}

// Background architecture
export function beachHut(color) {
  const b = new GB();
  b.box(2.6, 2.3, 2.4, color);
  b.box(2.75, 0.12, 2.55, '#f4efe4', { y: 2.3 });
  b.gable(2.9, 1.1, 2.6, '#f4efe4', { y: 2.35 });
  b.box(0.9, 1.6, 0.06, '#f6f1e6', { z: 1.22 });
  b.box(2.9, 0.2, 0.8, '#b98d62', { z: 1.6, y: 0 });
  return b.build();
}

export function warehouse(w) {
  const b = new GB();
  b.box(w.w, w.h, w.d, w.color);
  if (w.roof === 'gable') b.gable(w.w + 0.3, w.h * 0.35, w.d + 0.3, '#5b4a40', { y: w.h });
  else b.box(w.w + 0.2, 0.3, w.d + 0.2, '#6a6058', { y: w.h });
  const rows = Math.floor(w.h / 2.6);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 3; c++) {
      b.box(0.9, 1.3, 0.08, '#2f3a40', { x: (c - 1) * (w.w / 3.4), y: 1.6 + r * 2.6, z: w.d / 2 + 0.02 }, 'glow');
    }
  }
  b.box(2.2, 2.8, 0.1, '#5a4636', { z: w.d / 2 + 0.03 });
  return b.build();
}

export function crane() {
  const b = new GB();
  const c = '#c9773f';
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.box(0.4, 14, 0.4, c, { x, z });
  b.box(4.6, 1, 4.6, c, { y: 14 });
  b.box(2.4, 2.4, 3, '#e8e2d4', { y: 15, x: 0.5 });
  b.box(1, 1, 22, c, { y: 16.2, z: -7 });
  b.box(0.8, 0.8, 6, c, { y: 16.2, z: 6 });
  b.box(1.8, 1.8, 1.8, '#4a4a48', { y: 15.6, z: 8 });
  b.box(0.06, 9, 0.06, '#333', { y: 7, z: -15 });
  return b.build();
}

export function boat(color, len) {
  const b = new GB();
  b.box(len * 0.34, 0.9, len, color, { y: -0.3 });
  b.box(len * 0.3, 0.2, len * 0.94, '#f2ede1', { y: 0.6 });
  b.box(len * 0.24, 1.2, len * 0.3, '#f2ede1', { y: 0.7, z: -len * 0.1 });
  b.box(len * 0.25, 0.4, len * 0.12, '#2f3a40', { y: 1.3, z: -len * 0.05 }, 'glow');
  b.cyl(0.06, 0.06, 3.5, 4, '#e8e2d4', { y: 1.2, z: len * 0.2 });
  return b.build();
}

export function lampPost() {
  const b = new GB();
  b.cyl(0.07, 0.1, 3.6, 6, '#2f3533');
  b.box(0.36, 0.36, 0.36, '#ffd9a0', { y: 3.6 }, 'glow');
  b.cone(0.32, 0.25, 6, '#2f3533', { y: 3.95 });
  return b.build();
}

export function cityBlock(rng) {
  const b = new GB();
  let x = -130;
  const colors = ['#c9b9a4', '#b9a58e', '#a7b2b8', '#d4c7b0', '#9fa9a0'];
  while (x < 130) {
    const w = rng.range(6, 12), h = rng.range(8, 22);
    b.box(w, h, 8, rng.pick(colors), { x: x + w / 2, shade: false });
    x += w + rng.range(0, 1.5);
  }
  return b.build({ shadows: false });
}
