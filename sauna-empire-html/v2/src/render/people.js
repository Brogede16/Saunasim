// Low-poly people drawn with a handful of instanced meshes (one draw call per body part).
// Poses: walk, run, stand, sit, lie, tub, swim, ball (cannonball jump), hidden.
import * as THREE from 'three';
import { GB } from './builder.js';

const MAX = 180;
const PAIRED = new Set(['arm', 'leg', 'hand', 'foot']);

const PARTS = {
  torso: () => { const b = new GB();b.box(.32,.52,.22,'#ffffff',{shade:false});b.box(.37,.2,.23,'#ffffff',{y:.35,shade:false});b.box(.27,.09,.19,'#eeece7',{y:.52,shade:false});return b.geometry(); },
  head: () => { const b = new GB();
    b.box(0.27, 0.29, 0.25, '#ffffff', { center: true, shade: false });
    b.box(0.22, 0.06, 0.23, '#eeeeeb', { y: -0.175, z: 0.005, shade: false });
    for (const x of [-0.15,0.15]) b.box(0.045,0.075,0.06,'#f4efeb',{x,y:-0.035,z:-0.005,shade:false});
    b.box(0.04,0.065,0.045,'#e7dfd6',{y:-0.025,z:0.135,shade:false});
    return b.geometry(); },
  face: () => { const b = new GB();
    for (const x of [-0.065, 0.065]) b.box(0.025, 0.026, 0.012, '#302c29', { x, y: 0.015, z: 0.129, shade: false });
    b.box(0.055, 0.012, 0.012, '#895c50', { y: -0.075, z: 0.129, shade: false });
    return b.geometry(); },
  brows:()=>{const b=new GB();for(const x of [-.065,.065])b.box(.045,.012,.014,'#ffffff',{x,y:.061,z:.13,shade:false});return b.geometry();},
  beard:()=>{const b=new GB();b.box(.2,.065,.025,'#ffffff',{y:-.128,z:.125,shade:false});for(const x of [-.108,.108])b.box(.025,.1,.035,'#ffffff',{x,y:-.1,z:.095,shade:false});return b.geometry();},
  glasses:()=>{const b=new GB();for(const x of [-.066,.066]){for(const yy of [-.01,.055])b.box(.085,.012,.018,'#3d3d36',{x,y:yy,z:.15,shade:false});for(const dx of [-.043,.043])b.box(.012,.065,.018,'#3d3d36',{x:x+dx,y:-.01,z:.15,shade:false});}b.box(.048,.012,.018,'#3d3d36',{y:.025,z:.15,shade:false});return b.geometry();},
  arm: () => { const b = new GB();b.box(.105,.29,.115,'#ffffff',{y:-.29,shade:false});b.box(.09,.28,.1,'#f2eee9',{y:-.57,z:.014,shade:false});return b.geometry(); },
  leg: () => { const b = new GB();b.box(.14,.4,.16,'#ffffff',{y:-.4,shade:false});b.box(.115,.4,.13,'#f2eee9',{y:-.8,z:.013,shade:false});return b.geometry(); },
  hand: () => { const b = new GB(); b.box(0.105,0.105,0.09,'#ffffff',{y:-0.65,z:0.005,shade:false}); return b.geometry(); },
  foot: () => { const b = new GB(); b.box(0.14,0.075,0.25,'#ffffff',{y:-0.805,z:0.045,shade:false}); return b.geometry(); },
  lapel: () => { const b = new GB();
    for(const x of [-0.065,0.065]) b.box(0.045,0.37,0.025,'#f8f5ee',{x,y:0.2,z:0.132,rz:x>0?-0.12:0.12,shade:false});
    b.box(0.37,0.04,0.025,'#ded9ce',{y:0.08,z:0.133,shade:false});
    return b.geometry(); },
  coat:()=>{const b=new GB();
    b.box(.38,.38,.27,'#ffffff',{y:-.25,shade:false});
    b.box(.026,.55,.018,'#aaa99b',{y:-.2,z:.145,shade:false});
    for(const x of [-.115,.115])b.box(.11,.11,.025,'#d8d9cb',{x,y:-.08,z:.15,shade:false});
    b.box(.32,.085,.27,'#ffffff',{y:.5,shade:false});return b.geometry();},
  skirt: () => { const b = new GB(); b.cyl(0.19, 0.25, 0.6, 7, '#ffffff', { shade: false }); return b.geometry(); },
  hairShort: () => { const b = new GB(); b.box(0.31, 0.09, 0.3, '#ffffff', { y: 0.1, z: -0.01, shade: false }); b.box(0.31, 0.13, 0.07, '#ffffff', { y: -0.025, z: -0.13, shade: false }); return b.geometry(); },
  hairBun: () => { const b = new GB(); b.sphere(0.16, '#ffffff', { sy: 0.75, y: 0.05, z: -0.015, shade: false }, 'solid', 1); b.sphere(0.08, '#ffffff', { y: 0.16, z: -0.1, shade: false }, 'solid', 1); return b.geometry(); },
  hairLong: () => { const b = new GB(); b.sphere(0.162, '#ffffff', { sy: 0.8, y: 0.05, z: -0.015, shade: false }, 'solid', 1); b.box(0.3, 0.34, 0.1, '#ffffff', { y: -0.26, z: -0.11, shade: false }); return b.geometry(); },
  hat: () => { const b = new GB(); b.cyl(0.13, 0.15, 0.15, 7, '#ffffff', { y: 0.05, shade: false }); b.cyl(0.23, 0.23, 0.025, 9, '#ffffff', { y: 0.03, shade: false }); return b.geometry(); },
  towel: () => { const b = new GB();
    b.box(0.13, 0.5, 0.26, '#ffffff', { y: -0.4, shade: false }); b.box(0.13, 0.06, 0.3, '#ffffff', { y: 0.0, shade: false });
    for(const z of [-0.065,0.035]) b.box(0.134,0.43,0.018,'#e9e5dc',{y:-0.36,z,shade:false});
    b.box(0.135,0.025,0.265,'#c8c7bf',{y:-0.34,shade:false}); return b.geometry(); },
  cup:()=>{const b=new GB();b.cyl(.065,.05,.13,8,'#e2ded4',{y:-.64,z:.03,shade:false});return b.geometry();},
};

