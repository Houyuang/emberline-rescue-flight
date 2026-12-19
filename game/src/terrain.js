// terrain.js — the Emberline valley: one height function every other
// system trusts, plus the fixed landmarks the route is built around.
// World units are metres. x runs east, z runs north, y is up.

export const VALLEY = {
  startStrip: { x: 0, z: -420, heading: 0, length: 980, width: 40 },
  farStrip: { x: 120, z: 10400, heading: 0.06, length: 1040, width: 42 },
  lake: { x: -1150, z: 4300, radiusX: 780, radiusZ: 1250, level: 14 },
  camp: { x: -640, z: 5650 },
  fireTower: { x: 880, z: 7900 },
  village: { x: 520, z: 3300 },
};

const PEAKS = [
  [-2600, 900, 980, 1500], [2400, 1600, 1120, 1700], [-2900, 3400, 1240, 1800],
  [2750, 4200, 980, 1500], [-2400, 6200, 1080, 1600], [2600, 7000, 1300, 1900],
  [-2750, 9200, 1160, 1700], [2450, 10100, 1040, 1550], [-1500, 11800, 900, 1500],
  [1700, 12100, 1180, 1800], [0, 13600, 1250, 2100], [-3300, -600, 860, 1400],
  [3200, -900, 940, 1500],
];

function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.0016 + z * 0.0009) * 46 +
    Math.sin(x * 0.0041 - z * 0.0027) * 22 +
    Math.sin((x + z) * 0.009) * 7
  );
}

function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Distance from a point to a runway centreline segment, for flattening.
function stripDistance(x, z, strip) {
  const dx = Math.sin(strip.heading);
  const dz = Math.cos(strip.heading);
  const relX = x - strip.x;
  const relZ = z - strip.z;
  const along = Math.min(strip.length / 2, Math.max(-strip.length / 2, relX * dx + relZ * dz));
  const px = strip.x + dx * along;
  const pz = strip.z + dz * along;
  return Math.hypot(x - px, z - pz);
}

export function groundHeight(x, z) {
  // Valley floor rises gently as the route runs north.
  const floor = 26 + Math.max(0, z) * 0.0045;
  let h = floor + ridgeNoise(x, z) * 0.3;
  // Walls climb away from the centreline; the bend keeps it from reading
  // as a straight trench. The corridor itself stays flyable meadow.
  const bend = Math.sin(z * 0.00035) * 420;
  const offAxis = Math.abs(x - bend);
  h += Math.pow(Math.max(0, offAxis - 720) / 1150, 1.8) * 430;
  for (const [px, pz, peak, spread] of PEAKS) {
    const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    const reach = spread * 0.6;
    h += peak * Math.exp(-d2 / (reach * reach));
  }
  if (offAxis < 640) {
    const t = smoothstep(640, 260, offAxis);
    h = h * (1 - t) + (floor + ridgeNoise(x, z) * 0.16) * t;
  }
  // Landmark benches: the camp, village and fire tower sit on ground a
  // pilot can actually reach, ringed by the higher shoulders.
  const benches = [
    [VALLEY.camp.x, VALLEY.camp.z, 168, 560],
    [VALLEY.village.x, VALLEY.village.z, 118, 620],
    [VALLEY.fireTower.x, VALLEY.fireTower.z, 318, 520],
  ];
  for (const [bx, bz, benchH, radius] of benches) {
    const d = Math.hypot(x - bx, z - bz);
    if (d < radius) {
      const t = smoothstep(radius, radius * 0.38, d);
      h = h * (1 - t) + benchH * t;
    }
  }
  // The lake is a flat sheet of water in a shallow bowl.
  const lake = VALLEY.lake;
  const lakeD = Math.hypot((x - lake.x) / lake.radiusX, (z - lake.z) / lake.radiusZ);
  if (lakeD < 1.25) {
    const t = smoothstep(1.25, 0.72, lakeD);
    h = h * (1 - t) + (lake.level - 6) * t;
  }
  // Both strips sit on graded benches so a landing reads as a landing.
  for (const strip of [VALLEY.startStrip, VALLEY.farStrip]) {
    const d = stripDistance(x, z, strip);
    if (d < 620) {
      const bench = strip === VALLEY.startStrip ? 30 : 92;
      const t = smoothstep(620, strip.width * 0.9, d);
      h = h * (1 - t) + bench * t;
    }
  }
  return h;
}

export function stripAt(x, z) {
  for (const strip of [VALLEY.startStrip, VALLEY.farStrip]) {
    if (stripDistance(x, z, strip) <= strip.width / 2) return strip;
  }
  return null;
}

export function overWater(x, z) {
  const lake = VALLEY.lake;
  return Math.hypot((x - lake.x) / lake.radiusX, (z - lake.z) / lake.radiusZ) < 0.94;
}

// Deterministic scatter: the same pines and cabins every sortie, placed
// by a hash so no asset files are needed.
export function hash01(n) {
  let v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function scatterNear(cx, cz, radius) {
  const trees = [];
  const cell = 150;
  const x0 = Math.floor((cx - radius) / cell);
  const x1 = Math.floor((cx + radius) / cell);
  const z0 = Math.floor((cz - radius) / cell);
  const z1 = Math.floor((cz + radius) / cell);
  for (let gx = x0; gx <= x1; gx++) {
    for (let gz = z0; gz <= z1; gz++) {
      const seed = gx * 374761 + gz * 668265;
      if (hash01(seed) > 0.62) continue;
      const x = gx * cell + hash01(seed + 1) * cell;
      const z = gz * cell + hash01(seed + 2) * cell;
      const h = groundHeight(x, z);
      if (h > 620 || overWater(x, z) || stripAt(x, z)) continue;
      trees.push({ x, z, h, size: 13 + hash01(seed + 3) * 15, tone: hash01(seed + 4) });
    }
  }
  return trees;
}

export function cabins() {
  const out = [];
  const { village, camp } = VALLEY;
  for (let i = 0; i < 16; i++) {
    const a = hash01(i * 17 + 3) * Math.PI * 2;
    const r = 60 + hash01(i * 23 + 5) * 300;
    const x = village.x + Math.cos(a) * r;
    const z = village.z + Math.sin(a) * r * 1.5;
    out.push({ x, z, h: groundHeight(x, z), rot: hash01(i * 31) * Math.PI, camp: false });
  }
  for (let i = 0; i < 5; i++) {
    const x = camp.x + (hash01(i * 41 + 7) - 0.5) * 170;
    const z = camp.z + (hash01(i * 43 + 9) - 0.5) * 170;
    out.push({ x, z, h: groundHeight(x, z), rot: hash01(i * 47) * Math.PI, camp: true });
  }
  return out;
}
