// Shared block geometry for buildings, plants, props and characters.
// Only exposed faces are emitted, so a solid shape does not contain hidden cubes.
import * as THREE from 'three';

const cache = new Map();
const faces = [
  [1, 0, 0, [[1,0,0],[1,1,0],[1,1,1],[1,0,1]]],
  [-1, 0, 0, [[0,0,1],[0,1,1],[0,1,0],[0,0,0]]],
  [0, 1, 0, [[0,1,1],[1,1,1],[1,1,0],[0,1,0]]],
  [0,-1, 0, [[0,0,0],[1,0,0],[1,0,1],[0,0,1]]],
  [0, 0, 1, [[1,0,1],[1,1,1],[0,1,1],[0,0,1]]],
  [0, 0,-1, [[0,0,0],[0,1,0],[1,1,0],[1,0,0]]],
];

export function voxelGeometry(kind, resolution = 5) {
  const key = `${kind}:${resolution}`;
  if (cache.has(key)) return cache.get(key);
  const n = Math.max(3, Math.min(9, resolution));
  const ny = kind === 'gable' ? 4 : n;
  const filled = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= n || y >= ny || z >= n) return false;
    const X = (x + 0.5) / n * 2 - 1;
    const Y = (y + 0.5) / ny * 2 - 1;
    const Z = (z + 0.5) / n * 2 - 1;
    if (kind === 'gable') return (y + 0.5) / ny <= 1 - Math.abs(X);
    if (kind === 'cone') return Math.hypot(X, Z) <= Math.max(0.14, (1 - Y) / 2);
    if (kind === 'cylinder' || kind === 'barrel') return Math.hypot(X, Z) <= 1;
    if (kind === 'torus') {
      const ring = Math.hypot(X, Y);
      return (ring - 0.72) ** 2 + Z ** 2 < 0.22 ** 2;
    }
    return X * X + Y * Y + Z * Z <= 1.12;
  };
  const positions = [];
  for (let y = 0; y < ny; y++) for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    if (!filled(x, y, z)) continue;
    for (const [dx, dy, dz, vertices] of faces) {
      if (filled(x + dx, y + dy, z + dz)) continue;
      const corners = vertices.map(([vx, vy, vz]) => [
        (x + vx) / n * 2 - 1,
        kind === 'gable' ? (y + vy) / ny : (y + vy) / ny * 2 - 1,
        (z + vz) / n * 2 - 1,
      ]);
      for (const i of [0,1,2,0,2,3]) positions.push(...corners[i]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  cache.set(key, geo);
  return geo;
}