const shadowGeo = new THREE.CircleGeometry(0.32, 10).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0b1410, transparent: true, opacity: 0.22, depthWrite: false });
const partMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });

const _root = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class People {
  constructor() {
    this.group = new THREE.Group();
    this.meshes = {};
    for (const [name, make] of Object.entries(PARTS)) {
      const count = PAIRED.has(name) ? MAX * 2 : MAX;
      const mesh = new THREE.InstancedMesh(make(), partMat, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, ZERO); mesh.setColorAt(i, _c.set('#ffffff')); }
      this.meshes[name] = mesh;
      this.group.add(mesh);
    }
    this.shadow = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX);
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 1;
    for (let i = 0; i < MAX; i++) this.shadow.setMatrixAt(i, ZERO);
    this.group.add(this.shadow);
    this.slots = new Array(MAX).fill(null);
  }

  add(look) {
    const i = this.slots.indexOf(null);
    if (i < 0) return null;
    const c = { i, look, x: 0, y: 0, z: 0, ry: 0, pose: 'hidden', phase: Math.random() * 10, robe: false, s: 1, pitch: 0 };
    this.slots[i] = c;
    this.applyColors(c);
    return c;
  }

  remove(c) {
    if (!c) return;
    this.slots[c.i] = null;
    this.hide(c.i);
  }

  hide(i) {
    for (const [name, mesh] of Object.entries(this.meshes)) {
      if (PAIRED.has(name)) { mesh.setMatrixAt(i * 2, ZERO); mesh.setMatrixAt(i * 2 + 1, ZERO); }
      else mesh.setMatrixAt(i, ZERO);
    }
    this.shadow.setMatrixAt(i, ZERO);
  }

  applyColors(c) {
    const L = c.look, i = c.i, M = this.meshes;
    const robe = c.robe && !L.staff;
    const top = robe ? L.robe || '#f2efe8' : c.coat?'#55645e':L.top;
    const sleeve = robe ? L.robe || '#f2efe8' : c.coat?top:L.sleeves ? L.top : L.skin;
    M.torso.setColorAt(i, _c.set(top));
    M.head.setColorAt(i, _c.set(L.skin));
    M.brows.setColorAt(i,_c.set(L.hair));M.beard.setColorAt(i,_c.set(L.hair));
    M.hand.setColorAt(i*2,_c.set(L.skin)); M.hand.setColorAt(i*2+1,_c.set(L.skin));
    M.foot.setColorAt(i*2,_c.set(L.staff||c.coat ? '#42483f' : L.skin)); M.foot.setColorAt(i*2+1,_c.set(L.staff||c.coat ? '#42483f' : L.skin));
    M.lapel.setColorAt(i,_c.set(L.robe || '#f2efe8'));
    M.coat.setColorAt(i,_c.set('#55645e'));
    M.arm.setColorAt(i * 2, _c.set(sleeve)); M.arm.setColorAt(i * 2 + 1, _c.set(sleeve));
    const legC = robe ? L.skin : L.bottom;
    M.leg.setColorAt(i * 2, _c.set(legC)); M.leg.setColorAt(i * 2 + 1, _c.set(legC));
    M.skirt.setColorAt(i, _c.set(robe ? L.robe || '#f2efe8' : L.skirt || L.bottom));
    for (const h of ['hairShort', 'hairBun', 'hairLong']) M[h].setColorAt(i, _c.set(L.hair));
    M.hat.setColorAt(i, _c.set(L.hatColor || '#d8cbb0'));
    M.towel.setColorAt(i, _c.set(L.towel || '#ffffff'));
    for (const mesh of Object.values(M)) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  setRobe(c, on) {
    if (c.robe === on) return;
    c.robe = on;
    this.applyColors(c);
  }

  // Compose all body part matrices for one character.
  pose(c, t) {
    const i = c.i, M = this.meshes, L = c.look;
    if (c.pose === 'hidden') { this.hide(i); return; }
    const p = c.pose;
    const ph = c.phase;
    let hipY = 0.8, pitch = 0, legA = 0, legB = 0, armA = 0, armB = 0, armSpread = 0.06, bob = 0, showLegs = true;
    if (p === 'walk' || p === 'run') {
      const amp = p === 'run' ? 0.85 : 0.5;
      legA = Math.sin(ph) * amp; legB = -legA;
      armA = -Math.sin(ph) * amp * 0.8; armB = -armA;
      bob = Math.abs(Math.cos(ph)) * (p === 'run' ? 0.07 : 0.035);
    } else if (p === 'stand') {
      armA = Math.sin(t * 1.3 + ph) * 0.04; armB = -armA;
    } else if (p === 'sit') {
      hipY = c.seatY ?? 0.46; legA = legB = -1.25; armA = armB = -0.45;
    } else if (p === 'lie') {
      hipY = c.seatY ?? 0.66; pitch = -Math.PI / 2 + 0.18; armA = armB = 0.1; armSpread = 0.2;
    } else if (p === 'tub') {
      hipY = (c.seatY ?? 0.8) - 0.5; showLegs = false; armA = armB = -0.5; armSpread = 0.55;
    } else if (p === 'swim') {
      hipY = (c.seatY ?? 0) - 0.08; pitch = Math.PI / 2 - 0.25;
      armA = Math.sin(ph * 1.2) * 1.6 + Math.PI * 0.5; armB = Math.sin(ph * 1.2 + Math.PI) * 1.6 + Math.PI * 0.5;
      legA = Math.sin(ph * 2.4) * 0.3; legB = -legA;
    } else if (p === 'ball') {
      hipY = 0.5; legA = legB = -2.3; armA = armB = -1.9; armSpread = 0.15; pitch = 0.3;
    } else if (p === 'wave') {
      armA = -2.6 + Math.sin(ph * 2) * 0.5; armB = Math.sin(t * 1.3) * 0.05;
    } else if (p === 'shiver') {
      armA = armB = -0.9; armSpread = 0.3; bob = Math.sin(t * 40) * 0.01;
    } else if(p==='warmHands'){
      hipY=c.seatY??.46;legA=legB=-1.25;armA=armB=-1.05;armSpread=.09;
    } else if(p==='drink'){
      if(c.seatY!=null){hipY=c.seatY;legA=legB=-1.25;}
      armA=-1.7+Math.sin(t*.7+ph)*.15;armB=-.3;
    }
    const s = (c.s || 1)*(L.height||1),body=L.build||1;
    _e.set(pitch, c.ry, 0, 'YXZ');
    _q.setFromEuler(_e);
    _root.compose(_v.set(c.x, c.y + (hipY + bob) * s, c.z), _q, _s.set(s, s, s));

    const put = (mesh, idx, x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
      _e.set(rx, 0, rz, 'XYZ');
      _q.setFromEuler(_e);
      _t.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz));
      _m.multiplyMatrices(_root, _t);
      mesh.setMatrixAt(idx, _m);
    };
    put(M.torso, i, 0, 0, 0,0,0,body,1,Math.sqrt(body));
    put(M.head, i, 0, 0.76, 0);
    put(M.face, i, 0, 0.76, 0);
    put(M.brows,i,0,.76,0);
    const beard=L.beard?1:0,glasses=L.glasses?1:0;
    put(M.beard,i,0,.76,0,0,0,beard,beard,beard);
    put(M.glasses,i,0,.76,0,0,0,glasses,glasses,glasses);
    const hs = L.hairStyle;
    put(M.hairShort, i, 0, 0.76, 0, 0, 0, hs === 'short' ? 1 : 0, hs === 'short' ? 1 : 0, hs === 'short' ? 1 : 0);
    put(M.hairBun, i, 0, 0.76, 0, 0, 0, hs === 'bun' ? 1 : 0, hs === 'bun' ? 1 : 0, hs === 'bun' ? 1 : 0);
    put(M.hairLong, i, 0, 0.76, 0, 0, 0, hs === 'long' ? 1 : 0, hs === 'long' ? 1 : 0, hs === 'long' ? 1 : 0);
    const hat = L.hat ? 1 : 0;
    put(M.hat, i, 0, 0.84, 0, -0.05, 0, hat, hat, hat);
    const towel = L.towel && (L.staff||c.robe) ? 1 : 0;
    put(M.towel, i, 0.17, 0.58, 0.02, 0, 0.12, towel, towel, towel);
    put(M.arm, i * 2, -0.23*body, 0.55, 0, armA, -armSpread);
    put(M.arm, i * 2 + 1, 0.23*body, 0.55, 0, armB, armSpread);
    put(M.hand, i*2, -0.23*body,.55,0,armA,-armSpread);
    put(M.hand, i*2+1, 0.23*body,.55,0,armB,armSpread);
    const cup=p==='drink'?1:0;
    put(M.cup,i,-.23*body,.55,0,armA,-armSpread,cup,cup,cup);
    const ls = showLegs ? 1 : 0;
    put(M.leg, i * 2, -0.09, 0.02, 0, legA, 0, ls, ls, ls);
    put(M.leg, i * 2 + 1, 0.09, 0.02, 0, legB, 0, ls, ls, ls);
    put(M.foot,i*2,-0.09,0.02,0,legA,0,ls,ls,ls);
    put(M.foot,i*2+1,0.09,0.02,0,legB,0,ls,ls,ls);
    const robe = c.robe && !L.staff ? 1 : 0;
    put(M.lapel,i,0,0,0,0,0,robe,robe,robe);
    const coat=c.coat&&!robe?1:0;
    put(M.coat,i,0,0,0,0,0,coat*body,coat,coat*Math.sqrt(body));
    const skirt = (c.robe && !L.staff) || L.skirt ? 1 : 0;
    put(M.skirt, i, 0, -0.52, 0, 0, 0, skirt * (p === 'sit' ? 1.15 : 1), skirt * (p === 'sit' ? 0.7 : 1), skirt * (p === 'sit' ? 1.3 : 1));
    // ground shadow
    if (p === 'swim' || p === 'tub' || c.inWater) this.shadow.setMatrixAt(i, ZERO);
    else {
      _t.compose(_v.set(c.x, (c.groundY ?? c.y) + 0.035, c.z), _q.identity(), _s.set(p === 'lie' ? 1.2 : 1, 1, p === 'lie' ? 2.4 : 1));
      if (p === 'lie') { _e.set(0, c.ry, 0); _q.setFromEuler(_e); _t.compose(_v, _q, _s); }
      this.shadow.setMatrixAt(i, _t);
    }
  }

  update(t) {
    for (const c of this.slots) if (c) this.pose(c, t);
    for (const mesh of Object.values(this.meshes)) mesh.instanceMatrix.needsUpdate = true;
    this.shadow.instanceMatrix.needsUpdate = true;
  }

  // nearest visible character to a ray (for tapping)
  // nearest visible person to a screen point, within radius pixels (chest height)
  pickScreen(project, sx, sy, radius) {
    let best = null, bd = radius;
    for (const c of this.slots) {
      if (!c || c.pose === 'hidden' || !c.pickable) continue;
      const p = project(c.x, c.y + 0.9, c.z);
      if (!p) continue;
      const d = Math.hypot(p.x - sx, p.y - sy);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  pick(ray, maxDist = 1.2) {
    let best = null, bestD = maxDist;
    const p = new THREE.Vector3();
    for (const c of this.slots) {
      if (!c || c.pose === 'hidden' || !c.pickable) continue;
      p.set(c.x, c.y + 1.0, c.z);
      const d = ray.distanceToPoint(p);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }
}

export { LOOKS } from '../data/looks.js';
