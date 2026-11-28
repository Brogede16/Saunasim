// Free placement: a see-through ghost you drag around, turn and confirm. No grid.
import * as THREE from 'three';
import { BUILDINGS, occupiedFootprint } from '../data/buildings.js';
import { buildModel } from '../render/models.js';
import { MAT } from '../render/builder.js';
import { validate, doorPoint } from '../world/placement.js';
import { Sound } from '../core/audio.js';

const STEP = Math.PI / 8;

export class Placement {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.listeners = [];
  }

  onChange(fn) { this.listeners.push(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  start(type, moveId = null) {
    this.stop(false);
    const { game, rig } = this.app;
    const def = BUILDINGS[type];
    this.type = type;
    this.def = def;
    this.moveId = moveId;
    this.active = true;
    const b = moveId ? game.venue.buildings.find(q => q.id === moveId) : null;
    this.rot = b ? b.rot : rig.cur.yaw;
    if (b) this.pos = { x: b.x, z: b.z };
    else {
      // start in the middle of what you can see, on the nearest free patch of ground
      this.pos = { x: rig.target.x, z: rig.target.z };
      if (def.place === 'water' || def.place === 'shore') this.pos = this.findWaterSpot() || this.pos;
      else this.pos = this.findFreeSpot(this.pos) || this.pos;
    }
    if (b) {
      const m = this.app.world.models.get(moveId);
      if (m) m.group.visible = false;
      this.hiddenModel = m;
    }
    // ghost
    const { group } = buildModel(type, b ? b.level : 1,b?.modules||[]);
    this.ghost = group;
    this.meshes = [];
    group.traverse(o => { if (o.isMesh) { o.material = MAT.ghostOk; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 6; this.meshes.push(o); } });
    this.app.R.scene.add(group);
    // footprint + door arrow
    const [w, d] = def.fp;
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.3, d + 0.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, depthWrite: false }));
    fp.renderOrder = 5;
    group.add(fp);
    this.fp = fp;
    const occupied=occupiedFootprint(def,b?.level||1);
    if(occupied!==def.fp){
      const current=new THREE.Mesh(new THREE.PlaneGeometry(...occupied).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.13,depthWrite:false}));
      current.position.y=.015;current.renderOrder=6;group.add(current);
    }
    if (def.kind !== 'decor') {
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 3).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
      const door = def.door || [0, d / 2 + 0.8];
      arrow.position.set(door[0], 0.15, door[1] + 0.3);
      arrow.renderOrder = 7;
      group.add(arrow);
    }
    rig.dragHandler = (sx, sy) => this.hitGhost(sx, sy);
    const onDrag = (sx, sy) => {
      this.finger = { x: sx, y: sy };
      const g = rig.groundAt(sx, sy - this.grabOffsetY, new THREE.Vector3());
      if (g) { this.pos.x = g.x; this.pos.z = g.z; this.check(); }
    };
    this.dragFn = onDrag;
    this.dragStartFn = () => { this.dragging = true; };
    this.dragEndFn = () => { this.dragging = false; this.finger = null; };
    rig.on('drag', onDrag);
    rig.on('dragStart', this.dragStartFn);
    rig.on('dragEnd', this.dragEndFn);
    this.check();
    this.emit();
  }

  findFreeSpot(p) {
    const { game } = this.app;
    for (let r = 0; r <= 16; r += 2) {
      const n = r === 0 ? 1 : 10;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + r * 0.7;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (validate(game.site, this.type, x, z, this.rot, game.venue.buildings, game.trees()).ok) return { x, z };
      }
    }
    return null;
  }

  findWaterSpot() {
    const { game } = this.app;
    const site = game.site;
    let best = null;
    for (let i = 0; i < 400; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * site.plotRadius * 1.2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      for (let k = 0; k < 8; k++) {
        const rot = (k / 8) * Math.PI * 2;
        if (validate(site, this.type, x, z, rot, game.venue.buildings, game.trees()).ok) { this.rot = rot; return { x, z }; }
      }
      if (!best && site.isWater(x, z, 1)) best = { x, z };
    }
    return best;
  }

  hitGhost(sx, sy) {
    if (!this.active) return false;
    const { rig } = this.app;
    const p = rig.project(this.pos.x, this.y || 0, this.pos.z);
    if (!p) return false;
    const r = Math.max(70, (Math.max(...this.def.fp) * 900) / rig.cur.dist);
    const hit = Math.hypot(p.x - sx, p.y - sy) < r;
    this.grabOffsetY = hit ? sy - p.y : 0;
    return hit;
  }

  tapAt(sx, sy) {
    const g = this.app.rig.groundAt(sx, sy, new THREE.Vector3());
    if (!g) return;
    this.pos.x = g.x; this.pos.z = g.z;
    this.check();
  }

  rotate(dir = 1) {
    this.rot += STEP * dir;
    Sound.play('click');
    this.check();
  }

  check() {
    const { game } = this.app;
    const res = validate(game.site, this.type, this.pos.x, this.pos.z, this.rot, game.venue.buildings, game.trees(), this.moveId);
    this.valid = res.ok;
    this.reason = res.ok ? '' : res.reason;
    if (res.ok && !this.moveId && game.state.cash < this.def.cost) { this.valid = false; this.reason = 'Not enough money yet.'; }
    for (const m of this.meshes) m.material = this.valid ? MAT.ghostOk : MAT.ghostBad;
    this.fp.material.color.set(this.valid ? 0xd8ffe0 : 0xffd0c4);
    this.emit();
  }

  confirm() {
    if (!this.active) return { ok: false };
    const { game } = this.app;
    const res = this.moveId ? game.move(this.moveId, this.pos.x, this.pos.z, this.rot) : game.place(this.type, this.pos.x, this.pos.z, this.rot);
    if (!res.ok) { this.valid = false; this.reason = res.reason || 'Not here.'; Sound.play('error'); this.emit(); return res; }
    Sound.play('place');
    const keepGoing = !this.moveId && this.def.kind === 'decor' && game.state.cash >= this.def.cost && !this.def.unique;
    if (keepGoing) {
      this.pos.x += 1.6; this.pos.z += 0.6;
      this.check();
      return { ...res, keep: true };
    }
    this.stop(true);
    return res;
  }

  stop(placed = false) {
    if (!this.active) return;
    const { rig } = this.app;
    this.active = false;
    if (this.ghost) {
      this.ghost.removeFromParent();
      this.ghost.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      this.ghost = null;
    }
    if (this.hiddenModel) { this.hiddenModel.group.visible = true; this.hiddenModel = null; }
    rig.dragHandler = null;
    for (const [evt, fn] of [['drag', this.dragFn], ['dragStart', this.dragStartFn], ['dragEnd', this.dragEndFn]]) {
      const list = rig.listeners[evt];
      const i = list.indexOf(fn);
      if (i >= 0) list.splice(i, 1);
    }
    this.dragging = false;
    this.finger = null;
    this.emit();
  }

  // While a ghost is dragged near the edge of the visible area, slide the view along with it.
  edgePan(dt) {
    if (!this.dragging || !this.finger) return;
    const { rig } = this.app;
    const W = window.innerWidth, H = window.innerHeight, m = 56;
    const ins = rig.inset;
    const { x, y } = this.finger;
    const edge = (v, lo, hi) => (v < lo + m ? -Math.min(1, (lo + m - v) / m) : v > hi - m ? Math.min(1, (v - (hi - m)) / m) : 0);
    const mx = edge(x, ins.l, W - ins.r), my = edge(y, ins.t, H - ins.b);
    if (!mx && !my) return;
    const sp = rig.cur.dist * 0.55 * dt;
    rig.panScreen(mx * sp, my * sp);
    this.dragFn(x, y); // keep the ghost under the finger as the ground slides
  }

  update(dt, t) {
    if (!this.active || !this.ghost) return;
    this.edgePan(dt);
    const { game } = this.app;
    const def = this.def;
    const site = game.site;
    let y = site.height(this.pos.x, this.pos.z);
    if (def.place === 'water') y = site.waterLevel - 0.25;
    if (def.place === 'shore') y = site.waterLevel;
    this.y = y;
    this.ghost.position.set(this.pos.x, y + 0.08 + Math.sin(t * 4) * 0.05, this.pos.z);
    this.ghost.rotation.y = this.rot;
  }

  doorWorld() { return doorPoint(this.def, this.pos.x, this.pos.z, this.rot); }
}
