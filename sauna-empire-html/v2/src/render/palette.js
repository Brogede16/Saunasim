// Colour grading per site and time of day. Soft, slightly hazy and desaturated,
// inspired by the misty teal forest and the warm peach desert references.
import * as THREE from 'three';
import {solarHour} from '../core/seasons.js';

const C = h => new THREE.Color(h);

// Each key: hour, sky (zenith), fog/horizon, hemi sky/ground, sun colour + intensity, hemi intensity,
// exposure and grading (lift = shadow tint, gain = highlight tint, sat, contrast).
const BIOMES = {
  forest: {
    ground: { grass: ['#5f8c4c', '#6b9853', '#557f45', '#79a35c'], dark: '#3f6236', shore: '#b4a585', wet: '#7d7259', bed: '#5a6f5c', plot: '#6d9a55', path: '#d9d5c9', arrival: '#b9a68a', edge: '#f4f1e8' },
    water: { shallow: '#6fa69c', deep: '#2f6672', opacity: 0.86 },
    tuft: ['#6e9c50', '#7fac5a', '#5d8a46', '#8bb463'],
    flowers: ['#f3efe6', '#f2d36b', '#e9a3b7', '#9fb7e8', '#c9a6e8'],
    keys: [
      { h: 0, sky: '#1f3a48', fog: '#27444f', hemiSky: '#6a92b0', hemiGround: '#1f3328', hemi: 1.05, sun: '#a9c2ee', sunI: 0.55, exposure: 1.0, lift: [0.0, 0.03, 0.06], gain: [0.86, 0.95, 1.1], sat: 0.8, contrast: 1.0 },
      { h: 5.2, sky: '#5b7f88', fog: '#8aa7a2', hemiSky: '#a8c4c4', hemiGround: '#3b4b3a', hemi: 1.1, sun: '#ffc79a', sunI: 1.0, exposure: 1.0, lift: [0.03, 0.04, 0.06], gain: [1.05, 0.98, 0.95], sat: 0.88, contrast: 1.0 },
      { h: 8, sky: '#9cc6c2', fog: '#a9cdc2', hemiSky: '#d2ece4', hemiGround: '#3f5a3b', hemi: 1.45, sun: '#fff0d8', sunI: 2.5, exposure: 1.0, lift: [0.02, 0.05, 0.05], gain: [1.02, 1.0, 0.97], sat: 0.9, contrast: 1.02 },
      { h: 13, sky: '#a3cdc6', fog: '#b0d3c8', hemiSky: '#ddf2ea', hemiGround: '#43603f', hemi: 1.55, sun: '#fff6e6', sunI: 2.9, exposure: 1.0, lift: [0.02, 0.05, 0.05], gain: [1.0, 1.0, 0.98], sat: 0.9, contrast: 1.02 },
      { h: 17.5, sky: '#a8c9bb', fog: '#bccfb7', hemiSky: '#e7ecd8', hemiGround: '#4a5e3b', hemi: 1.4, sun: '#ffe2b0', sunI: 2.6, exposure: 1.0, lift: [0.03, 0.045, 0.04], gain: [1.05, 1.0, 0.92], sat: 0.92, contrast: 1.03 },
      { h: 20.2, sky: '#d7a98a', fog: '#d9b49a', hemiSky: '#f0c8a8', hemiGround: '#4a4636', hemi: 1.15, sun: '#ffaa6e', sunI: 1.8, exposure: 1.0, lift: [0.05, 0.03, 0.04], gain: [1.1, 0.96, 0.86], sat: 0.95, contrast: 1.03 },
      { h: 21.6, sky: '#53657e', fog: '#66768a', hemiSky: '#8fa0bb', hemiGround: '#2c3430', hemi: 1.1, sun: '#c99ab0', sunI: 0.7, exposure: 1.0, lift: [0.02, 0.03, 0.07], gain: [0.95, 0.95, 1.08], sat: 0.85, contrast: 1.0 },
      { h: 23, sky: '#21404d', fog: '#294853', hemiSky: '#6a92b0', hemiGround: '#1f3328', hemi: 1.05, sun: '#a9c2ee', sunI: 0.55, exposure: 1.0, lift: [0.0, 0.03, 0.06], gain: [0.86, 0.95, 1.1], sat: 0.8, contrast: 1.0 },
    ],
  },
  beach: {
    ground: { grass: ['#a7ab6f', '#b6b57a', '#98a066', '#c2bd86'], dark: '#8d8f5c', shore: '#ecd3a6', wet: '#cdb48a', bed: '#d7c39a', plot: '#b6b57a', sand: ['#ebd2a5', '#e6c999', '#f0dab4', '#e2c492'], path: '#c39a6b', arrival: '#b78d61', edge: '#fbf6ec' },
    water: { shallow: '#7fd0c6', deep: '#2d8a9a', opacity: 0.8 },
    tuft: ['#a9ad66', '#bdb877', '#8f9a59', '#cbc287'],
    flowers: ['#f6efe4', '#f4c4c9', '#e88aa0', '#f6dd85', '#c7b7ec'],
    keys: [
      { h: 0, sky: '#24365a', fog: '#2e4262', hemiSky: '#7590c0', hemiGround: '#353538', hemi: 1.05, sun: '#b5c6ee', sunI: 0.55, exposure: 1.0, lift: [0.01, 0.02, 0.07], gain: [0.9, 0.94, 1.1], sat: 0.8, contrast: 1.0 },
      { h: 5.2, sky: '#a9a0a8', fog: '#d6b8a8', hemiSky: '#f0d6c6', hemiGround: '#6b5a48', hemi: 1.1, sun: '#ffc394', sunI: 1.0, exposure: 1.0, lift: [0.05, 0.04, 0.05], gain: [1.06, 0.98, 0.94], sat: 0.9, contrast: 1.0 },
      { h: 8, sky: '#cfd8d4', fog: '#f1d6b8', hemiSky: '#fff0dc', hemiGround: '#a08060', hemi: 1.35, sun: '#ffeedd', sunI: 2.6, exposure: 1.0, lift: [0.05, 0.04, 0.03], gain: [1.04, 1.0, 0.95], sat: 0.92, contrast: 1.0 },
      { h: 13, sky: '#d4dcd6', fog: '#f2dcc0', hemiSky: '#fff3e2', hemiGround: '#a88866', hemi: 1.45, sun: '#fff5e8', sunI: 3.0, exposure: 0.98, lift: [0.05, 0.04, 0.03], gain: [1.03, 1.0, 0.96], sat: 0.9, contrast: 1.0 },
      { h: 17.5, sky: '#e3cfc0', fog: '#f3cfae', hemiSky: '#ffe6cc', hemiGround: '#a07a58', hemi: 1.35, sun: '#ffdcae', sunI: 2.7, exposure: 1.0, lift: [0.06, 0.04, 0.03], gain: [1.07, 0.99, 0.9], sat: 0.95, contrast: 1.02 },
      { h: 20.2, sky: '#e8a68c', fog: '#f0b392', hemiSky: '#ffc7a4', hemiGround: '#7a5a48', hemi: 1.15, sun: '#ff9f6a', sunI: 1.9, exposure: 1.0, lift: [0.07, 0.03, 0.04], gain: [1.12, 0.95, 0.86], sat: 0.98, contrast: 1.03 },
      { h: 21.6, sky: '#615e80', fog: '#7c7792', hemiSky: '#a39abb', hemiGround: '#3a3540', hemi: 1.1, sun: '#d49cb0', sunI: 0.7, exposure: 1.0, lift: [0.03, 0.02, 0.07], gain: [0.98, 0.94, 1.06], sat: 0.85, contrast: 1.0 },
      { h: 23, sky: '#26385c', fog: '#304464', hemiSky: '#7590c0', hemiGround: '#353538', hemi: 1.05, sun: '#b5c6ee', sunI: 0.55, exposure: 1.0, lift: [0.01, 0.02, 0.07], gain: [0.9, 0.94, 1.1], sat: 0.8, contrast: 1.0 },
    ],
  },
  harbour: {
    ground: { grass: ['#6f9358', '#7a9e62', '#668a52', '#86a86c'], dark: '#55744a', shore: '#a9a396', wet: '#8a857a', bed: '#4a5a5c', plot: '#7a9e62', cobble: ['#a8a294', '#b3ad9e', '#9d988b', '#bbb5a6'], path: '#d6d2c8', arrival: '#a39d90', edge: '#f4f2ec' },
    water: { shallow: '#5b8f9a', deep: '#2b5a6c', opacity: 0.9 },
    tuft: ['#73985a', '#82a666', '#66894f', '#8db071'],
    flowers: ['#f3efe6', '#f2d36b', '#e9a3b7', '#9fb7e8', '#e8836a'],
    keys: [
      { h: 0, sky: '#1d2f4a', fog: '#263a52', hemiSky: '#6684ae', hemiGround: '#252b2a', hemi: 1.05, sun: '#adc0ea', sunI: 0.55, exposure: 1.0, lift: [0.0, 0.02, 0.07], gain: [0.88, 0.94, 1.1], sat: 0.78, contrast: 1.0 },
      { h: 5.2, sky: '#7d8c9c', fog: '#a7b1b6', hemiSky: '#c4ccd0', hemiGround: '#4a4a44', hemi: 1.1, sun: '#ffc79a', sunI: 1.0, exposure: 1.0, lift: [0.03, 0.035, 0.06], gain: [1.04, 0.98, 0.96], sat: 0.85, contrast: 1.0 },
      { h: 8, sky: '#b4c6cf', fog: '#bfcbd0', hemiSky: '#e6eef0', hemiGround: '#55604f', hemi: 1.45, sun: '#fff2df', sunI: 2.5, exposure: 1.0, lift: [0.02, 0.035, 0.05], gain: [1.02, 1.0, 0.98], sat: 0.88, contrast: 1.02 },
      { h: 13, sky: '#b9cbd3', fog: '#c6d1d4', hemiSky: '#eef3f3', hemiGround: '#5a6550', hemi: 1.5, sun: '#fff7ea', sunI: 2.9, exposure: 1.0, lift: [0.02, 0.035, 0.05], gain: [1.0, 1.0, 0.99], sat: 0.88, contrast: 1.02 },
      { h: 17.5, sky: '#c4c4bc', fog: '#cfcbbf', hemiSky: '#f0e8d8', hemiGround: '#5e5f4a', hemi: 1.35, sun: '#ffe0b0', sunI: 2.6, exposure: 1.0, lift: [0.03, 0.035, 0.04], gain: [1.05, 0.99, 0.93], sat: 0.9, contrast: 1.03 },
      { h: 20.2, sky: '#cf9f8e', fog: '#d4ab98', hemiSky: '#efc4aa', hemiGround: '#4f4a40', hemi: 1.15, sun: '#ffa572', sunI: 1.8, exposure: 1.0, lift: [0.05, 0.03, 0.04], gain: [1.1, 0.96, 0.88], sat: 0.95, contrast: 1.03 },
      { h: 21.6, sky: '#4d5c7a', fog: '#5e6c84', hemiSky: '#8a98b5', hemiGround: '#303436', hemi: 1.1, sun: '#c69ab0', sunI: 0.7, exposure: 1.0, lift: [0.02, 0.025, 0.07], gain: [0.95, 0.95, 1.08], sat: 0.84, contrast: 1.0 },
      { h: 23, sky: '#1f324d', fog: '#283c55', hemiSky: '#6684ae', hemiGround: '#252b2a', hemi: 1.05, sun: '#adc0ea', sunI: 0.55, exposure: 1.0, lift: [0.0, 0.02, 0.07], gain: [0.88, 0.94, 1.1], sat: 0.78, contrast: 1.0 },
    ],
  },
};

