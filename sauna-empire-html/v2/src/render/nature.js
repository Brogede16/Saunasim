// Low-poly trees, plants and props, inspired by the clumpy, hazy forest references.
import * as THREE from 'three';
import { GB } from './builder.js';
import { RNG } from '../core/rng.js';

const TRUNK = '#6f5d4d';

export function treeGeometry(type, variant = 0, far = false) {
  const rng = new RNG(1000 + variant * 17 + type.length * 131);
  const b = new GB();
  const det = far ? 0 : 1;
  if (type === 'broad') {
    const h = 8.5;
    b.cyl(0.2, 0.34, h, 6, TRUNK);
    b.cyl(0.1, 0.14, 2.2, 5, TRUNK, { y: h - 2.4, rz: 0.6, x: 0.6 });
    b.cyl(0.1, 0.14, 2.0, 5, TRUNK, { y: h - 2.8, rz: -0.7, x: -0.6 });
    const greens = ['#4d7c45', '#5a8a4c', '#44734a', '#628f4f'];
    const n = 7 + variant;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.next();
      const r = i === 0 ? 0 : rng.range(1.2, 2.3);
      b.blob(rng.range(1.3, 2.0), greens[i % greens.length], { x: Math.cos(a) * r, z: Math.sin(a) * r, y: h + rng.range(-0.8, 1.6), sy: rng.range(0.8, 0.95), shade: false, jitter: 0.06 }, 'solid', det, 0.08, i + variant * 7);
    }
    // shelf mushrooms on the trunk
    for (let i = 0; i < 2; i++) {
      const a = rng.next() * Math.PI * 2;
      b.cyl(0.32, 0.38, 0.08, 7, '#d98c45', { x: Math.cos(a) * 0.26, z: Math.sin(a) * 0.26, y: 1.6 + i * 1.1 + rng.next(), sx: 0.8, sz: 0.8, shade: false });
    }
  } else if (type === 'pine') {
    const h = 3;
    b.cyl(0.16, 0.28, h + 4, 6, '#665446');
    const greens = ['#2f5b46', '#356349', '#3b6a4c', '#2c5443'];
    let y = h - 0.4, r = 2.3;
    for (let i = 0; i < 4; i++) {
      b.cone(r, 2.8, 7, greens[i], { y, ry: rng.next(), shade: false, jitter: 0.1 });
      y += 1.55; r *= 0.74;
    }
  } else if (type === 'birch') {
    const h = 7.2;
    b.cyl(0.13, 0.19, h, 6, '#e9e5d8');
    for (let i = 0; i < 5; i++) b.box(0.3, 0.06, 0.08, '#3d3a36', { y: 0.8 + i * 1.2 + rng.next() * 0.4, z: 0.12, ry: rng.next() * 3 });
    const greens = ['#87ad5c', '#9abd69', '#7aa253'];
    for (let i = 0; i < 5; i++) {
      const a = rng.next() * Math.PI * 2, r = rng.range(0.4, 1.2);
      b.blob(rng.range(0.95, 1.4), greens[i % 3], { x: Math.cos(a) * r, z: Math.sin(a) * r, y: h - 1.4 + rng.range(-0.8, 1.2), sy: 1.15, shade: false, jitter: 0.08 }, 'solid', det, 0.08, i);
    }
  } else if (type === 'coastpine') {
    b.cyl(0.14, 0.26, 5, 6, '#6e5a48', { rz: 0.16 });
    b.cyl(0.08, 0.12, 2, 5, '#6e5a48', { y: 4, x: 0.9, rz: 0.9 });
    const greens = ['#3d6a4b', '#46714f', '#355f47'];
    for (let i = 0; i < 5; i++) {
      const a = rng.next() * Math.PI * 2, r = rng.range(0.4, 1.6);
      b.blob(rng.range(1.1, 1.7), greens[i % 3], { x: 0.8 + Math.cos(a) * r, z: Math.sin(a) * r, y: 5 + rng.range(-0.3, 0.7), sy: 0.5, shade: false, jitter: 0.08 }, 'solid', det, 0.08, i);
    }
  } else if (type === 'linden') {
    b.cyl(0.18, 0.26, 3.6, 6, '#6b5a4c');
    const greens = ['#5f8f4d', '#6a9a55', '#557f46'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, r = i ? 1.1 : 0;
      b.blob(rng.range(1.5, 2), greens[i % 3], { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 4.8 + rng.range(-0.3, 0.8), sy: 0.92, shade: false, jitter: 0.08 }, 'solid', det, 0.08, i);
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
      b.sphere(0.7, '#4e7b45', { y: 0.45, sy: 0.75, jitter: 0.15 }, 'solid', 0);
      b.sphere(0.55, '#5b8a4c', { y: 0.4, x: 0.55, sy: 0.75, jitter: 0.15 }, 'solid', 0);
      b.sphere(0.5, '#47723f', { y: 0.35, x: -0.45, z: 0.3, sy: 0.8, jitter: 0.15 }, 'solid', 0);
      break;
    case 'rock':
      b.dodeca(0.7, '#8e958a', { y: 0.25, sy: 0.6, jitter: 0.1 });
      b.dodeca(0.35, '#7f8a7a', { y: 0.12, x: 0.65, sy: 0.6 });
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
      b.sphere(0.6, '#5d8150', { y: 0.38, sy: 0.7, jitter: 0.15 }, 'solid', 0);
      for (let i = 0; i < 6; i++) b.sphere(0.09, '#e58fa0', { y: 0.55 + rng.range(0, 0.2), x: rng.range(-0.45, 0.45), z: rng.range(-0.4, 0.4), shade: false }, 'solid', 0);
      break;
    case 'driftwood':
      b.cyl(0.13, 0.17, 2.4, 6, '#c9bca8', { rz: Math.PI / 2, ry: 0.2, y: 0.14, center: true });
      b.cyl(0.07, 0.1, 0.9, 5, '#c9bca8', { rz: 1.0, x: 0.7, y: 0.3, center: true });
      break;
    case 'shell':
      b.sphere(0.12, '#f4ece0', { y: 0.04, sy: 0.4 }, 'solid', 0);
      break;
    case 'crate':
      b.box(0.9, 0.7, 0.9, '#b48a5c');
      b.box(0.92, 0.08, 0.92, '#8e6a44', { y: 0.35 });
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
  const geo = new THREE.BufferGeometry();
  const pos = [], col = [];
  const blades = 4;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + 0.3;
    const h = 0.32 + (i % 2) * 0.12, w = 0.07;
    const lean = 0.12;
    const cx = Math.cos(a), cz = Math.sin(a);
    const px = -cz * w, pz = cx * w;
    pos.push(px, 0, pz, -px, 0, -pz, cx * lean, h, cz * lean);
    col.push(0.62, 0.62, 0.62, 0.62, 0.62, 0.62, 1.15, 1.15, 1.15);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

export function flowerGeometry() {
  const b = new GB();
  b.box(0.02, 0.22, 0.02, '#4f7d43', { shade: false });
  b.sphere(0.075, '#ffffff', { y: 0.24, sy: 0.6, shade: false }, 'solid', 0);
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
