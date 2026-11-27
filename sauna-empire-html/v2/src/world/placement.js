// Free, organic placement: oriented footprints, overlap tests and site rules.
import { BUILDINGS } from '../data/buildings.js';

export function toWorld(lx, lz, x, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

export function toLocal(wx, wz, x, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const dx = wx - x, dz = wz - z;
  return [dx * c - dz * s, dx * s + dz * c];
}

export function corners(def, x, z, rot, margin = 0) {
  const hw = def.fp[0] / 2 + margin, hd = def.fp[1] / 2 + margin;
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => toWorld(lx, lz, x, z, rot));
}

export function doorPoint(def, x, z, rot) {
  const d = def.door || [0, def.fp[1] / 2 + 0.8];
  return toWorld(d[0], d[1], x, z, rot);
}

function axes(c) {
  return [[c[1][0] - c[0][0], c[1][1] - c[0][1]], [c[3][0] - c[0][0], c[3][1] - c[0][1]]];
}

export function obbOverlap(a, b) {
  for (const ax of [...axes(a), ...axes(b)]) {
    const len = Math.hypot(ax[0], ax[1]) || 1;
    const nx = ax[0] / len, nz = ax[1] / len;
    let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
    for (const p of a) { const d = p[0] * nx + p[1] * nz; amin = Math.min(amin, d); amax = Math.max(amax, d); }
    for (const p of b) { const d = p[0] * nx + p[1] * nz; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
    if (amax < bmin || bmax < amin) return false;
  }
  return true;
}

export function pointInOBB(px, pz, c) {
  // c: 4 corners in order
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    if ((b[0] - a[0]) * (pz - a[1]) - (b[1] - a[1]) * (px - a[0]) < 0) return false;
  }
  return true;
}

export function circleOBB(cx, cz, r, x, z, rot, def, margin = 0) {
  const [lx, lz] = toLocal(cx, cz, x, z, rot);
  const hw = def.fp[0] / 2 + margin, hd = def.fp[1] / 2 + margin;
  const qx = Math.max(-hw, Math.min(hw, lx)), qz = Math.max(-hd, Math.min(hd, lz));
  return Math.hypot(lx - qx, lz - qz) < r;
}

// Where a floating sauna's gangway reaches land.
export function gangwayAccess(site, def, x, z, rot) {
  const [dx, dz] = doorPoint(def, x, z, rot);
  // walk outwards from the door in its facing direction, then toward the plot centre
  const fx = Math.sin(rot), fz = Math.cos(rot);
  const tries = [[fx, fz], [-dx, -dz]];
  for (const [ux, uz] of tries) {
    const L = Math.hypot(ux, uz) || 1;
    for (let d = 0.5; d <= 10; d += 0.5) {
      const px = dx + (ux / L) * d, pz = dz + (uz / L) * d;
      if (site.inPlot(px, pz) && site.height(px, pz) > site.waterLevel + 0.12) return { x: px, z: pz, from: [dx, dz] };
    }
  }
  return null;
}

/**
 * Checks if a building can stand here. Returns { ok, reason, access }.
 * others: [{id, type, x, z, rot}] existing buildings. trees: [{x, z}] plot trees still standing.
 */
export function validate(site, type, x, z, rot, others, trees, ignoreId = null) {
  const def = BUILDINGS[type];
  const cs = corners(def, x, z, rot, 0.05);
  const wl = site.waterLevel;
  let access = null;

  if (def.place === 'land') {
    for (const [cx, cz] of [...cs, [x, z]]) {
      if (!site.inPlot(cx, cz)) return { ok: false, reason: 'Keep it inside your plot.' };
      if (site.height(cx, cz) < wl + 0.1) return { ok: false, reason: 'That spot is in the water.' };
    }
  } else if (def.place === 'water') {
    for (const [cx, cz] of [...cs, [x, z]]) {
      if (site.height(cx, cz) > wl - 0.6) return { ok: false, reason: 'A floating sauna needs deeper water.' };
    }
    if (!site.inPlot(x, z) && site.plotEdgeDist(x, z) > 11) return { ok: false, reason: 'Keep it close to your plot.' };
    access = gangwayAccess(site, def, x, z, rot);
    if (!access) return { ok: false, reason: 'Turn the door toward the shore, and stay close to land.' };
  } else if (def.place === 'shore') {
    const [dx, dz] = doorPoint(def, x, z, rot);
    const [jx, jz] = toWorld(def.jumpFrom.x, def.jumpFrom.z, x, z, rot);
    if (!site.inPlot(dx, dz) || site.height(dx, dz) < wl + 0.1) return { ok: false, reason: 'The jetty must start on your land.' };
    if (site.height(jx, jz) > wl - 0.5) return { ok: false, reason: 'Point the jetty out into deeper water.' };
  }

  for (const o of others) {
    if (o.id === ignoreId) continue;
    const od = BUILDINGS[o.type];
    const pad = def.kind === 'decor' || od.kind === 'decor' ? 0.15 : 0.7;
    if (obbOverlap(cs, corners(od, o.x, o.z, o.rot, pad))) return { ok: false, reason: `Too close to the ${od.name}.` };
    // keep doors free
    if (od.kind !== 'decor') {
      const [ox, oz] = doorPoint(od, o.x, o.z, o.rot);
      if (pointInOBB(ox, oz, corners(def, x, z, rot, 0.6))) return { ok: false, reason: `That blocks the door of the ${od.name}.` };
    }
  }
  if (def.kind !== 'decor') {
    const [dx, dz] = doorPoint(def, x, z, rot);
    for (const o of others) {
      if (o.id === ignoreId) continue;
      if (pointInOBB(dx, dz, corners(BUILDINGS[o.type], o.x, o.z, o.rot, 0.5))) return { ok: false, reason: 'The door would face straight into something.' };
    }
  }
  for (const t of trees) {
    if (circleOBB(t.x, t.z, 0.9, x, z, rot, def)) return { ok: false, reason: 'A tree is in the way. Tap it to clear it.', tree: t.id };
  }
  if (def.kind !== 'decor' && Math.hypot(x - site.entry.x, z - site.entry.z) < Math.max(def.fp[0], def.fp[1]) / 2 + 1.6) {
    return { ok: false, reason: 'Keep the entrance path clear.' };
  }
  return { ok: true, access };
}
