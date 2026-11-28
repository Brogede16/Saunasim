// Draws a running Game: terrain, buildings, people and all the little effects.
import * as THREE from 'three';
import { bus } from '../core/events.js';
import { clamp, easeOutBack, fmtMoney } from '../core/util.js';
import { fmtWait } from '../core/clock.js';
import { BUILDINGS, buildingName, occupiedFootprint } from '../data/buildings.js';
import { MATERIALS } from '../data/gus.js';
import { Terrain } from './terrain.js';
import { annexLink, buildModel, textSign, scaffold } from './models.js';
import { People } from './people.js';
import { FX } from './fx.js';
import { MAT, GB } from './builder.js';
import { toWorld } from '../world/placement.js';
import { toLocal } from '../world/placement.js';
import { buildSaunaInterior, cutawayCandidate } from './interior.js';
import {LocalLighting,collectLights} from './illumination.js';
import {seasonAt} from '../core/seasons.js';

const ray = new THREE.Raycaster();

const haloTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
})();

export class World {
  constructor(renderer, rig, uiLayer) {
    this.R = renderer;
    this.rig = rig;
    this.scene = renderer.scene;
    this.uiLayer = uiLayer;
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.people = new People();
    this.root.add(this.people.group);
    this.fx = new FX(this.scene, rig, uiLayer);
    this.models = new Map();
    this.agents = new Map(); // guest/staff id -> people slot
    this.time = 0;
    this.game = null;
    this.terrain = null;
    this.selection = null;
    this.selRing = this.makeRing();
    this.scene.add(this.selRing);
    this.bubbles = [];
    this.badges = new Map();
    this.halos = [];
    this.critters = [];
    this.unsub = [];
    this.labelBudget = 6;
    this.localLighting=new LocalLighting(this.scene);
  }

  makeRing() {
    const g = new THREE.RingGeometry(0.9, 1.0, 40).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
    const mesh = new THREE.Mesh(g, m);
    mesh.visible = false;
    mesh.renderOrder = 5;
    return mesh;
  }

  attach(game) {
    this.detach();
    this.game = game;
    this.buildSite();
    const on = (e, f) => this.unsub.push(bus.on(e, f));
    on('layout', () => this.syncBuildings());
    on('built', ({ b }) => this.onBuilt(b));
    on('upgradeStart', ({ b }) => this.syncBuildings(true));
    on('placed', ({ b }) => { this.syncBuildings(); const p = this.surfaceOf(b); this.fx.dust(b.x, p, b.z, 10); });
    on('siteChanged', () => { this.buildSite(); });
    on('renamed', () => this.syncBuildings(true));
    on('treeCleared', ({ id }) => {
      this.terrain.setPlotTreeVisible(id, false);
      const t = game.site.plotTrees.find(q => q.id === id);
      if (t) { this.fx.dust(t.x, game.site.height(t.x, t.z), t.z, 12, '#9cb07a'); }
      this.terrain.refreshGround(game.nav, game.venue.buildings);
    });
    on('money', e => { if (this.labelBudget > 0) { this.labelBudget--; this.fx.label(e.x, e.y, e.z, `+${Math.round(e.amount)} kr`, e.kind === 'shop' ? 'fl-money fl-shop' : 'fl-money'); } });
    on('fx', e => this.onFx(e));
    on('gusStart', e => this.onGusStart(e));
    on('gusEnd', e => this.onGusEnd(e));
    on('guestGone', g => this.removeAgent(g.id));
    on('staffGone', a => this.removeAgent(a.id));
  }

  detach() {
    this.localLighting.update([],0,this.rig.target,0);
    for (const u of this.unsub) u();
    this.unsub = [];
    for (const m of this.models.values()) this.disposeModel(m);
    this.models.clear();
    for (const [id, c] of this.agents) this.people.remove(c);
    this.agents.clear();
    for (const b of this.bubbles) b.el.remove();
    this.bubbles = [];
    for (const b of this.badges.values()) b.el.remove();
    this.badges.clear();
    for (const h of this.halos) h.sprite.removeFromParent();
    this.halos = [];
    for (const c of this.critters) c.mesh.removeFromParent();
    this.critters = [];
    this.fx.clearLabels();
    if (this.terrain) { this.terrain.dispose(); this.terrain = null; }
    this.selection = null;
    this.selRing.visible = false;
    this.game = null;
  }

  buildSite() {
    const game = this.game;
    this.canopyInterior=undefined;
    if (this.terrain) this.terrain.dispose();
    this.terrain = new Terrain(game.site);
    this.root.add(this.terrain.group);
    for (const id of game.venue.removedTrees) this.terrain.setPlotTreeVisible(id, false);
    for (const m of this.models.values()) this.disposeModel(m);
    this.models.clear();
    this.syncBuildings();
    this.spawnCritters();
    this.rig.bounds = game.site.plotRadius + 14;
  }

