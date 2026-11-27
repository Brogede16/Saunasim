// Renders small pictures of buildings and people with the real 3D models,
// so menus show exactly what you will get in the world.
import * as THREE from 'three';
import { buildModel } from '../render/models.js';
import { People } from '../render/people.js';
import { BUILDINGS } from '../data/buildings.js';
import { MAT } from '../render/builder.js';

let R = null;
const cache = new Map();

export function initThumbs(renderer) { R = renderer; }

function setupScene(bg) {
  const scene = new THREE.Scene();
  scene.background = bg ? new THREE.Color(bg) : null;
  scene.add(new THREE.HemisphereLight(0xf2f7f0, 0x5b6b52, 1.6));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.4);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  return scene;
}

function capture(scene, camera, w, h) {
  const r = R.renderer;
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  const prevGlow = MAT.glow.emissiveIntensity;
  MAT.glow.emissiveIntensity = 0.15;
  const prevShadow = r.shadowMap.enabled;
  r.shadowMap.enabled = false;
  r.setRenderTarget(rt);
  r.setClearColor(0x000000, 0);
  r.clear();
  r.render(scene, camera);
  const buf = new Uint8Array(w * h * 4);
  r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  r.setRenderTarget(null);
  r.shadowMap.enabled = prevShadow;
  MAT.glow.emissiveIntensity = prevGlow;
  rt.dispose();
  // to a canvas, flipping vertically and converting linear -> sRGB
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const enc = v => {
    const x = v / 255;
    const s = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    return Math.min(255, Math.max(0, Math.round(s * 255)));
  };
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = enc(i);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const si = ((h - 1 - y) * w + x) * 4, di = (y * w + x) * 4;
      img.data[di] = lut[buf[si]]; img.data[di + 1] = lut[buf[si + 1]]; img.data[di + 2] = lut[buf[si + 2]]; img.data[di + 3] = buf[si + 3];
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

export function buildingThumb(type, level = 1, modules = []) {
  const key = `b:${type}:${level}:${modules.slice().sort().join(',')}`;
  if (cache.has(key)) return cache.get(key);
  if (!R) return '';
  const scene = setupScene(null);
  const { group } = buildModel(type,level,modules,{annexPreview:true});
  scene.add(group);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z, size.y * 1.1) * 0.62 + 0.4;
  const cam = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 200);
  const d = radius / Math.tan((30 * Math.PI) / 360) * 0.95;
  cam.position.set(center.x + d * 0.55, center.y + d * 0.55, center.z + d * 0.62);
  cam.lookAt(center.x, center.y * 0.8, center.z);
  const url = capture(scene, cam, 200, 150);
  group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
  cache.set(key, url);
  return url;
}

let portraitPeople = null;
export function portrait(look, key, { robe = false, pose = 'stand' } = {}) {
  const k = `p:${key}:${robe}`;
  if (cache.has(k)) return cache.get(k);
  if (!R) return '';
  const scene = setupScene(null);
  if (!portraitPeople) portraitPeople = new People();
  scene.add(portraitPeople.group);
  const c = portraitPeople.add(look);
  c.robe = robe;
  portraitPeople.applyColors(c);
  c.x = 0; c.z = 0; c.y = 0; c.ry = 0.35; c.pose = pose; c.phase = 0;
  portraitPeople.update(0);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  cam.position.set(0.55, 1.62, 2.1);
  cam.lookAt(0, 1.38, 0);
  const url = capture(scene, cam, 160, 160);
  portraitPeople.remove(c);
  scene.remove(portraitPeople.group);
  cache.set(k, url);
  return url;
}

export function prewarmThumbs() {
  for (const id of Object.keys(BUILDINGS)) buildingThumb(id, 1);
}
