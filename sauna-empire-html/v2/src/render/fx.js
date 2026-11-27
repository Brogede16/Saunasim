// Stylised effects: low-poly steam and smoke puffs that grow and shrink, sparks, splashes,
// plus floating labels (+120 kr, stars) projected from the world onto the screen.
import * as THREE from 'three';

const MAXP = 900, MAXS = 360;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

const puffGeo = new THREE.BoxGeometry(1, 1, 1);
const puffMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1, color: 0xffffff, emissive: 0x111111, transparent: true, opacity: 0.4, depthWrite: false });
const sparkGeo = new THREE.BoxGeometry(1, 1, 1);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

export class FX {
  constructor(scene, rig, layer) {
    this.rig = rig;
    this.layer = layer; // DOM container for floating labels
    this.puffs = new THREE.InstancedMesh(puffGeo, puffMat, MAXP);
    this.puffs.frustumCulled = false;
    this.sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, MAXS);
    this.sparks.frustumCulled = false;
    for (let i = 0; i < MAXP; i++) { this.puffs.setMatrixAt(i, ZERO); this.puffs.setColorAt(i, _c.set(1, 1, 1)); }
    for (let i = 0; i < MAXS; i++) { this.sparks.setMatrixAt(i, ZERO); this.sparks.setColorAt(i, _c.set(1, 1, 1)); }
    scene.add(this.puffs, this.sparks);
    this.P = Array.from({ length: MAXP }, () => ({ alive: false }));
    this.S = Array.from({ length: MAXS }, () => ({ alive: false }));
    this.pi = 0; this.si = 0;
    this.labels = [];
  }

  puff(x, y, z, o = {}) {
    const p = this.P[this.pi];
    this.pi = (this.pi + 1) % MAXP;
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = o.vx ?? (Math.random() - 0.5) * 0.3;
    p.vy = o.vy ?? 0.9 + Math.random() * 0.5;
    p.vz = o.vz ?? (Math.random() - 0.5) * 0.3;
    p.life = 0; p.max = o.life ?? 2.6 + Math.random();
    p.size = o.size ?? 0.35 + Math.random() * 0.2;
    p.grow = o.grow ?? 1.8;
    p.drag = o.drag ?? 0.35;
    p.rot = Math.random() * 6; p.spin = (Math.random() - 0.5) * 1.2;
    p.wind = o.wind ?? 0.25;
    p.gravity = o.gravity ?? 0;
    this.puffs.setColorAt(this.pi === 0 ? MAXP - 1 : this.pi - 1, _c.set(o.color || '#f4f2ee'));
    this.puffs.instanceColor.needsUpdate = true;
    return p;
  }

  spark(x, y, z, o = {}) {
    const p = this.S[this.si];
    const idx = this.si;
    this.si = (this.si + 1) % MAXS;
    p.alive = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = o.vx ?? (Math.random() - 0.5) * 0.6;
    p.vy = o.vy ?? 1.2 + Math.random() * 1.2;
    p.vz = o.vz ?? (Math.random() - 0.5) * 0.6;
    p.life = 0; p.max = o.life ?? 0.9 + Math.random() * 0.6;
    p.size = o.size ?? 0.05;
    p.gravity = o.gravity ?? -0.4;
    this.sparks.setColorAt(idx, _c.set(o.color || '#ffb347'));
    this.sparks.instanceColor.needsUpdate = true;
    return p;
  }

  splash(x, y, z, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 1.6;
      this.spark(x, y + 0.1, z, { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 2.2 + Math.random() * 2.2, gravity: -9, life: 0.7 + Math.random() * 0.3, size: 0.06 + Math.random() * 0.05, color: Math.random() < 0.5 ? '#e8f6f8' : '#9fd6e0' });
    }
    for (let i = 0; i < 4; i++) this.puff(x + (Math.random() - 0.5), y, z + (Math.random() - 0.5), { vy: 0.4, size: 0.25, grow: 1.4, life: 0.9, color: '#e9f4f4' });
  }

  dust(x, y, z, n = 6, color = '#d8c8a8') {
    for (let i = 0; i < n; i++) this.puff(x + (Math.random() - 0.5) * 2, y + 0.2, z + (Math.random() - 0.5) * 2, { vy: 0.5 + Math.random() * 0.5, vx: (Math.random() - 0.5), vz: (Math.random() - 0.5), size: 0.3 + Math.random() * 0.3, grow: 1.5, life: 1.2 + Math.random(), color });
  }

  burst(x, y, z, color = '#ffd27a', n = 18) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2;
      this.spark(x, y, z, { vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 2 + Math.random() * 3, gravity: -5, life: 0.9 + Math.random() * 0.5, size: 0.08, color });
    }
  }

  update(dt, windX = 0.25) {
    let any = false;
    for (let i = 0; i < MAXP; i++) {
      const p = this.P[i];
      if (!p.alive) continue;
      any = true;
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; this.puffs.setMatrixAt(i, ZERO); continue; }
      const k = Math.exp(-p.drag * dt);
      p.vx = p.vx * k + windX * p.wind * dt;
      p.vz *= k;
      p.vy = p.vy * k + p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot += p.spin * dt;
      const u = p.life / p.max;
      // grow quickly, then shrink away (no transparency needed)
      // Fine translucent wisps, never opaque metre-sized chunks over the models.
      const sc = Math.min(0.15, p.size * 0.4 * (1 + p.grow * Math.min(1, u * 1.6))) * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.6;
      _q.setFromAxisAngle(_v.set(0.3, 1, 0.2).normalize(), p.rot);
      _m.compose(_v.set(p.x, p.y, p.z), _q, _s.set(sc, sc * 0.85, sc));
      this.puffs.setMatrixAt(i, _m);
    }
    if (any) this.puffs.instanceMatrix.needsUpdate = true;
    any = false;
    for (let i = 0; i < MAXS; i++) {
      const p = this.S[i];
      if (!p.alive) continue;
      any = true;
      p.life += dt;
      if (p.life >= p.max) { p.alive = false; this.sparks.setMatrixAt(i, ZERO); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const sc = p.size * (1 - p.life / p.max);
      _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), _s.set(sc, sc, sc));
      this.sparks.setMatrixAt(i, _m);
    }
    if (any) this.sparks.instanceMatrix.needsUpdate = true;
    this.updateLabels(dt);
  }

  // ——— floating labels ———
  label(x, y, z, html, cls = 'fl-money', life = 1.6) {
    if (this.labels.length > 40) return;
    const el = document.createElement('div');
    el.className = 'fl ' + cls;
    el.innerHTML = html;
    this.layer.appendChild(el);
    this.labels.push({ el, x, y, z, t: 0, life });
  }

  updateLabels(dt) {
    for (let i = this.labels.length - 1; i >= 0; i--) {
      const L = this.labels[i];
      L.t += dt;
      if (L.t > L.life) { L.el.remove(); this.labels.splice(i, 1); continue; }
      const p = this.rig.project(L.x, L.y + L.t * 0.9, L.z);
      if (!p) { L.el.style.opacity = 0; continue; }
      const u = L.t / L.life;
      L.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${0.8 + Math.min(1, u * 6) * 0.25})`;
      L.el.style.opacity = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
    }
  }

  clearLabels() {
    for (const L of this.labels) L.el.remove();
    this.labels = [];
  }
}