  surfaceOf(b) {
    const def = BUILDINGS[b.type];
    if (def.place === 'water') return this.game.site.waterLevel - 0.25;
    if (def.place === 'shore') return this.game.site.waterLevel;
    return this.game.site.height(b.x, b.z);
  }

  disposeModel(m) {
    for(const pool of m.lightPools||[]){pool.removeFromParent();pool.geometry.dispose();pool.material.dispose();}
    if(m.shellMaterials) for(const s of m.shellMaterials) { s.mesh.material=s.base; s.material.dispose(); }
    if(m.cutaway) {m.cutaway.group.removeFromParent();m.cutaway.group.traverse(o=>o.geometry?.dispose());}
    m.group.removeFromParent();
    m.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } });
    if (m.scaffold) { m.scaffold.removeFromParent(); m.scaffold.traverse(o => o.geometry?.dispose()); }
    if (m.badge) { m.badge.el.remove(); }
  }

  syncBuildings(force = false) {
    const game = this.game;
    const v = game.venue;
    const seen = new Set();
    for (const b of v.buildings) {
      seen.add(b.id);
      let m = this.models.get(b.id);
      const annex=v.buildings.find(q=>q.parentId===b.id);
      const key = `${b.type}:${b.level}:${b.built}:${!!b.upgrading}:${b.x.toFixed(2)}:${b.z.toFixed(2)}:${b.rot.toFixed(3)}:${v.name}:${(b.modules||[]).join(',')}:${annex?.x}:${annex?.z}`;
      if (m && m.key === key && !force) continue;
      if (m) this.disposeModel(m);
      const { group, anchors } = buildModel(b.type,b.level,b.modules||[]);
      if(annex){const [dx,dz]=toLocal(annex.x,annex.z,b.x,b.z,b.rot);if(Math.abs(dz)<.1)group.add(annexLink(b.type,dx));}
      const def = BUILDINGS[b.type];
      if (def.place === 'land' && def.kind !== 'decor') {
        // A shallow footing bridges the stepped ground under the original footprint.
        const footing = new GB();
        const fp=occupiedFootprint(def,b.level);
        footing.box(fp[0], 0.32, fp[1], '#777a68', { y: -0.3 });
        group.add(footing.build());
      }
      group.position.set(b.x, this.surfaceOf(b), b.z);
      group.rotation.y = b.rot;
      group.userData.buildingId = b.id;
      group.traverse(o => { o.userData.buildingId = b.id; });
      this.root.add(group);
      m = { id: b.id, key, group, anchors, b, born: this.time, smokeT: Math.random() };
      // signs with the venue name
      if (b.type === 'reception' && anchors.sign) {
        const s = textSign(v.name, 2.3, 0.5);
        s.position.set(anchors.sign[0], anchors.sign[1], anchors.sign[2] + 0.02);
        group.add(s);
      }
      if (b.type === 'sign' && anchors.sign) {
        const s = textSign(v.name, 1.8, 0.66);
        s.position.set(anchors.sign[0], anchors.sign[1], anchors.sign[2] + 0.01);
        group.add(s);
        const s2 = s.clone(); s2.rotation.y = Math.PI; s2.position.z = -0.07; group.add(s2);
      }
      if (b.type === 'arena') {
        const s = textSign('GUS ARENA', 2.5, 0.48, { bg: '#2f4a3a' });
        s.position.set(0, 3.35, 4.96);
        group.add(s);
      }
      if (!b.built || b.upgrading) {
        const def = BUILDINGS[b.type];
        m.scaffold = scaffold(def.fp);
        m.scaffold.position.copy(group.position);
        m.scaffold.rotation.y = b.rot;
        this.root.add(m.scaffold);
        if (!b.built) group.scale.set(1, 0.05, 1);
        m.badge = this.makeBadge('build');
      }
      // soft night glows
      const glowAt = [];
      if (b.type === 'lantern' && anchors.light) glowAt.push({ p: anchors.light, s: 1.9, c: '#ffc27a' });
      if (b.type === 'firepit' && anchors.fire) glowAt.push({ p: [0, 0.8, 0], s: 6, c: '#ff9a4a', fire: true });
      if (BUILDINGS[b.type].kind === 'sauna' && anchors.glow) glowAt.push({ p: anchors.glow, s: 3.2, c: '#ffb26b' });
      if (b.type === 'reception') glowAt.push({ p: [0.55, 1.4, 1.6], s: 3.2, c: '#ffc489' });
      m.glows = glowAt.map(gl => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(gl.c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
        sp.position.set(gl.p[0], gl.p[1], gl.p[2]);
        sp.scale.setScalar(gl.s);
        sp.userData = { base: gl.s, fire: !!gl.fire };
        sp.raycast = () => {};
        group.add(sp);
        return sp;
      });
      m.lightSources=collectLights(group);
      if(anchors.fire){
        const p=new THREE.Vector3(...anchors.fire).applyMatrix4(group.matrixWorld);
        m.lightSources.push({position:p,color:'#ffb16b',fire:true,scale:anchors.fireScale||1});
      }
      m.lightPools=m.lightSources.map(source=>{
        const mat=new THREE.MeshBasicMaterial({map:haloTex,color:source.color,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending});
        const pool=new THREE.Mesh(new THREE.PlaneGeometry(source.fire?7:4,source.fire?7:4).rotateX(-Math.PI/2),mat);
        const world=source.position;
        const ground=def.place==='land'?game.site.height(world.x,world.z):game.site.waterLevel;
        pool.position.set(world.x,ground+.07,world.z);pool.raycast=()=>{};pool.renderOrder=2;
        this.root.add(pool);return pool;
      });
      this.models.set(b.id, m);
    }
    for (const [id, m] of this.models) if (!seen.has(id)) { this.disposeModel(m); this.models.delete(id); }
    this.terrain.setPaths(game.nav.branches);
    this.terrain.refreshGround(game.nav, v.buildings);
    this.halos = this.halos.filter(h => { if (!this.models.has(h.id)) { h.sprite.removeFromParent(); return false; } return true; });
  }

  onBuilt(b) {
    this.syncBuildings();
    const m = this.models.get(b.id);
    if (m) { m.pop = 0; this.fx.dust(b.x, this.surfaceOf(b), b.z, 14); this.fx.burst(b.x, this.surfaceOf(b) + 2, b.z, '#ffe2a0', 16); }
  }

  makeBadge(kind) {
    const el = document.createElement('div');
    el.className = 'badge badge-' + kind;
    this.uiLayer.appendChild(el);
    return { el, kind };
  }

  // ————— people —————
  agentFor(a) {
    let c = this.agents.get(a.id);
    if (!c) {
      c = this.people.add(a.look);
      if (!c || typeof c !== 'object') return null;
      c.pickable = true;
      c.ref = a;
      this.agents.set(a.id, c);
    }
    return c;
  }

  removeAgent(id) {
    const c = this.agents.get(id);
    if (c) { this.people.remove(c); this.agents.delete(id); }
    if (this.selection?.kind === 'guest' && this.selection.ref.id === id) this.select(null);
  }

  syncPeople(dt) {
    const game = this.game;
    const list = [...game.guests, ...game.staffAgents.values()];
    for (const a of list) {
      const c = this.agentFor(a);
      if (!c) continue;
      c.x = a.x; c.z = a.z; c.y = a.y || 0;
      c.groundY = a.inWater ? null : a.y;
      c.ry = a.ry;
      c.pose = a.pose === 'hidden' || a.mode === 'inside' ? 'hidden' : a.pose;
      c.phase = a.phase;
      c.seatY = a.seatY;
      c.inWater = a.inWater;
      const type=a.fac?.b?.type;
      if(a.mode==='use'&&type==='firepit')c.pose='warmHands';
      if(a.mode==='use'&&['cafe','kiosk','waterstation'].includes(type))c.pose='drink';
      const interior=this.openInterior && this.models.get(this.openInterior);
      const seat=interior?.guestSeats?.get(a.id);
      if(seat && interior.cutawayAlpha>.4) {
        const [x,z]=toWorld(seat.x,seat.z,interior.b.x,interior.b.z,interior.b.rot);
        c.x=x;c.z=z;c.y=this.surfaceOf(interior.b);c.groundY=c.y+interior.cutaway.floor;
        c.ry=interior.b.rot+seat.ry;c.pose='sit';c.seatY=seat.y;c.inWater=false;
      }
      if(a.isStaff && interior?.gus?.slot?.masterId===a.id && interior.cutawayAlpha>.4) {
        const [x,z]=toWorld(0,interior.cutaway.d*.16,interior.b.x,interior.b.z,interior.b.rot);
        c.x=x;c.z=z;c.y=this.surfaceOf(interior.b)+interior.cutaway.floor;
        c.groundY=c.y;c.ry=interior.b.rot+Math.PI;c.pose='wave';c.inWater=false;
      }
      if (c.robe !== !!a.robe) this.people.setRobe(c, !!a.robe);
      const coat=!a.isStaff&&!a.robe&&!a.inWater&&seasonAt(game.day).id==='winter';
      if(c.coat!==coat){c.coat=coat;this.people.applyColors(c);}
      if (a.steaming > 0 && c.pose !== 'hidden' && Math.random() < dt * 6) {
        this.fx.puff(a.x + (Math.random() - 0.5) * 0.3, (a.y || 0) + 1.7, a.z + (Math.random() - 0.5) * 0.3, { size: 0.12, grow: 1.3, life: 1.3, vy: 0.7, color: '#f6f4f0' });
      }
    }
    this.people.update(this.time);
  }

  updateCutaway(dt) {
    const candidates=[...this.models.values()].map(m=>({...m.b,def:BUILDINGS[m.b.type]}));
    this.openInterior=this.allowCutaway===false?null:cutawayCandidate(candidates,this.rig.target,this.rig.cur.dist,this.openInterior);
    if(this.canopyInterior!==this.openInterior){
      const open=this.models.get(this.openInterior),removed=new Set(this.game.venue.removedTrees);
      for(const t of this.game.site.plotTrees){
        const obscures=open&&Math.hypot(t.x-open.b.x,t.z-open.b.z)<Math.max(...BUILDINGS[open.b.type].fp)*.65+3;
        this.terrain.setPlotTreeVisible(t.id,!removed.has(t.id)&&!obscures);
      }
      this.canopyInterior=this.openInterior;
    }
    for(const m of this.models.values()) {
      const open=m.id===this.openInterior;
      if(!open && !m.cutawayAlpha)continue;
      if(!m.cutaway) {
        m.cutaway=buildSaunaInterior(BUILDINGS[m.b.type],m.b.type,m.b.level,m.anchors);
        m.cutaway.group.position.set(m.b.x,this.surfaceOf(m.b),m.b.z);m.cutaway.group.rotation.y=m.b.rot;
        m.cutaway.group.traverse(o=>o.userData.buildingId=m.b.id);this.root.add(m.cutaway.group);
        m.shellMaterials=[];
        m.group.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const base=mesh.material,material=base.clone();material.transparent=true;
          m.shellMaterials.push({mesh,base,material,castShadow:mesh.castShadow});mesh.material=material;
        });
      }
      const target=open?1:0,alpha=m.cutawayAlpha||0;
      m.cutawayAlpha=Math.abs(target-alpha)<.01?target:alpha+(target-alpha)*Math.min(1,dt*10);
      m.group.visible=m.cutawayAlpha<.995;m.cutaway.group.visible=m.cutawayAlpha>.08;
      for(const s of m.shellMaterials){s.material.opacity=s.base.opacity*(1-m.cutawayAlpha);s.material.emissiveIntensity=s.base.emissiveIntensity;s.material.depthWrite=m.cutawayAlpha<.3&&s.base.depthWrite;s.mesh.castShadow=m.cutawayAlpha<.4&&s.castShadow;}
      const [cx,cz]=toLocal(this.R.camera.position.x,this.R.camera.position.z,m.b.x,m.b.z,m.b.rot);
      for(const wall of m.cutaway.walls)wall.visible=({back:cz>=0,front:cz<0,left:cx>=0,right:cx<0})[wall.userData.wallSide];
      const fac=this.game.facilities.get(m.id),guests=fac?[...fac.inside]:[];
      m.guestSeats=new Map(guests.slice(0,m.cutaway.seats.length).map((g,i)=>[g.id,m.cutaway.seats[i]]));
    }
  }

  // ————— effects —————
  onFx(e) {
    const site = this.game.site;
    if (e.type === 'splash') this.fx.splash(e.x, site.waterLevel, e.z);
    else if (e.type === 'shower') { for (let i = 0; i < 10; i++) this.fx.spark(e.x + (Math.random() - 0.5) * 0.3, e.y, e.z + (Math.random() - 0.5) * 0.3, { vy: -2, gravity: -6, life: 0.4, color: '#cfeef2', size: 0.04 }); }
    else if (e.type === 'stars') {
      if (this.labelBudget > 0) { this.labelBudget--; this.fx.label(e.x, site.height(e.x, e.z) + 2.4, e.z, '★'.repeat(e.stars), e.stars >= 4 ? 'fl-stars' : e.stars <= 2 ? 'fl-stars fl-bad' : 'fl-stars fl-mid', 2.2); }
    }
  }

  onGusStart({ slot, program, fac }) {
    const m = this.models.get(fac.id);
    if (!m) return;
    const color = MATERIALS[program.rounds[0]?.material]?.color || '#ffffff';
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(color).lerp(new THREE.Color('#ffb062'), 0.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    const a = m.anchors.glow || [0, 1.5, 1];
    const [wx, wz] = toWorld(a[0], a[2] + 0.4, m.b.x, m.b.z, m.b.rot);
    sprite.position.set(wx, this.surfaceOf(m.b) + a[1], wz);
    sprite.scale.setScalar(4);
    this.scene.add(sprite);
    this.halos.push({ id: fac.id, sprite, slot, program, t: 0 });
    m.gus = { slot, program, t: 0, nextBurst: 0, round: 0 };
  }

  onGusEnd({ fac, result }) {
    const m = this.models.get(fac.id);
    if (m) {
      m.gus = null;
      const top = m.anchors.roof || 3;
      this.fx.burst(m.b.x, this.surfaceOf(m.b) + top, m.b.z, result.stars >= 4 ? '#ffe08a' : '#f4efe4', result.stars >= 4 ? 26 : 10);
      if (this.labelBudget > 0) this.fx.label(m.b.x, this.surfaceOf(m.b) + top + 1, m.b.z, `${'★'.repeat(result.stars)}<span class="fl-sub">${result.comp === 'Ultimate' ? 'ULTIMATE' : ''}</span>`, 'fl-gus', 2.8);
    }
    this.halos = this.halos.filter(h => { if (h.id === fac.id) { h.fade = true; } return true; });
  }

  ambient(dt) {
    const game = this.game;
    const L = this.R.lighting;
    const open = game.phase() !== 'night';
    for (const m of this.models.values()) {
      const b = m.b, def = BUILDINGS[b.type];
      const y0 = this.surfaceOf(b);
      // construction growth
      if (!b.built) {
        const total = def.build || 1;
        const k = 1 - clamp(b.progress / total, 0, 1);
        m.group.scale.set(1, 0.05 + 0.95 * k, 1);
        if (Math.random() < dt * 2.5) this.fx.dust(b.x, y0, b.z, 1);
        if (m.badge) this.placeBadge(m.badge, b.x, y0 + 3.4, b.z, `<i class="ring" style="--p:${Math.round(k * 100)}"></i>`);
        continue;
      }
      if (m.scaffold && !b.upgrading) { m.scaffold.removeFromParent(); m.scaffold = null; }
      if (m.badge && !b.upgrading) { m.badge.el.remove(); m.badge = null; }
      if (b.upgrading && m.badge) {
        const total = Math.max(20, (def.build || 30) * 0.6);
        const k = 1 - clamp(b.progress / total, 0, 1);
        this.placeBadge(m.badge, b.x, y0 + 3.8, b.z, `<i class="ring" style="--p:${Math.round(k * 100)}"></i>`);
        if (Math.random() < dt * 1.5) this.fx.dust(b.x, y0, b.z, 1);
      }
      if (m.pop != null) {
        m.pop += dt * 1.8;
        const s = m.pop < 1 ? 0.6 + 0.4 * easeOutBack(m.pop) : 1;
        m.group.scale.setScalar(s);
        if (m.pop >= 1) { m.pop = null; m.group.scale.setScalar(1); }
      }
      // chimneys
      const ch = m.anchors.chimney;
      if (ch && open && def.kind === 'sauna') {
        const gusOn = !!m.gus;
        m.smokeT -= dt * (gusOn ? 5 : 1.4);
        if (m.smokeT <= 0) {
          m.smokeT = 0.35 + Math.random() * 0.4;
          const color = gusOn ? (MATERIALS[m.gus.program.rounds[m.gus.round % m.gus.program.rounds.length]?.material]?.color || '#f4f2ee') : (b.type === 'smoke' ? '#cfcac0' : '#ebe8e2');
          for(const chimney of [ch,m.anchors.chimney2,m.anchors.extraChimney].filter(Boolean)){const [wx,wz]=toWorld(chimney[0],chimney[2],b.x,b.z,b.rot);this.fx.puff(wx,y0+chimney[1],wz,{size:gusOn ? .42 : .3,color,life:gusOn?3:2.6,vy:gusOn?1.6:1.0});}
        }
      }
      if (def.kind === 'rest' && b.type === 'hottub' && open && Math.random() < dt * 3) {
        const p = m.anchors.steam || [0, 1, 0];
        this.fx.puff(b.x + (Math.random() - 0.5) * 1.4, y0 + p[1], b.z + (Math.random() - 0.5) * 1.4, { size: 0.22, grow: 2, life: 2.2, vy: 0.5, color: '#f8f6f2' });
      }
      if (b.type === 'firepit' && m.anchors.fire) {
        const scale=m.anchors.fireScale||1;
        if (Math.random() < dt * (5+2*b.level)) this.fx.spark(b.x + (Math.random() - 0.5) * 0.4*scale, y0 + 0.7*scale, b.z + (Math.random() - 0.5) * 0.4*scale, { color: Math.random() < 0.5 ? '#ffb347' : '#ffd27a', size: 0.06 });
        if (Math.random() < dt * 1.5) this.fx.puff(b.x, y0 + 1.1, b.z, { size: 0.18, color: '#bdb6aa', life: 2 });
        const fireMesh = m.group.children.find(o => o.userData.layer === 'fire');
        if (fireMesh) { const f = 1 + Math.sin(this.time * 17 + b.x) * 0.08 + Math.sin(this.time * 31) * 0.05; fireMesh.scale.set(1, f, 1); }
      }
      // gus breathing + steam bursts
      if (m.gus) {
        m.gus.t += dt;
        const pulse = 1 + Math.sin(this.time * 4) * 0.012;
        m.group.scale.set(pulse, 1 + Math.sin(this.time * 4 + 1) * 0.008, pulse);
        m.gus.nextBurst -= dt;
        if (m.gus.nextBurst <= 0) {
          m.gus.nextBurst = 1.6 + Math.random() * 0.6;
          m.gus.round++;
          const mat = m.gus.program.rounds[m.gus.round % m.gus.program.rounds.length]?.material;
          const col = MATERIALS[mat]?.color || '#ffffff';
          const top = m.anchors.roof || 3;
          for (let i = 0; i < 7; i++) {
            const a = Math.random() * Math.PI * 2, r = 0.6 + Math.random() * 1.2;
            this.fx.puff(b.x + Math.cos(a) * r, y0 + top * 0.8, b.z + Math.sin(a) * r, { size: 0.35 + Math.random() * 0.25, color: col, vy: 1.2 + Math.random() * 0.8, vx: Math.cos(a) * 0.6, vz: Math.sin(a) * 0.6, life: 2.4 });
          }
        }
      }
    }
    // halos
    for (const h of this.halos) {
      h.t += dt;
      const target = h.fade ? 0 : 0.55 + Math.sin(this.time * 3) * 0.15;
      h.sprite.material.opacity += (target - h.sprite.material.opacity) * Math.min(1, dt * 3);
      if (h.fade && h.sprite.material.opacity < 0.02) { h.sprite.removeFromParent(); h.dead = true; }
    }
    this.halos = this.halos.filter(h => !h.dead);
    // window glow at night
    const night = L?.night || 0;
    MAT.glow.emissiveIntensity = night * 2.4 + 0.05;
    const sources=[];
    for (const m of this.models.values()) {
      if(m.b.built)sources.push(...(m.lightSources||[]));
      for(let i=0;i<(m.lightPools||[]).length;i++){
        const source=m.lightSources[i];
        m.lightPools[i].material.opacity=m.b.built?(source.fire ? .12+night*.13 : night*.2):0;
      }
      if (!m.glows) continue;
      for (const sp of m.glows) {
        const flick = sp.userData.fire ? 0.85 + Math.sin(this.time * 13 + m.b.x) * 0.1 + Math.sin(this.time * 29) * 0.05 : 1;
        sp.material.opacity = Math.min(1, (night * 0.6 + (sp.userData.fire ? 0.2 : 0)) * flick) * (m.b.built ? 1 : 0);
      }
    }
    this.localLighting.update(sources,night,this.rig.target,this.time);
  }

  // ————— labels over the world —————
  placeBadge(badge, x, y, z, html) {
    const p = this.rig.project(x, y, z);
    if (!p) { badge.el.style.display = 'none'; return; }
    if (badge.html !== html) { badge.el.innerHTML = html; badge.html = html; badge.w = 0; }
    badge.el.style.display = '';
    if (!badge.w) badge.w = badge.el.offsetWidth;
    this.pinLabel(badge.el, p, badge.w);
  }

  // Keep a label fully on screen (narrow phones!). Labels whose anchor is far off screen hide.
  pinLabel(el, p, w) {
    const W = this.rig.dom.clientWidth, m = 8, half = w / 2;
    if (p.x < -40 || p.x > W + 40) { el.style.display = 'none'; return; }
    el.style.display = '';
    const x = W > w + m * 2 ? clamp(p.x, m + half, W - m - half) : W / 2;
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
  }

  gusBadges() {
    const game = this.game;
    const used = new Set();
    if (game.schedule.day === game.day) {
      for (const slot of game.schedule.slots) {
        if (slot.state !== 'announced' && slot.state !== 'boarding' && slot.state !== 'running') continue;
        const m = this.models.get(slot.saunaId);
        const p = game.venue.programs.find(q => q.id === slot.programId);
        if (!m || !p) continue;
        used.add(slot.saunaId);
        let bd = this.badges.get(slot.saunaId);
        if (!bd) { bd = this.makeBadge('gus'); this.badges.set(slot.saunaId, bd); }
        bd.el.className = 'badge badge-gus';
        const top = (m.anchors.roof || 3) + 1.4;
        let html;
        if (slot.state === 'running') {
          const k = clamp((game.minute - slot.t) / slot.room, 0, 1);
          html = `<i class="ring ring-gus" style="--p:${Math.round(k * 100)}"></i><b>${esc(p.name)}</b><span>${slot.participants.length} guests</span>`;
        } else {
          const mins = Math.max(0, Math.round(slot.t - game.minute));
          html = `<i class="dot"></i><b>${esc(p.name)}</b><span>${mins > 0 ? 'in ' + fmtWait(mins) : 'starting'}</span>`;
        }
        bd.el.classList.toggle('live', slot.state === 'running');
        this.placeBadge(bd, m.b.x, this.surfaceOf(m.b) + top, m.b.z, html);
      }
    }
    // Indoor guests still have a visible presence. Show occupancy and real queues,
    // with priority for crowded facilities and a small label budget on phones.
    if (this.rig.cur.dist < 75) {
      const active = [...game.facilities.values()].filter(f =>
        !used.has(f.id) && (f.queue.length > 0 || (f.kind === 'sauna' && f.inside.size > 0))
      ).sort((a,b) => b.queue.length - a.queue.length || b.inside.size - a.inside.size).slice(0, Math.max(0, 3 - used.size));
      for (const f of active) {
        const m = this.models.get(f.id);
        if (!m) continue;
        used.add(f.id);
        let bd = this.badges.get(f.id);
        if (!bd) { bd = this.makeBadge('activity'); this.badges.set(f.id, bd); }
        bd.el.className = 'badge badge-activity';
        const occupancy = f.kind === 'sauna' ? `${f.inside.size}/${f.cap} warming up` : `${f.inside.size} being served`;
        const waiting = f.queue.length ? ` · ${f.queue.length} waiting` : '';
        const html = `<b>${esc(buildingName(f.b))}</b><span>${occupancy}${waiting}</span>`;
        this.placeBadge(bd, m.b.x, this.surfaceOf(m.b) + (m.anchors.roof || 3) + 1, m.b.z, html);
      }
    }
    for (const [id, bd] of this.badges) if (!used.has(id)) { bd.el.remove(); this.badges.delete(id); }
  }

  thoughtBubbles() {
    // show a few thoughts from guests near the middle of the screen
    const game = this.game;
    const cx = this.rig.target.x, cz = this.rig.target.z;
    const cands = game.guests.filter(g => g.thought && g.thoughtT > 0 && g.pose !== 'hidden' && g.mode !== 'inside')
      .map(g => ({ g, d: (g.x - cx) ** 2 + (g.z - cz) ** 2 }))
      .sort((a, b) => a.d - b.d).slice(0, this.rig.cur.dist < 50 ? 5 : 3);
    const keep = new Set(cands.map(c => c.g.id));
    this.bubbles = this.bubbles.filter(b => { if (!keep.has(b.id)) { b.el.remove(); return false; } return true; });
    for (const { g } of cands) {
      let b = this.bubbles.find(x => x.id === g.id);
      if (!b) {
        const el = document.createElement('div');
        el.className = 'thought';
        this.uiLayer.appendChild(el);
        b = { id: g.id, el, text: '' };
        this.bubbles.push(b);
      }
      if (b.text !== g.thought) { b.el.textContent = g.thought; b.text = g.thought; b.w = 0; }
      const p = this.rig.project(g.x, (g.y || 0) + 2.3, g.z);
      if (!p) { b.el.style.display = 'none'; continue; }
      b.el.style.display = '';
      if (!b.w) b.w = b.el.offsetWidth;
      b.el.style.opacity = Math.min(1, g.thoughtT * 2);
      this.pinLabel(b.el, p, b.w);
    }
  }

  // ————— critters for life —————
  spawnCritters() {
    for (const c of this.critters) c.mesh.removeFromParent();
    this.critters = [];
    const site = this.game.site;
    const kind = site.kind;
    const make = (type) => {
      const b = new GB();
      if (type === 'duck') {
        b.sphere(0.22, '#f2efe6', { sy: 0.6, sz: 1.3 }, 'solid', 0);
        b.sphere(0.12, '#3f6b4f', { y: 0.18, z: 0.22 }, 'solid', 0);
        b.cone(0.05, 0.12, 4, '#e3a43c', { y: 0.16, z: 0.36, rx: Math.PI / 2 });
      } else {
        b.sphere(0.16, '#f4f2ee', { sy: 0.7, sz: 1.4 }, 'solid', 0);
        b.box(0.9, 0.03, 0.22, '#e4e2dc', { y: 0.05 });
        b.cone(0.04, 0.12, 4, '#e3a43c', { z: 0.25, rx: Math.PI / 2 });
      }
      return b.build({ shadows: false });
    };
    const n = kind === 'forest' ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const type = kind === 'forest' ? 'duck' : 'gull';
      const mesh = make(type);
      this.root.add(mesh);
      const c = { type, mesh, a: Math.random() * 6, r: 0, cx: 0, cz: 0, speed: 0.08 + Math.random() * 0.06 };
      if (type === 'duck') {
        const L = site.lake;
        c.cx = L.x + (Math.random() - 0.5) * 12; c.cz = L.z + 6 + Math.random() * 6; c.r = 5 + Math.random() * 8;
      } else {
        c.cx = (Math.random() - 0.5) * 50; c.cz = -10 + (Math.random() - 0.5) * 40; c.r = 10 + Math.random() * 18; c.h = 9 + Math.random() * 6; c.speed = 0.25 + Math.random() * 0.15;
      }
      this.critters.push(c);
    }
  }

  critterUpdate(dt) {
    const site = this.game.site;
    for (const c of this.critters) {
      c.a += c.speed * dt;
      const x = c.cx + Math.cos(c.a) * c.r, z = c.cz + Math.sin(c.a) * c.r * 0.6;
      if (c.type === 'duck') {
        if (!site.isWater(x, z, 0.3)) { c.speed = -c.speed; c.a += c.speed * dt * 2; }
        c.mesh.position.set(x, site.waterLevel + 0.05 + Math.sin(this.time * 2 + c.a) * 0.02, z);
        c.mesh.rotation.y = Math.atan2(-Math.sin(c.a) * Math.sign(c.speed), Math.cos(c.a) * 0.6 * Math.sign(c.speed)) + Math.PI / 2;
      } else {
        c.mesh.position.set(x, c.h + Math.sin(this.time + c.a) * 0.6, z);
        c.mesh.rotation.y = -c.a + (c.speed > 0 ? 0 : Math.PI);
        c.mesh.rotation.z = Math.sin(this.time * 6 + c.a) * 0.25;
      }
    }
  }

  // ————— picking —————
  pick(sx, sy, touch = false) {
    ray.setFromCamera(this.rig.ndc(sx, sy), this.rig.camera);
    // people are small on a phone: find the nearest one on screen within a finger's reach
    const person = this.people.pickScreen((x, y, z) => this.rig.project(x, y, z), sx, sy, touch ? 30 : 16) || this.people.pick(ray.ray, 0.9);
    const meshes = [];
    for (const m of this.models.values()) {
      if(m.group.visible)m.group.traverse(o => { if (o.isMesh&&o.visible) meshes.push(o); });
      if(m.cutaway?.group.visible)m.cutaway.group.traverseVisible(o=>{if(o.isMesh)meshes.push(o);});
    }
    const hits = ray.intersectObjects(meshes, false);
    const hitB = hits[0];
    if (person) {
      const d = ray.ray.origin.distanceTo(new THREE.Vector3(person.x, person.y + 1, person.z));
      if (!hitB || d < hitB.distance + 2) return { kind: person.ref.isStaff ? 'staff' : 'guest', ref: person.ref };
    }
    if (hitB) {
      const id = hitB.object.userData.buildingId;
      const b = this.game.venue.buildings.find(q => q.id === id);
      if (b) return { kind: 'building', ref: b };
    }
    // plot trees
    const g = this.rig.groundAt(sx, sy, new THREE.Vector3());
    if (g) {
      let best = null, bd = 2.2;
      for (const t of this.game.trees()) {
        const d = Math.hypot(t.x - g.x, t.z - g.z);
        if (d < bd) { bd = d; best = t; }
      }
      // trees are tall: also test along the ray against the canopy
      if (!best) {
        for (const t of this.game.trees()) {
          const p = new THREE.Vector3(t.x, 7 * t.s, t.z);
          if (ray.ray.distanceToPoint(p) < 2.4) { best = t; break; }
        }
      }
      if (best) return { kind: 'tree', ref: best };
    }
    return null;
  }

  select(sel) {
    this.selection = sel;
    this.selRing.visible = !!sel;
  }

  update(dt) {
    if (!this.game) return;
    this.time += dt;
    this.labelBudget = Math.min(6, (this.labelBudget || 0) + dt * 5);
    this.terrain.update(dt, this.time);
    this.updateCutaway(dt);
    this.syncPeople(dt);
    this.ambient(dt);
    this.critterUpdate(dt);
    this.fx.update(dt);
    this.gusBadges();
    this.thoughtBubbles();
    // selection ring
    const s = this.selection;
    if (s) {
      let x, z, r = 1, y;
      if (s.kind === 'building') { const def = BUILDINGS[s.ref.type]; x = s.ref.x; z = s.ref.z; r = Math.max(def.fp[0], def.fp[1]) * 0.62 + 0.4; y = this.surfaceOf(s.ref); }
      else if (s.kind === 'tree') { x = s.ref.x; z = s.ref.z; r = 1.3; y = this.game.site.height(x, z); }
      else { const actor=this.agents.get(s.ref.id); x=actor?.x??s.ref.x;z=actor?.z??s.ref.z;r=.6;y=Math.max(actor?.y||s.ref.y||0,this.game.site.waterLevel); }
      this.selRing.position.set(x, y + 0.08, z);
      this.selRing.scale.setScalar(r * (1 + Math.sin(this.time * 5) * 0.03));
    }
  }
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
export { fmtMoney };
