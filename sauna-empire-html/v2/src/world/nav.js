// Walkable grid over the plot, A* for guests and the organic path network that
// grows between buildings automatically.
import { BUILDINGS } from '../data/buildings.js';
import { corners, pointInOBB, doorPoint, toWorld } from './placement.js';
import { simplify, chaikin } from '../core/util.js';

const CELL = 0.6;
const HALF = 60;
const N = Math.ceil((HALF * 2) / CELL);
const BLOCK = 0, GRASS = 1, PATH = 2, NEAR = 3, BRIDGE = 4;

class Heap {
  constructor(cap) { this.ids = new Int32Array(cap); this.f = new Float32Array(cap); this.n = 0; }
  clear() { this.n = 0; }
  push(id, f) {
    let i = this.n++;
    if (i >= this.ids.length) { const ni = new Int32Array(this.ids.length * 2); ni.set(this.ids); this.ids = ni; const nf = new Float32Array(this.f.length * 2); nf.set(this.f); this.f = nf; }
    const ids = this.ids, fs = this.f;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fs[p] <= f) break;
      ids[i] = ids[p]; fs[i] = fs[p]; i = p;
    }
    ids[i] = id; fs[i] = f;
  }
  pop() {
    const ids = this.ids, fs = this.f;
    const top = ids[0];
    const n = --this.n;
    if (n > 0) {
      const id = ids[n], f = fs[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && fs[c + 1] < fs[c]) c++;
        if (fs[c] >= f) break;
        ids[i] = ids[c]; fs[i] = fs[c]; i = c;
      }
      ids[i] = id; fs[i] = f;
    }
    return top;
  }
}

export class Nav {
  constructor(site) {
    this.site = site;
    this.N = N;
    this.cell = CELL;
    this.type = new Uint8Array(N * N);
    this.g = new Float32Array(N * N);
    this.parent = new Int32Array(N * N);
    this.stamp = new Uint32Array(N * N);
    this.closed = new Uint32Array(N * N);
    this.gen = 1;
    this.heap = new Heap(4096);
    this.branches = []; // rendered path polylines
    this.bridges = [];
  }

