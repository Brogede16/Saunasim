// The physical site: plot outline, terrain height, water and scattered nature.
// Pure data and maths (no Three.js), shared by the simulation and the renderer.
import { RNG, Noise2D } from '../core/rng.js';
import { clamp, lerp, smoothstep, pointInPolygon, distToPolygonEdge, chaikin, TAU } from '../core/util.js';
import { LOCATIONS } from '../data/locations.js';

export const WORLD_HALF = 110; // terrain extends from -110..110

export class Site {
  constructor(offer, plotLevel = 0) {
    this.offer = offer;
    this.loc = LOCATIONS[offer.locationId];
    this.kind = offer.locationId;
    this.seed = offer.seed;
    this.noise = new Noise2D(offer.seed);
    this.noise2 = new Noise2D(offer.seed + 77);
    const rng = new RNG(offer.seed ^ 0x5eed);
    this.rng = rng;
    this.waterLevel = this.kind === 'harbour' ? -1.3 : this.kind === 'beach' ? -0.15 : -0.45;

    // Water body parameters
    if (this.kind === 'forest') {
      this.lake = { x: rng.range(-10, 10), z: rng.range(-56, -50), r: rng.range(31, 35) };
    } else if (this.kind === 'beach') {
      this.coastZ = -17 - rng.range(0, 3);
      this.coastTilt = rng.range(-0.08, 0.08);
    } else {
      this.quayZ = -21;
      this.quayTilt = rng.range(-0.04, 0.04);
    }

    // nature is always scattered around the starting plot, so every save regenerates the same trees
    this.plotLevel = 0;
    this.buildPlot();
    this.spawn = { x: rng.range(-8, 8), z: 84 };
    this.buildArrival();
    this.scatter();
    for (let L = 1; L <= plotLevel; L++) this.growPlot(L);
  }

  // A bigger plot swallows the forest edge: those trees become yours (and can be cleared).
  growPlot(level) {
    this.plotLevel = level;
    this.buildPlot();
    this.buildArrival();
    const keep = [];
    let n = 0;
    for (const t of this.trees) {
      if (this.nearArrival(t.x, t.z, 2.8)) continue;
      if (this.inPlot(t.x, t.z)) {
        if (this.plotEdgeDist(t.x, t.z) > 1.2 && Math.hypot(t.x - this.entry.x, t.z - this.entry.z) > 6) this.plotTrees.push({ ...t, id: `e${level}_${n++}` });
        continue;
      }
      keep.push(t);
    }
    this.trees = keep;
    this.props = this.props.filter(p => !this.nearArrival(p.x, p.z, 1.6));
  }

  get plotRadius() { return 23.5 + this.plotLevel * 5.5; }

