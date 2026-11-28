// Low-poly geometry builder: add simple primitives with a colour and a transform,
// then merge them into one mesh per material layer (few draw calls, flat shading).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { modelVoxels } from './voxel.js';

export const MAT = {
  solid: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }),
  glow: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, emissive: 0xffb469, emissiveIntensity: 0 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xcddbd3, transparent: true, opacity: 0.16, roughness: 0.12, metalness: 0, flatShading: true, depthWrite: false }),
  water: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.88 }),
  fire: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  neon: new THREE.MeshBasicMaterial({ vertexColors: true }),
  ghostOk: new THREE.MeshStandardMaterial({ color: 0x9fe0b0, emissive: 0x2f8f50, emissiveIntensity: 0.35, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false }),
  ghostBad: new THREE.MeshStandardMaterial({ color: 0xf0a090, emissive: 0xa03020, emissiveIntensity: 0.4, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false }),
};
MAT.glow.userData.night = true;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

const cache = new Map();
function base(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}

export class GB {
  constructor() { this.layers = {}; this.lights=[]; }

  add(geo, color, o = {}, layer = 'solid') {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(o.x || 0, o.y || 0, o.z || 0);
    _s.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    if(layer==='glow'||layer==='neon'){
      g.computeBoundingBox();const p=g.boundingBox.getCenter(new THREE.Vector3());
      // Group nearby strips/bulbs into one light source before runtime pooling.
      const near=this.lights.find(q=>q.p.distanceTo(p)<.7);
      if(!near)this.lights.push({p,color:color,fire:false});
    }
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    _c.set(color);
    const pos = g.attributes.position.array;
    const shade = o.shade ?? true; // fake ambient occlusion near the ground
    const jitter = o.jitter || 0;
    const ao = g.getAttribute('voxelAO');
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (shade) {
        const y = pos[i * 3 + 1];
        k = 0.8 + 0.2 * Math.min(1, Math.max(0, y / 1.6));
      }
      if (ao && layer !== 'fire' && layer !== 'neon') k *= ao.getX(i);
      if (jitter) k *= 1 + (((i / 3) | 0) * 9301 % 233 / 233 - 0.5) * jitter;
      cols[i * 3] = _c.r * k; cols[i * 3 + 1] = _c.g * k; cols[i * 3 + 2] = _c.b * k;
    }
    g.deleteAttribute('voxelAO');
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    (this.layers[layer] ||= []).push(g);
    return this;
  }

  box(w, h, d, color, o = {}, layer) {
    const g = base('box', () => new THREE.BoxGeometry(1, 1, 1));
    return this.add(g, color, { ...o, sx: w * (o.sx || 1), sy: h * (o.sy || 1), sz: d * (o.sz || 1), y: (o.y || 0) + (o.center ? 0 : h / 2) }, layer);
  }
  cyl(rt, rb, h, seg, color, o = {}, layer) {
    return this.add(modelVoxels('cylinder', 2 * Math.max(rt, rb) * Math.abs(o.sx || 1), h, 2 * Math.max(rt, rb) * Math.abs(o.sz || 1)), color, { ...o, sx: Math.max(rt, rb) * (o.sx || 1), sy: h / 2, sz: Math.max(rt, rb) * (o.sz || 1), y: (o.y || 0) + (o.center ? 0 : h / 2) }, layer);
  }
  cone(r, h, seg, color, o = {}, layer) {
    return this.add(modelVoxels('cone', 2 * r * Math.abs(o.sx || 1), h, 2 * r * Math.abs(o.sz || 1)), color, { ...o, sx: r * (o.sx || 1), sz: r * (o.sz || 1), sy: h / 2, y: (o.y || 0) + h / 2 }, layer);
  }
  sphere(r, color, o = {}, layer, detail = 1) {
    const g = modelVoxels('sphere', 2 * r * Math.abs(o.sx || 1), 2 * r * Math.abs(o.sy || 1), 2 * r * Math.abs(o.sz || 1));
    return this.add(g, color, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }, layer);
  }
  // Fine stepped foliage, baked corner AO, and a shared physical detail scale.
  blob(r, color, o = {}, layer, detail = 1, amount = 0.22, seed = 0) {
    return this.add(modelVoxels('sphere', 2 * r * Math.abs(o.sx || 1), 2 * r * Math.abs(o.sy || 1), 2 * r * Math.abs(o.sz || 1)), color,
      { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }, layer);
  }
  dodeca(r, color, o = {}, layer) {
    const g = modelVoxels('sphere', 2 * r * Math.abs(o.sx || 1), 2 * r * Math.abs(o.sy || 1), 2 * r * Math.abs(o.sz || 1));
    return this.add(g, color, { ...o, sx: r * (o.sx || 1), sy: r * (o.sy || 1), sz: r * (o.sz || 1) }, layer);
  }
  // A gable roof prism: width along x, depth along z, ridge along z.
  gable(w, h, d, color, o = {}, layer) {
    return this.add(modelVoxels('gable', w, h, d), color, { ...o, sx: w / 2, sy: h, sz: d / 2 }, layer);
  }
  // Half cylinder (barrel), axis along z.
  barrel(r, len, seg, color, o = {}, layer) {
    return this.add(modelVoxels('cylinder', 2 * r, len, 2 * r), color,
      { ...o, rx: (o.rx || 0) + Math.PI / 2, sx: r, sy: len / 2, sz: r }, layer);
  }
  torus(r, tube, color, o = {}, layer, seg = 10) {
    const outer = r + tube;
    const g = modelVoxels('torus@' + (tube / outer).toFixed(5), outer * 2, outer * 2, tube * 2);
    return this.add(g, color, { ...o, sx: outer, sy: outer, sz: tube }, layer);
  }
  plane(w, d, color, o = {}, layer) {
    const g = base('plane', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    return this.add(g, color, { ...o, sx: w, sz: d, shade: false }, layer);
  }
  disc(r, seg, color, o = {}, layer) {
    const g = base(`disc${seg}`, () => new THREE.CircleGeometry(1, seg).rotateX(-Math.PI / 2));
    return this.add(g, color, { ...o, sx: r, sz: r, shade: false }, layer);
  }

  geometry(layer = 'solid') {
    const list = this.layers[layer];
    if (!list?.length) return null;
    const g = mergeGeometries(list, false);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }

  build({ shadows = true, receive = true } = {}) {
    const group = new THREE.Group();
    group.userData.lightSources=this.lights.map(q=>({position:q.p.toArray(),color:q.color}));
    for (const layer of Object.keys(this.layers)) {
      const g = this.geometry(layer);
      if (!g) continue;
      const mesh = new THREE.Mesh(g, MAT[layer]);
      mesh.castShadow = shadows && layer !== 'glass' && layer !== 'fire' && layer !== 'neon';
      mesh.receiveShadow = receive && layer !== 'fire' && layer !== 'neon';
      mesh.userData.layer = layer;
      group.add(mesh);
    }
    return group;
  }
}

// Colour helpers
export function shadeHex(hex, k) {
  _c.set(hex);
  return '#' + _c.multiplyScalar(k).getHexString();
}
export function mixHex(a, b, t) {
  const c1 = new THREE.Color(a), c2 = new THREE.Color(b);
  return '#' + c1.lerp(c2, t).getHexString();
}