  idx(x, z) {
    const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL);
    if (i < 0 || j < 0 || i >= N || j >= N) return -1;
    return j * N + i;
  }
  center(id) { return [(id % N) * CELL - HALF + CELL / 2, Math.floor(id / N) * CELL - HALF + CELL / 2]; }

  // Rebuild the walkable grid and the path network from the current layout.
  rebuild(buildings, trees) {
    const site = this.site, type = this.type, wl = site.waterLevel;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const x = i * CELL - HALF + CELL / 2, z = j * CELL - HALF + CELL / 2;
        let t = BLOCK;
        if ((site.inPlot(x, z) || site.plotEdgeDist(x, z) < 1.2) && site.height(x, z) > wl + 0.08) t = GRASS;
        type[j * N + i] = t;
      }
    }
    // entrance gap: make sure the plot edge near the arrival is open
    this.stampDisc(site.entry.x, site.entry.z, 2.2, GRASS, true);
    // trees
    for (const tr of trees) this.stampDisc(tr.x, tr.z, 0.75, BLOCK);
    // building footprints (and a soft "near" ring around them)
    this.bridges = [];
    for (const b of buildings) {
      const def = BUILDINGS[b.type];
      const c = corners(def, b.x, b.z, b.rot, def.kind === 'decor' ? 0.05 : 0.15);
      const cNear = corners(def, b.x, b.z, b.rot, 0.9);
      this.stampPoly(cNear, NEAR, true);
      this.stampPoly(c, BLOCK);
      if (b.access) {
        // floating sauna gangway
        const [dx, dz] = doorPoint(def, b.x, b.z, b.rot);
        this.bridges.push([[b.access.x, b.access.z], [dx, dz]]);
      }
    }
    // keep each door cell open
    for (const b of buildings) {
      const def = BUILDINGS[b.type];
      if (def.kind === 'decor') continue;
      const [dx, dz] = b.access ? [b.access.x, b.access.z] : doorPoint(def, b.x, b.z, b.rot);
      this.stampDisc(dx, dz, 0.5, GRASS, true);
    }
    this.buildNetwork(buildings);
  }

  stampDisc(x, z, r, t, onlyIfInside = false) {
    const i0 = Math.floor((x - r + HALF) / CELL), i1 = Math.floor((x + r + HALF) / CELL);
    const j0 = Math.floor((z - r + HALF) / CELL), j1 = Math.floor((z + r + HALF) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const cx = i * CELL - HALF + CELL / 2, cz = j * CELL - HALF + CELL / 2;
        if ((cx - x) ** 2 + (cz - z) ** 2 > r * r) continue;
        if (onlyIfInside && this.site.height(cx, cz) < this.site.waterLevel + 0.05) continue;
        this.type[j * N + i] = t;
      }
    }
  }

  stampPoly(c, t, onlyGrass = false) {
    let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
    for (const p of c) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
    const i0 = Math.max(0, Math.floor((minx + HALF) / CELL)), i1 = Math.min(N - 1, Math.floor((maxx + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((minz + HALF) / CELL)), j1 = Math.min(N - 1, Math.floor((maxz + HALF) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cx = i * CELL - HALF + CELL / 2, cz = j * CELL - HALF + CELL / 2;
        if (!pointInOBB(cx, cz, c)) continue;
        const k = j * N + i;
        if (onlyGrass && this.type[k] !== GRASS) continue;
        this.type[k] = t;
      }
    }
  }

  walkable(id) { return id >= 0 && this.type[id] !== BLOCK; }

  nearestWalkable(x, z, maxR = 6) {
    let id = this.idx(x, z);
    if (this.walkable(id)) return id;
    const ci = Math.floor((x + HALF) / CELL), cj = Math.floor((z + HALF) / CELL);
    for (let r = 1; r <= maxR / CELL; r++) {
      let best = -1, bestD = Infinity;
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          const k = j * N + i;
          if (!this.walkable(k)) continue;
          const d = di * di + dj * dj;
          if (d < bestD) { bestD = d; best = k; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** A* between two world points. costs: {grass, path, near}. Returns cell ids or null. */
  search(ax, az, bx, bz, costs = { grass: 1.9, path: 1, near: 2.6 }, stopAtPath = false) {
    const start = this.nearestWalkable(ax, az), goal = this.nearestWalkable(bx, bz);
    if (start < 0 || goal < 0) return null;
    const gen = ++this.gen;
    const { g, parent, stamp, closed, type, heap } = this;
    const gx = goal % N, gz = Math.floor(goal / N);
    const minCost = Math.min(costs.path, costs.grass);
    const h = k => {
      const dx = Math.abs((k % N) - gx), dz = Math.abs(Math.floor(k / N) - gz);
      return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * minCost;
    };
    heap.clear();
    g[start] = 0; stamp[start] = gen; parent[start] = -1;
    heap.push(start, h(start));
    const costOf = t => (t === PATH || t === BRIDGE ? costs.path : t === NEAR ? costs.near : costs.grass);
    let iter = 0;
    while (heap.n) {
      const cur = heap.pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === goal || (stopAtPath && cur !== start && type[cur] === PATH)) return this.trace(cur);
      if (++iter > 60000) break;
      const ci = cur % N, cj = Math.floor(cur / N);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= N || j >= N) continue;
          const k = j * N + i;
          const t = type[k];
          if (t === BLOCK || closed[k] === gen) continue;
          if (di && dj && (type[cj * N + i] === BLOCK || type[j * N + ci] === BLOCK)) continue;
          const step = (di && dj ? 1.4142 : 1) * costOf(t);
          const ng = g[cur] + step;
          if (stamp[k] !== gen || ng < g[k]) {
            stamp[k] = gen; g[k] = ng; parent[k] = cur;
            heap.push(k, ng + h(k));
          }
        }
      }
    }
    return null;
  }

  trace(end) {
    const out = [];
    for (let k = end; k >= 0; k = this.parent[k]) {
      out.push(k);
      if (this.stamp[k] !== this.gen) break;
    }
    return out.reverse();
  }

  /** World-space route for walkers, smoothed. Returns [[x,z],...] or null. */
  route(ax, az, bx, bz) {
    const cells = this.search(ax, az, bx, bz);
    if (!cells) return null;
    let pts = cells.map(k => this.center(k));
    pts[0] = [ax, az];
    pts.push([bx, bz]);
    pts = simplify(pts, 0.35);
    return chaikin(pts, 2);
  }

  reachable(ax, az, bx, bz) {
    return !!this.search(ax, az, bx, bz, { grass: 1, path: 1, near: 1 });
  }

  buildNetwork(buildings) {
    const site = this.site;
    this.branches = [];
    const reception = buildings.find(b => b.type === 'reception');
    if (!reception) return;
    const rdef = BUILDINGS.reception;
    const [rx, rz] = doorPoint(rdef, reception.x, reception.z, reception.rot);
    // trunk: entrance -> reception
    const trunk = this.search(site.entry.x, site.entry.z, rx, rz, { grass: 1, path: 0.4, near: 1.8 });
    if (trunk) this.addBranch(trunk, [[site.entry.x, site.entry.z]], [[rx, rz]]);
    const doors = [];
    for (const b of buildings) {
      const def = BUILDINGS[b.type];
      if (def.kind === 'decor' || b.type === 'reception') continue;
      const p = b.access ? [b.access.x, b.access.z] : doorPoint(def, b.x, b.z, b.rot);
      doors.push({ b, p, d: Math.hypot(p[0] - rx, p[1] - rz) });
    }
    doors.sort((a, b) => a.d - b.d);
    for (const { p } of doors) {
      const cells = this.search(p[0], p[1], rx, rz, { grass: 1, path: 0.35, near: 1.7 }, true);
      if (cells) this.addBranch(cells, [p], null);
    }
    for (const br of this.bridges) {
      this.branches.push({ pts: br, bridge: true });
    }
  }

  addBranch(cells, head, tail) {
    for (const k of cells) {
      const [x, z] = this.center(k);
      // widen the walkable path a little
      this.stampPath(x, z);
    }
    let pts = cells.map(k => this.center(k));
    if (head) pts = [...head, ...pts.slice(1)];
    if (tail) pts = [...pts.slice(0, -1), ...tail];
    pts = simplify(pts, 0.5);
    pts = chaikin(pts, 3);
    if (pts.length >= 2) this.branches.push({ pts });
  }

  stampPath(x, z) {
    const r = 0.75;
    const i0 = Math.floor((x - r + HALF) / CELL), i1 = Math.floor((x + r + HALF) / CELL);
    const j0 = Math.floor((z - r + HALF) / CELL), j1 = Math.floor((z + r + HALF) / CELL);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) {
      for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const k = j * N + i;
        if (this.type[k] === GRASS || this.type[k] === NEAR) this.type[k] = PATH;
      }
    }
  }

  isPath(x, z) { const k = this.idx(x, z); return k >= 0 && this.type[k] === PATH; }
}

export { toWorld };