  buildPlot() {
    const R = this.plotRadius;
    const pts = [];
    const n = 56;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const wob = this.noise.fbm(Math.cos(a) * 0.9 + 3.1, Math.sin(a) * 0.9 - 1.7, 2);
      // a little longer east-west, so the plot reads as a landscape on screen
      const r = R * (1 + 0.13 * wob) * (1 + 0.12 * Math.abs(Math.cos(a)));
      pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.92 + 1.5]);
    }
    this.plot = chaikin([...pts, pts[0]], 1).slice(0, -1);
  }

  inPlot(x, z) { return pointInPolygon(x, z, this.plot); }
  plotEdgeDist(x, z) { return distToPolygonEdge(x, z, this.plot); }

  // Signed distance-ish to water: negative inside the water body.
  waterDist(x, z) {
    if (this.kind === 'forest') {
      const L = this.lake;
      const a = Math.atan2(z - L.z, x - L.x);
      const r = L.r + 5 * this.noise2.fbm(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 2);
      return Math.hypot(x - L.x, z - L.z) - r;
    }
    if (this.kind === 'beach') {
      const shore = this.coastZ + this.coastTilt * x + 3.5 * this.noise2.fbm(x / 28, 0.5, 2);
      return z - shore;
    }
    const quay = this.quayZ + this.quayTilt * x;
    return z - quay;
  }

  height(x, z) {
    const n = this.noise;
    const r = Math.hypot(x, z);
    const plotMask = 1 - smoothstep(this.plotRadius - 2, this.plotRadius + 10, r);
    let h;
    if (this.kind === 'forest') {
      const hills = (n.fbm(x / 55, z / 55, 3) * 0.5 + 0.5) * 2.6 * smoothstep(this.plotRadius, this.plotRadius + 30, r) + smoothstep(45, 100, r) * (2.5 + 2 * n.fbm(x / 30 + 9, z / 30, 2));
      h = lerp(hills, 0.08 * n.noise(x / 9, z / 9), plotMask);
      h *= smoothstep(2.5, 9, this.trailDist(x, z)) * 0.85 + 0.15;
      const wd = this.waterDist(x, z);
      const shore = smoothstep(3.5, -6, wd);
      h = lerp(h, -2.6, shore);
      // a soft beach lip right at the shore
      h += 0.25 * smoothstep(2.5, 0, Math.abs(wd - 0.5)) * (1 - plotMask * 0.5);
    } else if (this.kind === 'beach') {
      const wd = this.waterDist(x, z);
      const inland = Math.max(0, wd);
      const dunes = smoothstep(18, 40, inland) * (1.6 + 1.8 * n.fbm(x / 22, z / 16, 3)) + smoothstep(55, 95, r) * 2;
      const flat = 0.12 + 0.012 * inland;
      h = lerp(dunes + flat, flat + 0.06 * n.noise(x / 8, z / 8), plotMask);
      h = lerp(flat, h, smoothstep(2.5, 9, this.trailDist(x, z)));
      if (wd < 0) h = flat + wd * 0.11; // seabed slopes away
      h = Math.min(h, wd < 6 ? flat + (wd - 1.2) * 0.12 : h);
    } else {
      const wd = this.waterDist(x, z);
      h = 0.02 * n.noise(x / 6, z / 6) + smoothstep(60, 105, r) * 1.5;
      if (wd < 0) h = -3.2;
      else if (wd < 0.6) h = lerp(-3.2, 0, wd / 0.6);
    }
    return h;
  }

  isWater(x, z, depth = 0.2) { return this.height(x, z) < this.waterLevel - depth; }

  // Ground height for things standing on land or floating on water.
  surface(x, z) { return Math.max(this.height(x, z), this.waterLevel); }

  buildArrival() {
    // A meandering approach from the edge of the world to the south side of the plot.
    const rng = new RNG(this.seed ^ 0xa441);
    const end = this.plotPointToward(0.15, 1); // south edge
    const start = this.spawn;
    const pts = [];
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = lerp(start.x, end[0], t) + Math.sin(t * Math.PI) * (6 + 4 * rng.next()) * Math.sin(t * 3.1 + this.seed % 7);
      const z = lerp(start.z, end[1] + 2, t);
      pts.push([x, z]);
    }
    this.arrival = chaikin(pts, 2);
    this.entry = { x: end[0], z: end[1] };
    // a coarse distance field to the trail, used to flatten the ground under it
    const G = 110, cell = 1;
    this.trail = new Float32Array(G * G).fill(99);
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const x = i * 2 - 110 + 1, z = j * 2 - 110 + 1;
        let d = 99;
        for (let k = 1; k < this.arrival.length; k++) {
          const a = this.arrival[k - 1], b = this.arrival[k];
          const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
          const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1);
          d = Math.min(d, Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz)));
        }
        this.trail[j * G + i] = d;
      }
    }
  }

  trailDist(x, z) {
    if (!this.trail) return 99;
    const i = Math.floor((x + 110) / 2), j = Math.floor((z + 110) / 2);
    if (i < 0 || j < 0 || i >= 110 || j >= 110) return 99;
    return this.trail[j * 110 + i];
  }

  // Point on the plot outline in direction (dx, dz) from the centre.
  plotPointToward(dx, dz) {
    const a = Math.atan2(dz, dx);
    let best = null, bestD = Infinity;
    for (const p of this.plot) {
      const d = Math.abs(Math.atan2(Math.sin(Math.atan2(p[1], p[0]) - a), Math.cos(Math.atan2(p[1], p[0]) - a)));
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  nearArrival(x, z, width = 2.2) {
    const A = this.arrival;
    for (let i = 1; i < A.length; i++) {
      const ax = A[i - 1][0], az = A[i - 1][1], bx = A[i][0], bz = A[i][1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
      if (Math.hypot(x - (ax + t * dx), z - (az + t * dz)) < width) return true;
    }
    return false;
  }

  // Scatter nature. Trees inside the plot are removable obstacles (they get ids).
  scatter() {
    const rng = new RNG(this.seed ^ 0x7eee);
    const n = this.noise2;
    const trees = [];
    const plotTrees = [];
    const props = [];
    const tufts = [];
    const flowers = [];
    const K = this.kind;
    const R = 95;
    const tryPoint = () => {
      const a = rng.next() * TAU, r = Math.sqrt(rng.next()) * R;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const clearOfWater = (x, z, pad = 1.5) => this.height(x, z) > this.waterLevel + 0.15 && this.waterDist(x, z) > pad;
    const R0 = this.plotRadius;

    if (K === 'forest') {
      for (let i = 0; i < 2200 && trees.length < 560; i++) {
        const [x, z] = tryPoint();
        const r = Math.hypot(x, z);
        if (r < R0 + 1.5 && this.inPlot(x, z)) continue;
        if (this.plotEdgeDist(x, z) < 1.4) continue;
        if (!clearOfWater(x, z, 2)) continue;
        if (this.nearArrival(x, z, 3.2)) continue;
        let dens = 0.55 + 0.45 * n.noise(x / 18, z / 18);
        // keep the usual camera side (south) more open so the plot stays visible
        if (z > R0 * 0.4 && z < R0 + 30 && Math.abs(x) < R0 + 25) dens *= 0.38;
        if (rng.next() > dens) continue;
        if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 9)) continue;
        const type = rng.weighted({ broad: 5, pine: 3, birch: 2 });
        trees.push({ x, z, type, s: rng.range(0.95, 1.45), rot: rng.next() * TAU });
      }
      for (let i = 0; i < 400 && plotTrees.length < 8; i++) {
        const [x, z] = tryPoint();
        if (!this.inPlot(x, z) || this.plotEdgeDist(x, z) < 3) continue;
        if (!clearOfWater(x, z, 4)) continue;
        if (Math.hypot(x - this.entry.x, z - this.entry.z) < 12) continue;
        if (Math.hypot(x, z) < 6) continue;
        if (plotTrees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 36)) continue;
        plotTrees.push({ x, z, type: rng.weighted({ broad: 3, pine: 2, birch: 3 }), s: rng.range(0.8, 1.15), rot: rng.next() * TAU });
      }
      for (let i = 0; i < 260; i++) {
        const [x, z] = tryPoint();
        if (this.inPlot(x, z) || !clearOfWater(x, z, 0.5) || this.nearArrival(x, z, 1.6)) continue;
        props.push({ type: rng.weighted({ fern: 6, bush: 4, rock: 2, log: 1, stump: 1, shroom: 3 }), x, z, s: rng.range(0.7, 1.3), rot: rng.next() * TAU });
      }
    } else if (K === 'beach') {
      for (let i = 0; i < 900 && trees.length < 70; i++) {
        const [x, z] = tryPoint();
        if (this.inPlot(x, z) || this.plotEdgeDist(x, z) < 2) continue;
        if (this.waterDist(x, z) < 22) continue;
        if (this.nearArrival(x, z, 3.5)) continue;
        if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 20)) continue;
        trees.push({ x, z, type: 'coastpine', s: rng.range(0.75, 1.15), rot: rng.next() * TAU });
      }
      for (let i = 0; i < 200 && plotTrees.length < 3; i++) {
        const [x, z] = tryPoint();
        if (!this.inPlot(x, z) || this.plotEdgeDist(x, z) < 3 || this.waterDist(x, z) < 12) continue;
        if (Math.hypot(x - this.entry.x, z - this.entry.z) < 12) continue;
        plotTrees.push({ x, z, type: 'coastpine', s: rng.range(0.7, 0.95), rot: rng.next() * TAU });
      }
      for (let i = 0; i < 220; i++) {
        const [x, z] = tryPoint();
        if (this.inPlot(x, z) || this.waterDist(x, z) < 1 || this.nearArrival(x, z, 1.8)) continue;
        props.push({ type: rng.weighted({ rosebush: 4, driftwood: 1, rock: 2, shell: 2 }), x, z, s: rng.range(0.7, 1.2), rot: rng.next() * TAU });
      }
      // a row of colourful beach huts east of the plot
      const huts = [];
      const hutColors = ['#e8b84a', '#d9694f', '#5b8fb5', '#f2ede1', '#7fb59a', '#e58fa0'];
      for (let i = 0; i < 9; i++) {
        const x = R0 + 26 + i * 3.6;
        const z = this.coastZ + this.coastTilt * x + 9 + rng.range(-0.4, 0.4);
        huts.push({ x, z, color: hutColors[i % hutColors.length], rot: Math.PI + rng.range(-0.05, 0.05) });
      }
      this.huts = huts;
    } else {
      // harbour: street trees along the arrival street, a few park trees
      for (let i = 0; i < this.arrival.length; i += 3) {
        const p = this.arrival[i];
        if (Math.hypot(p[0], p[1]) < R0 + 4) continue;
        for (const side of [-1, 1]) {
          const x = p[0] + side * 5.2, z = p[1];
          if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 30)) continue;
          trees.push({ x, z, type: 'linden', s: rng.range(0.85, 1.1), rot: rng.next() * TAU });
        }
      }
      for (let i = 0; i < 600 && trees.length < 60; i++) {
        const [x, z] = tryPoint();
        if (this.inPlot(x, z) || this.plotEdgeDist(x, z) < 2 || this.waterDist(x, z) < 3) continue;
        if (Math.abs(x) > 36 || this.nearArrival(x, z, 5)) continue;
        if (trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 25)) continue;
        trees.push({ x, z, type: 'linden', s: rng.range(0.8, 1.2), rot: rng.next() * TAU });
      }
      for (let i = 0; i < 200 && plotTrees.length < 5; i++) {
        const [x, z] = tryPoint();
        if (!this.inPlot(x, z) || this.plotEdgeDist(x, z) < 3 || this.waterDist(x, z) < 6) continue;
        if (Math.hypot(x - this.entry.x, z - this.entry.z) < 12) continue;
        if (plotTrees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 49)) continue;
        plotTrees.push({ x, z, type: 'linden', s: rng.range(0.75, 1), rot: rng.next() * TAU });
      }
      // warehouses on both sides of the yard, a crane and moored boats
      const wh = [];
      const colors = ['#d8a24a', '#b85a44', '#5d7fa3', '#e7dcc4', '#8a9a6a', '#c9734d', '#e0c48a'];
      let x = -R0 - 29;
      for (let i = 0; i < 7; i++) {
        const w = rng.range(7, 10);
        wh.push({ x: x - w / 2, z: -8 + rng.range(-1, 1), w, d: rng.range(9, 13), h: rng.range(7, 12), color: colors[i % colors.length], roof: rng.pick(['gable', 'gable', 'flat']), rot: Math.PI / 2 });
        x -= w + 0.4;
        if (x < -95) break;
      }
      x = R0 + 30;
      for (let i = 0; i < 5; i++) {
        const w = rng.range(8, 11);
        wh.push({ x: x + w / 2, z: -6 + rng.range(-1, 1), w, d: rng.range(9, 12), h: rng.range(8, 13), color: colors[(i + 3) % colors.length], roof: rng.pick(['gable', 'flat']), rot: -Math.PI / 2 });
        x += w + 0.4;
      }
      this.warehouses = wh;
      this.crane = { x: R0 + 25, z: this.quayZ + this.quayTilt * (R0 + 25) + 2.5 };
      this.boats = [];
      for (let i = 0; i < 6; i++) {
        const bx = -70 + i * 26 + rng.range(-4, 4);
        if (Math.abs(bx) < R0 + 24) continue;
        this.boats.push({ x: bx, z: this.quayZ + this.quayTilt * bx - rng.range(3.5, 5), rot: rng.range(-0.08, 0.08), color: rng.pick(['#d9694f', '#5b8fb5', '#f2ede1', '#3f5f4a', '#e8b84a']), len: rng.range(6, 10) });
      }
      for (let i = 0; i < 120; i++) {
        const [px, pz] = tryPoint();
        if (this.inPlot(px, pz) || this.waterDist(px, pz) < 2 || this.nearArrival(px, pz, 4)) continue;
        if (Math.abs(px) > 40) continue;
        props.push({ type: rng.weighted({ bush: 3, bollard: 0, crate: 1, rock: 1 }), x: px, z: pz, s: rng.range(0.7, 1.2), rot: rng.next() * TAU });
      }
    }

    // Grass tufts and flowers everywhere it is green.
    const tuftCount = K === 'beach' ? 3400 : K === 'harbour' ? 2600 : 5200;
    for (let i = 0; i < tuftCount * 2 && tufts.length < tuftCount; i++) {
      const a = rng.next() * TAU, r = Math.pow(rng.next(), 0.75) * 70;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!clearOfWater(x, z, K === 'beach' ? 7 : 0.6)) continue;
      if (this.nearArrival(x, z, 1.4)) continue;
      if (K === 'harbour' && !this.inPlot(x, z) && Math.abs(x) > 30) continue;
      if (K === 'beach' && this.waterDist(x, z) < 12 && rng.next() < 0.75) continue;
      tufts.push({ x, z, s: rng.range(0.6, 1.25), rot: rng.next() * TAU, c: rng.next() });
    }
    const flowerCount = K === 'beach' ? 160 : 420;
    for (let i = 0; i < flowerCount * 2 && flowers.length < flowerCount; i++) {
      const a = rng.next() * TAU, r = Math.pow(rng.next(), 0.7) * 60;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (!clearOfWater(x, z, 2) || this.nearArrival(x, z, 1.4)) continue;
      flowers.push({ x, z, s: rng.range(0.7, 1.2), c: rng.int(0, 4) });
    }

    this.trees = trees;
    this.plotTrees = plotTrees.map((t, i) => ({ ...t, id: 't' + i }));
    this.props = props;
    this.tufts = tufts;
    this.flowers = flowers;
  }
}
