// A soft aerial camera: drag to pan, pinch/scroll to zoom, twist or right-drag to rotate.
import * as THREE from 'three';
import { clamp, damp, dampAngle, easeInOutCubic } from '../core/util.js';

const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const ray = new THREE.Raycaster();
const v2 = new THREE.Vector2();
const v3 = new THREE.Vector3();

export class CameraRig {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 0, 0);
    this.goal = { x: 0, z: 0, dist: 78, yaw: -0.38 };
    this.cur = { x: 0, z: 0, dist: 78, yaw: -0.38 };
    this.minDist = 18;
    this.maxDist = 130;
    this.bounds = 40;
    this.tween = null;
    this.autoOrbit = 0;
    this.enabled = true;
    this.shake = 0;
    this.listeners = { tap: [], dragStart: [], drag: [], dragEnd: [], hover: [] };
    this.dragHandler = null; // set by placement: (screenX, screenY) => boolean (true = capture drag)
    this.pointers = new Map();
    this.keys = new Set();
    this.lastPointer = 'mouse';
    // Screen space covered by interface (px). The view is shifted so what the camera looks at
    // sits in the middle of the part you can actually see, e.g. above a bottom sheet on a phone.
    this.inset = { t: 0, r: 0, b: 0, l: 0 };
    this.insetGoal = { t: 0, r: 0, b: 0, l: 0 };
    this.attach();
  }

  setInsets(ins, instant = false) {
    Object.assign(this.insetGoal, ins);
    if (instant) Object.assign(this.inset, this.insetGoal);
  }

  // Move the view along the screen: mx to the right, my downwards (in world units).
  panScreen(mx, my) {
    const fx = Math.sin(this.cur.yaw), fz = Math.cos(this.cur.yaw);
    this.goal.x += mx * fz + my * fx;
    this.goal.z += -mx * fx + my * fz;
    this.clampGoal();
    this.tween = null;
  }

  on(evt, fn) { this.listeners[evt].push(fn); }
  emit(evt, ...a) { for (const fn of this.listeners[evt]) fn(...a); }

  pitchFor(dist) {
    // close = more cinematic, far = more top-down (fixed range, so a bigger zoom-out limit keeps the look)
    const t = clamp((dist - 16) / 124);
    return 0.74 + t * 0.36; // radians above the horizon (~42° .. 63°)
  }

  // How far away the camera must be for a circle of this radius around the target
  // to fit the uncovered part of the screen.
  fitDist(radius, ins = this.insetGoal) {
    const w = this.dom.clientWidth || window.innerWidth, h = this.dom.clientHeight || window.innerHeight;
    const vw = Math.max(140, w - ins.l - ins.r), vh = Math.max(140, h - ins.t - ins.b);
    const vt = Math.tan((this.camera.fov * Math.PI) / 360);
    return Math.max((radius * h) / (vw * vt), (radius * h * 0.9) / (vh * vt));
  }

  set(view, instant = false) {
    Object.assign(this.goal, view);
    if (instant) Object.assign(this.cur, this.goal);
  }

  flyTo(view, duration = 1.6) {
    this.tween = { from: { ...this.cur }, to: { ...this.cur, ...view }, t: 0, duration };
    Object.assign(this.goal, view);
  }

  groundAt(sx, sy, out = new THREE.Vector3()) {
    const rect = this.dom.getBoundingClientRect();
    v2.set(((sx - rect.left) / rect.width) * 2 - 1, -((sy - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(v2, this.camera);
    return ray.ray.intersectPlane(ground, out);
  }

  ndc(sx, sy) {
    const rect = this.dom.getBoundingClientRect();
    return new THREE.Vector2(((sx - rect.left) / rect.width) * 2 - 1, -((sy - rect.top) / rect.height) * 2 + 1);
  }

  project(x, y, z) {
    v3.set(x, y, z).project(this.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x * 0.5 + 0.5) * this.dom.clientWidth, y: (-v3.y * 0.5 + 0.5) * this.dom.clientHeight };
  }

  attach() {
    const el = this.dom;
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => this.onDown(e));
    window.addEventListener('pointermove', e => this.onMove(e));
    window.addEventListener('pointerup', e => this.onUp(e));
    window.addEventListener('pointercancel', e => this.onUp(e));
    el.addEventListener('wheel', e => {
      e.preventDefault();
      if (!this.enabled) return;
      const f = Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0012));
      this.zoomAt(f, e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('keydown', e => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  onDown(e) {
    this.lastPointer = e.pointerType || 'mouse';
    this.dom.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), button: e.button });
    if (this.pointers.size === 1) {
      this.dragMode = null;
      this.moved = false;
      this.lastGround = this.groundAt(e.clientX, e.clientY, new THREE.Vector3());
    } else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      if (this.dragMode === 'custom') this.emit('dragEnd');
      this.dragMode = 'pinch';
      this.moved = true;
    }
  }

  onMove(e) {
    if (!this.pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse') this.emit('hover', e.clientX, e.clientY);
      return;
    }
    const p = this.pointers.get(e.pointerId);
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (!this.enabled) return;
    if (this.pointers.size === 1) {
      // fingers wobble more than a mouse before a tap becomes a drag
      if (!this.moved && Math.hypot(p.x - p.sx, p.y - p.sy) > (e.pointerType === 'mouse' ? 7 : 12)) {
        this.moved = true;
        if (p.button === 2 || e.altKey) this.dragMode = 'rotate';
        else if (this.dragHandler && this.dragHandler(p.sx, p.sy)) { this.dragMode = 'custom'; this.emit('dragStart', p.sx, p.sy); }
        else this.dragMode = 'pan';
        this.tween = null;
        this.autoOrbit = 0;
      }
      if (this.dragMode === 'pan') {
        const g = this.groundAt(e.clientX, e.clientY, new THREE.Vector3());
        if (g && this.lastGround) {
          // keep the grabbed ground point under the finger
          this.goal.x -= g.x - this.lastGround.x;
          this.goal.z -= g.z - this.lastGround.z;
          this.cur.x = this.goal.x; this.cur.z = this.goal.z;
          this.clampGoal();
          this.applyCamera();
          this.lastGround = this.groundAt(e.clientX, e.clientY, new THREE.Vector3());
        }
      } else if (this.dragMode === 'rotate') {
        this.goal.yaw -= dx * 0.006;
      } else if (this.dragMode === 'custom') {
        this.emit('drag', e.clientX, e.clientY);
      }
    } else if (this.pointers.size === 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.zoomAt(this.pinch.d / Math.max(d, 1), mx, my);
      let da = ang - this.pinch.ang;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      this.goal.yaw -= da;
      // pan with the midpoint
      const g0 = this.groundAt(this.pinch.mx, this.pinch.my, new THREE.Vector3());
      const g1 = this.groundAt(mx, my, new THREE.Vector3());
      if (g0 && g1) { this.goal.x -= g1.x - g0.x; this.goal.z -= g1.z - g0.z; this.clampGoal(); }
      this.pinch = { d, ang, mx, my };
    }
  }

  onUp(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) {
      if (!this.moved && performance.now() - p.t < 450 && this.enabled) this.emit('tap', e.clientX, e.clientY);
      if (this.dragMode === 'custom') this.emit('dragEnd');
      this.dragMode = null;
      this.pinch = null;
    } else if (this.pointers.size === 1) {
      this.pinch = null;
      const [q] = [...this.pointers.values()];
      this.lastGround = this.groundAt(q.x, q.y, new THREE.Vector3());
      this.dragMode = 'pan';
    }
  }

  zoomAt(factor, sx, sy) {
    const before = this.groundAt(sx, sy, new THREE.Vector3());
    this.goal.dist = clamp(this.goal.dist * factor, this.minDist, this.maxDist);
    this.tween = null;
    // zoom toward the cursor a little
    if (before && factor < 1) {
      const k = (1 - factor) * 0.6;
      this.goal.x += (before.x - this.goal.x) * k;
      this.goal.z += (before.z - this.goal.z) * k;
      this.clampGoal();
    }
  }

  clampGoal() {
    const r = Math.hypot(this.goal.x, this.goal.z);
    if (r > this.bounds) { this.goal.x *= this.bounds / r; this.goal.z *= this.bounds / r; }
  }

  update(dt) {
    // keyboard
    if (this.enabled && this.keys.size) {
      const sp = this.cur.dist * 0.9 * dt;
      const fx = Math.sin(this.cur.yaw), fz = Math.cos(this.cur.yaw);
      let mx = 0, mz = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) mz -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) mz += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
      if (mx || mz) {
        this.goal.x += (mx * fz + mz * fx) * sp;
        this.goal.z += (-mx * fx + mz * fz) * sp;
        this.clampGoal();
        this.tween = null;
      }
      if (this.keys.has('q')) this.goal.yaw += dt * 1.4;
      if (this.keys.has('e')) this.goal.yaw -= dt * 1.4;
      if (this.keys.has('=') || this.keys.has('+')) this.goal.dist = clamp(this.goal.dist * (1 - dt), this.minDist, this.maxDist);
      if (this.keys.has('-')) this.goal.dist = clamp(this.goal.dist * (1 + dt), this.minDist, this.maxDist);
    }
    if (this.autoOrbit) this.goal.yaw += this.autoOrbit * dt;

    if (this.tween) {
      const tw = this.tween;
      tw.t += dt / tw.duration;
      const k = easeInOutCubic(Math.min(1, tw.t));
      for (const key of ['x', 'z', 'dist']) this.cur[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * k;
      this.cur.yaw = tw.from.yaw + (tw.to.yaw - tw.from.yaw) * k;
      if (tw.t >= 1) this.tween = null;
    } else {
      this.cur.x = damp(this.cur.x, this.goal.x, 12, dt);
      this.cur.z = damp(this.cur.z, this.goal.z, 12, dt);
      this.cur.dist = damp(this.cur.dist, this.goal.dist, 9, dt);
      this.cur.yaw = dampAngle(this.cur.yaw, this.goal.yaw, 9, dt);
    }
    for (const k of ['t', 'r', 'b', 'l']) this.inset[k] = damp(this.inset[k], this.insetGoal[k], 7, dt);
    this.applyCamera();
  }

  applyCamera() {
    const { x, z, dist, yaw } = this.cur;
    const pitch = this.pitchFor(dist);
    this.target.set(x, 0, z);
    const cy = Math.sin(pitch) * dist, h = Math.cos(pitch) * dist;
    let sx = 0, sz = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake; sz = (Math.random() - 0.5) * this.shake; }
    this.camera.position.set(x + Math.sin(yaw) * h + sx, cy, z + Math.cos(yaw) * h + sz);
    this.camera.lookAt(x, 0.5, z);
    // centre the view in the uncovered part of the screen
    const w = this.dom.clientWidth || 1, hh = this.dom.clientHeight || 1;
    const ox = Math.round((this.inset.r - this.inset.l) / 2), oy = Math.round((this.inset.b - this.inset.t) / 2);
    const v = this.camera.view;
    if (ox || oy) {
      if (!v || !v.enabled || v.offsetX !== ox || v.offsetY !== oy || v.fullWidth !== w || v.fullHeight !== hh) this.camera.setViewOffset(w, hh, ox, oy, w, hh);
    } else if (v && v.enabled) this.camera.clearViewOffset();
  }
}