for (const b of Object.values(BIOMES)) {
  b.keys = b.keys.map(k => ({
    ...k,
    sky: C(k.sky), fog: C(k.fog), hemiSky: C(k.hemiSky), hemiGround: C(k.hemiGround), sun: C(k.sun),
  }));
}

export function biome(kind) { return BIOMES[kind]; }

const tmp = { sky: new THREE.Color(), fog: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sun: new THREE.Color() };

// Returns an interpolated lighting state for an hour (0-24, fractional).
export function sample(kind, hour, season=null) {
  const keys = BIOMES[kind].keys;
  const h = ((solarHour(hour,season) % 24) + 24) % 24;
  let a = keys[keys.length - 1], b = keys[0], t = 0;
  for (let i = 0; i < keys.length; i++) {
    const k0 = keys[i], k1 = keys[(i + 1) % keys.length];
    const h1 = i + 1 < keys.length ? k1.h : k1.h + 24;
    if (h >= k0.h && h < h1) { a = k0; b = k1; t = (h - k0.h) / (h1 - k0.h); break; }
  }
  if (h < keys[0].h) { a = keys[keys.length - 1]; b = keys[0]; t = (h + 24 - a.h) / (b.h + 24 - a.h); }
  const s = t * t * (3 - 2 * t);
  const out = {
    sky: tmp.sky.copy(a.sky).lerp(b.sky, s),
    fog: tmp.fog.copy(a.fog).lerp(b.fog, s),
    hemiSky: tmp.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, s),
    hemiGround: tmp.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, s),
    sun: tmp.sun.copy(a.sun).lerp(b.sun, s),
    sunI: a.sunI + (b.sunI - a.sunI) * s,
    hemi: a.hemi + (b.hemi - a.hemi) * s,
    exposure: a.exposure + (b.exposure - a.exposure) * s,
    lift: a.lift.map((v, i) => v + (b.lift[i] - v) * s),
    gain: a.gain.map((v, i) => v + (b.gain[i] - v) * s),
    sat: a.sat + (b.sat - a.sat) * s,
    contrast: a.contrast + (b.contrast - a.contrast) * s,
  };
  // night factor: 1 at night, 0 in daylight (for window glow, lanterns)
  out.night = h < 5 ? 1 : h < 7 ? 1 - (h - 5) / 2 : h < 19.8 ? 0 : h < 21.8 ? (h - 19.8) / 2 : 1;
  // sun direction: rises in the east (+x), high around 13:00, sets in the west (-x); always from the camera side (+z)
  const dayT = (h - 5.2) / (21.2 - 5.2);
  const el = Math.max(0.08, Math.sin(Math.min(Math.max(dayT, 0), 1) * Math.PI)) * 0.95 + 0.15;
  const az = (1 - Math.min(Math.max(dayT, 0), 1)) * Math.PI * 0.9 - Math.PI * 0.45; // +x .. -x
  out.sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.75 + 0.25).normalize();
  if (out.night > 0.5) out.sunDir.set(-0.3, 0.9, 0.35).normalize(); // moonlight
  return out;
}
