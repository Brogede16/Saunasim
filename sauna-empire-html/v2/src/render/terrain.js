// Ground, water, plot outline, paths and all the scattered nature for one site.
import * as THREE from 'three';
import { MAT, GB } from './builder.js';
import { biome } from './palette.js';
import { treeGeometry, propGeometry, tuftGeometry, flowerGeometry, beachHut, warehouse, crane, boat, lampPost, cityBlock } from './nature.js';
import { WORLD_HALF } from '../world/site.js';
import { RNG } from '../core/rng.js';
import { BUILDINGS,occupiedFootprint } from '../data/buildings.js';
import { corners, pointInOBB } from '../world/placement.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();
const _tmpA = new THREE.Color();
const _tmpB = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const GROUND_SEGMENTS = 120;
const GROUND_STEP = WORLD_HALF * 2 / GROUND_SEGMENTS;
const GROUND_RISE = 0.125;

// Render-only contact height. The simulation keeps its continuous physical surface.
export function terrainHeight(site, x, z) {
  const cx = -WORLD_HALF + (Math.floor((x + WORLD_HALF) / GROUND_STEP) + 0.5) * GROUND_STEP;
  const cz = -WORLD_HALF + (Math.floor((z + WORLD_HALF) / GROUND_STEP) + 0.5) * GROUND_STEP;
  return Math.round(site.height(cx, cz) / GROUND_RISE) * GROUND_RISE;
}
const pathEdgeMat = new THREE.MeshStandardMaterial({ color: '#8d917e', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

const pathMat = new THREE.MeshStandardMaterial({ color: 0xd9d5c9, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
const arrivalMat = new THREE.MeshStandardMaterial({ color: 0xb9a68a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const edgeMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e8, transparent: true, opacity: 0.48, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
const tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
const windUniform = { value: 0 };
tuftMat.onBeforeCompile = shader => {
  shader.uniforms.uWind = windUniform;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uWind;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float ph = ip.x * 0.31 + ip.z * 0.23;
      transformed.x += sin(uWind * 1.7 + ph) * position.y * 0.22;
      transformed.z += cos(uWind * 1.3 + ph) * position.y * 0.12;
      #endif`);
};
export { windUniform };

// Adds a triangle wound counter-clockwise when seen from above, so it faces up.
function pushTri(pos, [a, b, c], yFn) {
  const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const list = cross < 0 ? [a, b, c] : [a, c, b];
  for (const q of list) pos.push(q[0], yFn(q[0], q[1]), q[1]);
}

export function ribbon(points, width, yFn, { closed = false, caps = false } = {}) {
  const pos = [];
  const n = points.length;
  if (n < 2) return null;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const nx = -dz * width / 2, nz = dx * width / 2;
    const p = points[i];
    left.push([p[0] + nx, p[1] + nz]);
    right.push([p[0] - nx, p[1] - nz]);
  }
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n;
    const l0 = left[i], r0 = right[i], l1 = left[j], r1 = right[j];
    for (const tri of [[l0, r0, l1], [r0, r1, l1]]) pushTri(pos, tri, yFn);
  }
  if (caps) {
    for (const p of [points[0], points[n - 1]]) {
      const seg = 10, r = width / 2;
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
        pushTri(pos, [[p[0], p[1]], [p[0] + Math.cos(a1) * r, p[1] + Math.sin(a1) * r], [p[0] + Math.cos(a0) * r, p[1] + Math.sin(a0) * r]], yFn);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

export class Terrain {
  constructor(site) {
    this.site = site;
    this.pal = biome(site.kind);
    this.group = new THREE.Group();
    this.time = 0;
    this.buildGround();
    this.buildWater();
    this.buildOutline();
    this.buildArrival();
    this.buildNature();
    this.buildBackground();
    this.pathMesh = null;
    this.bridgeMesh = null;
    pathMat.color.set(this.pal.ground.path);
    arrivalMat.color.set(this.pal.ground.arrival);
    edgeMat.color.set(this.pal.ground.edge);
    pathEdgeMat.color.set(this.pal.ground.path).lerp(new THREE.Color(this.pal.ground.dark), 0.35);
  }

  dispose() {
    this.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    this.group.removeFromParent();
  }

  groundColor(x, z, h, density) {
    const site = this.site, g = this.pal.ground, wl = site.waterLevel;
    const n = site.noise.noise(x / 26, z / 26) * 0.5 + 0.5;
    const n2 = site.noise2.noise(x / 11, z / 11) * 0.5 + 0.5;
    const jit = 1 + (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453 % 1) * 0.035;
    if (h < wl - 0.05) {
      const depth = Math.min(1, (wl - h) / 2.4);
      return _c.set(g.wet).lerp(new THREE.Color(g.bed), depth);
    }
    if (site.kind === 'beach') {
      const wd = site.waterDist(x, z);
      const sandEdge = 13 + n * 6;
      if (wd < 1.2) return _c.set(g.wet).multiplyScalar(jit);
      const sand = new THREE.Color(g.sand[0]).lerp(_tmpA.set(g.sand[2]), n2).lerp(_tmpB.set(g.sand[3]), Math.max(0, n - 0.6));
      if (wd < sandEdge) return _c.copy(sand).multiplyScalar(jit);
      const grass = new THREE.Color(g.grass[0]).lerp(_tmpA.set(g.grass[3]), n2);
      const t = Math.min(1, (wd - sandEdge) / 10);
      _c.copy(sand).lerp(grass, t * (0.5 + 0.4 * n));
      return _c.multiplyScalar(jit);
    }
    if (h < wl + 0.22 && site.kind !== 'harbour') return _c.set(g.shore).lerp(new THREE.Color(g.wet), 0.3 * (1 - n2));
    if (site.kind === 'harbour') {
      const inside = site.inPlot(x, z) || site.plotEdgeDist(x, z) < 1.5;
      if (!inside && (Math.abs(x) > 34 || site.waterDist(x, z) < 8 || site.nearArrival(x, z, 3.2))) {
        return _c.set(g.cobble[0]).lerp(_tmpA.set(g.cobble[3]), n2).multiplyScalar(jit * (1 + ((Math.floor(x * 1.3) + Math.floor(z * 1.3)) % 2) * 0.03));
      }
    }
    // smooth, large colour fields instead of per-triangle confetti
    _c.set(g.grass[0]).lerp(_tmpA.set(g.grass[1]), n).lerp(_tmpB.set(g.grass[3]), Math.max(0, n2 - 0.55) * 1.2);
    _c.lerp(_tmpA.set(g.grass[2]), Math.max(0, 0.45 - n2) * 0.9);
    if (density > 0) _c.lerp(_tmpA.set(g.dark), Math.min(0.55, density * 0.3));
    _c.multiplyScalar(jit);
    return _c;
  }

  buildGround() {
    const site = this.site;
    const size = WORLD_HALF * 2, seg = GROUND_SEGMENTS, step = size / seg, heightStep = GROUND_RISE;
    // tree density grid for darker ground under the canopy
    const D = 64, cell = size / D;
    const dens = new Float32Array(D * D);
    for (const t of [...site.trees, ...site.plotTrees]) {
      const ci = Math.floor((t.x + WORLD_HALF) / cell), cj = Math.floor((t.z + WORLD_HALF) / cell);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj;
        if (i >= 0 && j >= 0 && i < D && j < D) dens[j * D + i] += di || dj ? 0.35 : 1;
      }
    }
    const heights = new Float32Array(seg * seg);
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const x = -WORLD_HALF + (i + 0.5) * step, z = -WORLD_HALF + (j + 0.5) * step;
      heights[j * seg + i] = Math.round(site.height(x, z) / heightStep) * heightStep;
    }
    const positions = [], colors = [];
    const quad = (corners, col) => {
      for (const k of [0, 1, 2, 0, 2, 3]) {
        positions.push(...corners[k]);
        colors.push(col.r, col.g, col.b);
      }
    };
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const x = -WORLD_HALF + i * step, z = -WORLD_HALF + j * step;
      const cx = x + step / 2, cz = z + step / 2, ch = heights[j * seg + i];
      const ci = Math.floor((cx + WORLD_HALF) / cell), cj = Math.floor((cz + WORLD_HALF) / cell);
      const d = ci >= 0 && cj >= 0 && ci < D && cj < D ? dens[cj * D + ci] : 0;
      const col = this.groundColor(cx, cz, ch, d).clone();
      quad([[x,ch,z+step],[x+step,ch,z+step],[x+step,ch,z],[x,ch,z]], col);
      for (const [di,dj,side] of [[1,0,0],[-1,0,1],[0,1,2],[0,-1,3]]) {
        const ni = i + di, nj = j + dj;
        const neighbour = ni < 0 || nj < 0 || ni >= seg || nj >= seg ? ch - heightStep : heights[nj * seg + ni];
        if (ch <= neighbour) continue;
        const dark = col.clone().multiplyScalar(0.84);
        const wall = side === 0 ? [[x+step,neighbour,z],[x+step,ch,z],[x+step,ch,z+step],[x+step,neighbour,z+step]]
          : side === 1 ? [[x,neighbour,z+step],[x,ch,z+step],[x,ch,z],[x,neighbour,z]]
          : side === 2 ? [[x+step,neighbour,z+step],[x+step,ch,z+step],[x,ch,z+step],[x,neighbour,z+step]]
          : [[x,neighbour,z],[x,ch,z],[x+step,ch,z],[x+step,neighbour,z]];
        quad(wall, dark);
      }
    }
    const flat = new THREE.BufferGeometry();
    flat.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    flat.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    flat.computeVertexNormals();
    const mesh = new THREE.Mesh(flat, MAT.solid);
    mesh.receiveShadow = true;
    mesh.name = 'ground';
    this.ground = mesh;
    this.group.add(mesh);

    if (site.kind === 'harbour') {
      // quay wall along the water edge
      const b = new GB();
      for (let x = -WORLD_HALF; x < WORLD_HALF; x += 4) {
        const z = site.quayZ + site.quayTilt * (x + 2);
        b.box(4.02, 3.4, 0.9, '#b8b2a6', { x: x + 2, y: -3.3, z: z + 0.3, ry: -Math.atan(site.quayTilt) });
        b.box(4.02, 0.12, 1.2, '#cfc9bc', { x: x + 2, y: 0.02, z: z + 0.4, ry: -Math.atan(site.quayTilt) });
        for(let row=0;row<3;row++) {
          const shift=row%2?0.5:0;
          for(let k=0;k<4;k++) b.box(.018,.3,.018,'#8f9287',{x:x+.5+k+shift,z:z+.77,y:-.4-row*.9,ry:-Math.atan(site.quayTilt)});
        }
        if (Math.abs(x + 2) > site.plotRadius + 3 && (x / 4) % 2 === 0) b.cyl(0.2, 0.24, 0.55, 7, '#3a3d3e', { x: x + 2, z: z + 0.6, y: 0.08 });
      }
      const wall = b.build();
      this.group.add(wall);
    }
  }

  buildWater() {
    const site = this.site, wl = site.waterLevel;
    let cx = 0, cz = 0, w = 220, d = 220;
    if (site.kind === 'forest') { cx = site.lake.x; cz = site.lake.z; w = d = site.lake.r * 2 + 30; }
    if (site.kind === 'beach') { cz = -70; d = 120; }
    if (site.kind === 'harbour') { cz = -75; d = 110; }
    const seg = Math.round(w / 2.2), segd = Math.round(d / 2.2);
    const geo = new THREE.PlaneGeometry(w, d, seg, segd);
    geo.rotateX(-Math.PI / 2);
    geo.translate(cx, wl, cz);
    const flat = geo.toNonIndexed();
    geo.dispose();
    const p = flat.attributes.position.array;
    const cols = new Float32Array(p.length);
    const shallow = new THREE.Color(this.pal.water.shallow), deep = new THREE.Color(this.pal.water.deep), foam = new THREE.Color('#e9f2ec');
    this.waterBase = new Float32Array(p.length / 3);
    for (let i = 0; i < p.length; i += 3) {
      const h = site.height(p[i], p[i + 2]);
      const depth = wl - h;
      _c.copy(shallow).lerp(deep, Math.min(1, Math.max(0, depth / 2.5)));
      if (depth < 0.18 && site.kind !== 'harbour') _c.lerp(foam, 0.25);
      cols[i] = _c.r; cols[i + 1] = _c.g; cols[i + 2] = _c.b;
      this.waterBase[i / 3] = depth;
    }
    flat.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const mat = MAT.water.clone();
    mat.opacity = this.pal.water.opacity;
    const mesh = new THREE.Mesh(flat, mat);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    this.water = mesh;
    this.group.add(mesh);
  }

  buildOutline() {
    const site = this.site;
    const geo = ribbon(site.plot, 0.12, (x, z) => Math.max(site.waterLevel, terrainHeight(site, x, z)) + 0.08, { closed: true });
    if (this.outline) { this.outline.geometry.dispose(); this.outline.removeFromParent(); }
    this.outline = new THREE.Mesh(geo, edgeMat);
    this.outline.renderOrder = 3;
    this.group.add(this.outline);
  }

  buildArrival() {
    const site = this.site;
    const width = site.kind === 'harbour' ? 4.2 : site.kind === 'beach' ? 2.2 : 2.4;
    const pts = site.arrival.slice();
    const geo = ribbon(pts, width, (x, z) => terrainHeight(site, x, z) + 0.08, { caps: true });
    if (this.arrival) { this.arrival.geometry.dispose(); this.arrival.removeFromParent(); }
    this.arrival = new THREE.Mesh(geo, arrivalMat);
    this.arrival.receiveShadow = true;
    this.group.add(this.arrival);
    if (this.arrivalExtras) { this.arrivalExtras.removeFromParent(); }
    const b = new GB();
    if (site.kind === 'beach') {
      // boardwalk planks
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
        for (let s = 0; s < L; s += 0.22) {
          const t = s / L, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          b.box(width, 0.055, 0.19, (Math.floor(s * 7 + i) % 3) ? '#b39876' : '#a68b6b', { x, z, y: terrainHeight(site, x, z) + 0.1, ry: ang, shade: false });
        }
      }
    } else if (site.kind === 'harbour') {
      for (let i = 2; i < pts.length; i += 5) {
        const [x, z] = pts[i];
        if (Math.hypot(x, z) < site.plotRadius + 3) continue;
        for (const side of [-1, 1]) {
          const lp = lampPost();
          lp.position.set(x + side * 2.6, site.height(x, z), z);
          this.group.add(lp);
        }
      }
    } else {
      // stepping logs and a little trail sign
      const sign = new GB();
      const [sx, sz] = pts[Math.floor(pts.length * 0.55)];
      sign.box(0.12, 1.4, 0.12, '#6f5d4d', { x: sx + 2.2, z: sz });
      sign.box(1.1, 0.4, 0.08, '#e8dcc4', { x: sx + 2.2, z: sz, y: 1.2, ry: 0.4 });
      b.layers = sign.layers;
    }
    this.arrivalExtras = b.build();
    this.group.add(this.arrivalExtras);
  }

  buildNature() {
    const site = this.site;
    const rng = new RNG(site.seed ^ 0x1234);
    // Trees grouped by type and variant
    const groups = new Map();
    const addTree = (t, plot) => {
      const variant = Math.abs(Math.floor(t.x * 7 + t.z * 13)) % 2;
      // far trees sit in the haze: simpler shapes and no shadows
      const far = !plot && Math.hypot(t.x, t.z) > site.plotRadius + 34;
      const key = `${t.type}:${variant}:${plot ? 'p' : far ? 'f' : 'o'}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(t);
    };
    for (const t of site.trees) addTree(t, false);
    for (const t of site.plotTrees) addTree(t, true);
    this.plotTreeIndex = new Map();
    this.treeMeshes = [];
    for (const [key, list] of groups) {
      const [type, variant, plot] = key.split(':');
      const geo = treeGeometry(type, +variant, plot === 'f');
      const mesh = new THREE.InstancedMesh(geo, MAT.solid, list.length);
      mesh.castShadow = plot !== 'f';
      mesh.receiveShadow = true;
      list.forEach((t, i) => {
        _p.set(t.x, terrainHeight(site, t.x, t.z) - 0.035, t.z);
        _q.setFromAxisAngle(UP, t.rot);
        _s.setScalar(t.s);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
        const k = rng.range(0.86, 1.1);
        _c.setRGB(k * rng.range(0.96, 1.04), k, k * rng.range(0.95, 1.05));
        mesh.setColorAt(i, _c);
        if (plot === 'p') this.plotTreeIndex.set(t.id, { mesh, i, t });
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.group.add(mesh);
      this.treeMeshes.push(mesh);
    }

    // Props
    const propGroups = new Map();
    for (const pr of site.props) {
      if (!propGroups.has(pr.type)) propGroups.set(pr.type, []);
      propGroups.get(pr.type).push(pr);
    }
    for (const [type, list] of propGroups) {
      const geo = propGeometry(type);
      const mesh = new THREE.InstancedMesh(geo, MAT.solid, list.length);
      mesh.castShadow = type === 'rock' || type === 'bush' || type === 'log';
      mesh.receiveShadow = true;
      list.forEach((pr, i) => {
        _p.set(pr.x, terrainHeight(site, pr.x, pr.z), pr.z);
        _q.setFromAxisAngle(UP, pr.rot);
        _s.setScalar(pr.s);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
      });
      this.group.add(mesh);
    }

    // Grass tufts
    const tg = tuftGeometry();
    const tufts = site.tufts;
    this.tufts = new THREE.InstancedMesh(tg, tuftMat, tufts.length);
    this.tufts.receiveShadow = true;
    const tcols = this.pal.tuft.map(c => new THREE.Color(c));
    this.tuftMatrices = [];
    tufts.forEach((t, i) => {
      _p.set(t.x, terrainHeight(site, t.x, t.z), t.z);
      _q.setFromAxisAngle(UP, t.rot);
      _s.set(t.s, t.s * (site.kind === 'beach' ? 1.8 : 1), t.s);
      _m.compose(_p, _q, _s);
      this.tufts.setMatrixAt(i, _m);
      this.tuftMatrices.push(_m.clone());
      this.tufts.setColorAt(i, tcols[Math.floor(t.c * tcols.length) % tcols.length]);
    });
    this.group.add(this.tufts);

    // Flowers
    const fg = flowerGeometry();
    this.flowers = new THREE.InstancedMesh(fg, MAT.solid, site.flowers.length);
    const fcols = this.pal.flowers.map(c => new THREE.Color(c));
    this.flowerMatrices = [];
    site.flowers.forEach((f, i) => {
      _p.set(f.x, terrainHeight(site, f.x, f.z), f.z);
      _q.identity();
      _s.setScalar(f.s);
      _m.compose(_p, _q, _s);
      this.flowers.setMatrixAt(i, _m);
      this.flowerMatrices.push(_m.clone());
      this.flowers.setColorAt(i, fcols[f.c % fcols.length]);
    });
    this.group.add(this.flowers);
  }

  buildBackground() {
    const site = this.site;
    this.boats = [];
    if (site.kind === 'beach' && site.huts) {
      for (const h of site.huts) {
        const hut = beachHut(h.color);
        hut.position.set(h.x, terrainHeight(site, h.x, h.z), h.z);
        hut.rotation.y = h.rot;
        this.group.add(hut);
      }
      // a lifeguard tower and some parasols further along
      const b = new GB();
      const tx = -23.5 - 28, tz = site.coastZ + site.coastTilt * tx + 7;
      for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) b.box(0.15, 2.6, 0.15, '#f2ede1', { x: tx + x, z: tz + z });
      b.box(2.2, 1.3, 2.2, '#d9694f', { x: tx, z: tz, y: 2.6 });
      b.cone(1.7, 0.8, 4, '#f2ede1', { x: tx, z: tz, y: 3.9, ry: Math.PI / 4 });
      for (let i = 0; i < 4; i++) {
        const px = tx - 6 - i * 5, pz = tz + 1 + (i % 2) * 2;
        b.cyl(0.04, 0.04, 2.1, 4, '#e8e2d4', { x: px, z: pz, y: site.height(px, pz) });
        b.cone(1.2, 0.5, 8, i % 2 ? '#e8b84a' : '#5b8fb5', { x: px, z: pz, y: site.height(px, pz) + 1.9 });
      }
      this.group.add(b.build());
    }
    if (site.kind === 'harbour') {
      for (const w of site.warehouses) {
        const m = warehouse(w);
        m.position.set(w.x, 0, w.z);
        m.rotation.y = w.rot;
        this.group.add(m);
      }
      const cr = crane();
      cr.position.set(site.crane.x, 0, site.crane.z);
      cr.rotation.y = 0.35;
      this.group.add(cr);
      for (const bt of site.boats) {
        const m = boat(bt.color, bt.len);
        m.position.set(bt.x, site.waterLevel, bt.z);
        m.rotation.y = Math.PI / 2 + bt.rot;
        m.userData.base = { ...bt };
        this.group.add(m);
        this.boats.push(m);
      }
      const city = cityBlock(new RNG(site.seed));
      city.position.set(0, 0, -128);
      this.group.add(city);
    }
  }

  // Hide grass and flowers where paths or buildings now are.
  refreshGround(nav, buildings) {
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    const site = this.site;
    const foot = buildings.map(b => {
      const def=BUILDINGS[b.type];
      return corners({...def,fp:occupiedFootprint(def,b.level)},b.x,b.z,b.rot,.2);
    });
    const test = (x, z) => {
      if (nav.isPath(x, z)) return true;
      for (const c of foot) if (pointInOBB(x, z, c)) return true;
      return false;
    };
    site.tufts.forEach((t, i) => this.tufts.setMatrixAt(i, test(t.x, t.z) ? hidden : this.tuftMatrices[i]));
    this.tufts.instanceMatrix.needsUpdate = true;
    site.flowers.forEach((f, i) => this.flowers.setMatrixAt(i, test(f.x, f.z) ? hidden : this.flowerMatrices[i]));
    this.flowers.instanceMatrix.needsUpdate = true;
  }

  setPaths(branches) {
    const site = this.site;
    if (this.pathMesh) { this.pathMesh.traverse(o=>o.geometry?.dispose()); this.pathMesh.removeFromParent(); this.pathMesh = null; }
    if (this.bridgeMesh) { this.bridgeMesh.removeFromParent(); this.bridgeMesh = null; }
    const geos = [], edges = [];
    const bridge = new GB();
    for (const br of branches) {
      if (br.bridge) {
        const [[ax, az], [bx, bz]] = br.pts;
        const L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
        for (let s = 0; s <= L; s += 0.22) {
          const t = s / L;
          bridge.box(1.3, 0.07, 0.19, s % 1 < 0.5 ? '#a98460' : '#9c7955', { x: ax + (bx - ax) * t, z: az + (bz - az) * t, y: site.waterLevel + 0.35, ry: ang, shade: false });
        }
        for (let s = 0; s <= L; s += 2) {
          const t = s / L;
          for (const side of [-0.7, 0.7]) bridge.cyl(0.07, 0.07, 1.6, 5, '#6b5440', { x: ax + (bx - ax) * t + Math.cos(ang) * side, z: az + (bz - az) * t - Math.sin(ang) * side, y: site.waterLevel - 0.8 });
        }
        continue;
      }
      const g = ribbon(br.pts, 1.45, (x, z) => terrainHeight(site, x, z) + 0.08, { caps: true });
      const edge = ribbon(br.pts, 1.62, (x, z) => terrainHeight(site, x, z) + 0.065, { caps: true });
      if (g) geos.push(g);
      if (edge) edges.push(edge);
    }
    if (geos.length) {
      const merged = mergeAll(geos);
      this.pathMesh = new THREE.Mesh(merged, pathMat);
      this.pathMesh.receiveShadow = true;
      this.pathMesh.renderOrder = 1;
      if(edges.length) {
        const border=new THREE.Mesh(mergeAll(edges),pathEdgeMat);
        border.receiveShadow=true;
        this.pathMesh.add(border);
      }
      this.group.add(this.pathMesh);
    }
    if (bridge.layers.solid) {
      this.bridgeMesh = bridge.build();
      this.group.add(this.bridgeMesh);
    }
  }

  setPlotTreeVisible(id, visible) {
    const e = this.plotTreeIndex.get(id);
    if (!e) return;
    if (visible) {
      _p.set(e.t.x, terrainHeight(this.site, e.t.x, e.t.z) - 0.035, e.t.z);
      _q.setFromAxisAngle(UP, e.t.rot);
      _s.setScalar(e.t.s);
      _m.compose(_p, _q, _s);
    } else _m.makeScale(0, 0, 0);
    e.mesh.setMatrixAt(e.i, _m);
    e.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, t) {
    this.time = t;
    windUniform.value = t;
    // gentle low-poly waves
    const pos = this.water.geometry.attributes.position;
    const arr = pos.array, base = this.waterBase, wl = this.site.waterLevel;
    const amp = this.site.kind === 'beach' ? 0.055 : this.site.kind === 'harbour' ? 0.035 : 0.025;
    for (let i = 0, v = 0; i < arr.length; i += 3, v++) {
      if (base[v] < -1.5) continue;
      const x = arr[i], z = arr[i + 2];
      arr[i + 1] = wl + amp * (Math.sin(x * 0.42 + t * 1.15) + Math.sin(z * 0.53 - t * 0.9 + x * 0.17)) * 0.6;
    }
    pos.needsUpdate = true;
    for (const b of this.boats) {
      b.position.y = wl + Math.sin(t * 0.9 + b.userData.base.x) * 0.08;
      b.rotation.z = Math.sin(t * 0.7 + b.userData.base.x) * 0.03;
    }
  }
}

function mergeAll(geos) {
  let count = 0;
  for (const g of geos) count += g.attributes.position.count;
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, o);
    nrm.set(g.attributes.normal.array, o);
    o += g.attributes.position.array.length;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.computeBoundingSphere();
  return geo;
}
