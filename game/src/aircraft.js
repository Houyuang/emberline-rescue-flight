// aircraft.js — the rescue plane itself, built from lofted sections and
// shaded polygons, plus the cockpit frame for the inside view.
// Local axes: x right, y up, z toward the nose. Metres throughout.

const RED = "#c8352a";
const RED_DARK = "#9c271e";
const CREAM = "#f3ead8";
const DARK = "#2b2f36";
const GLASS = "rgba(140,205,235,0.88)";

// Fuselage stations: [z, halfWidth, centreY, halfHeight]
const STATIONS = [
  [-5.4, 0.28, 0.55, 0.5],
  [-4.2, 0.62, 0.42, 0.78],
  [-2.2, 0.92, 0.28, 1.02],
  [0.2, 1.05, 0.18, 1.12],
  [2.2, 1.0, 0.12, 1.05],
  [3.9, 0.88, 0.05, 0.92],
  [5.1, 0.72, 0.0, 0.78],
  [5.9, 0.4, 0.0, 0.5],
];

function ringPoint(station, angle) {
  const [z, hw, cy, hh] = station;
  return [Math.cos(angle) * hw, cy + Math.sin(angle) * hh, z];
}

export function drawAircraft(ctx, project, plane, time) {
  const faces = [];
  const cosH = Math.cos(plane.heading), sinH = Math.sin(plane.heading);
  const cosP = Math.cos(plane.pitch), sinP = Math.sin(plane.pitch);
  const cosR = Math.cos(plane.roll), sinR = Math.sin(plane.roll);

  // Local -> world: roll about the nose axis, then pitch, then heading.
  const toWorld = ([lx, ly, lz]) => {
    const rx = lx * cosR - ly * sinR;
    const ry = lx * sinR + ly * cosR;
    const py = ry * cosP + lz * sinP;
    const pz = -ry * sinP + lz * cosP;
    return [
      plane.x + rx * cosH + pz * sinH,
      plane.y + py,
      plane.z - rx * sinH + pz * cosH,
    ];
  };
  const face = (points, color, opts = {}) => {
    const world = points.map(toWorld);
    const projected = world.map((w) => project(w[0], w[1], w[2]));
    if (projected.some((p) => !p)) return;
    const depth = projected.reduce((s, p) => s + p.depth, 0) / projected.length;
    faces.push({ projected, color, depth, ...opts });
  };

  // Fuselage loft, eight sides, cream belly and red spine.
  const SIDES = 8;
  for (let s = 0; s < STATIONS.length - 1; s++) {
    for (let i = 0; i < SIDES; i++) {
      const a0 = (i / SIDES) * Math.PI * 2;
      const a1 = ((i + 1) / SIDES) * Math.PI * 2;
      const midY = Math.sin((a0 + a1) / 2);
      const color = midY > 0.45 ? RED : midY < -0.45 ? CREAM : (s % 2 ? RED : RED_DARK);
      face([
        ringPoint(STATIONS[s], a0), ringPoint(STATIONS[s + 1], a0),
        ringPoint(STATIONS[s + 1], a1), ringPoint(STATIONS[s], a1),
      ], color);
    }
  }
  // Cream cheatline along both flanks.
  for (const side of [-1, 1]) {
    face([[side * 1.06, -0.12, -3.4], [side * 1.08, -0.12, 3.6],
      [side * 1.08, 0.22, 3.6], [side * 1.06, 0.22, -3.4]], CREAM);
  }

  // Main wing: high-mounted, tapered, slight dihedral, red tips.
  const wingY = 1.02;
  for (const side of [-1, 1]) {
    const root = side * 0.7;
    const tip = side * 6.1;
    const tipY = wingY + 0.55;
    // Top surface with a cream panel and rescue cross near the tip.
    face([[root, wingY, 1.75], [tip, tipY, 1.15], [tip, tipY, -0.55], [root, wingY, -0.75]], RED);
    face([[side * 3.6, wingY + 0.33, 1.32], [side * 5.5, tipY - 0.04, 1.08],
      [side * 5.5, tipY - 0.04, -0.42], [side * 3.6, wingY + 0.33, -0.6]], CREAM);
    const crossY = wingY + 0.42;
    face([[side * 4.32, crossY, 0.78], [side * 4.78, crossY, 0.72],
      [side * 4.78, crossY, -0.14], [side * 4.32, crossY, -0.08]], RED);
    face([[side * 4.02, crossY, 0.48], [side * 5.08, crossY, 0.42],
      [side * 5.08, crossY, 0.16], [side * 4.02, crossY, 0.22]], RED);
    // Underside and leading edge.
    face([[root, wingY - 0.16, 1.75], [root, wingY - 0.16, -0.75],
      [tip, tipY - 0.16, -0.55], [tip, tipY - 0.16, 1.15]], RED_DARK);
    face([[root, wingY, 1.75], [tip, tipY, 1.15],
      [tip, tipY - 0.16, 1.15], [root, wingY - 0.16, 1.75]], CREAM);
    // Wing strut down to the fuselage.
    face([[side * 2.7, wingY - 0.1, 0.9], [side * 2.85, wingY - 0.1, 0.55],
      [side * 0.95, -0.55, 1.5], [side * 0.8, -0.55, 1.85]], DARK);
    // Aileron hint at the trailing edge.
    face([[side * 3.4, wingY + 0.28, -0.62], [side * 5.9, tipY - 0.02, -0.52],
      [side * 5.9, tipY - 0.14, -0.9], [side * 3.4, wingY + 0.16, -1.0]], RED_DARK);
  }

  // Tail: fin, rudder flash, tailplane.
  face([[0, 0.7, -5.5], [0, 2.9, -5.15], [0, 2.75, -3.9], [0, 0.95, -3.7]], RED);
  face([[0.06, 1.9, -5.28], [0.06, 2.82, -5.05], [0.06, 2.7, -4.35], [0.06, 1.85, -4.5]], CREAM);
  face([[-0.06, 1.9, -5.28], [-0.06, 2.82, -5.05], [-0.06, 2.7, -4.35], [-0.06, 1.85, -4.5]], CREAM);
  for (const side of [-1, 1]) {
    face([[side * 0.25, 0.72, -4.35], [side * 2.5, 0.95, -4.7],
      [side * 2.5, 0.95, -5.65], [side * 0.25, 0.72, -5.7]], RED);
  }

  // Canopy glass with a centre pillar.
  face([[-0.78, 0.85, 0.4], [0.78, 0.85, 0.4], [0.66, 1.62, 1.7], [-0.66, 1.62, 1.7]], GLASS);
  face([[-0.66, 1.62, 1.7], [0.66, 1.62, 1.7], [0.8, 0.8, 3.1], [-0.8, 0.8, 3.1]], GLASS);
  face([[-0.07, 1.64, 1.68], [0.07, 1.64, 1.68], [0.07, 0.82, 3.08], [-0.07, 0.82, 3.08]], DARK);

  // Fixed gear with spats and wheels.
  for (const side of [-1, 1]) {
    face([[side * 0.75, -0.7, 2.0], [side * 1.35, -1.95, 2.25],
      [side * 1.5, -1.95, 1.7], [side * 0.9, -0.7, 1.45]], DARK);
    face([[side * 1.18, -2.35, 2.75], [side * 1.62, -2.35, 2.75],
      [side * 1.62, -1.55, 1.25], [side * 1.18, -1.55, 1.25]], RED);
  }
  face([[0, -0.35, -5.2], [0.16, -1.25, -5.45], [-0.16, -1.25, -5.45]], DARK);

  // Propeller: blurred disc plus two blades at the current angle.
  const propAngle = time * (6 + plane.throttle * 46);
  const disc = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    disc.push([Math.cos(a) * 1.85, Math.sin(a) * 1.85, 6.05]);
  }
  face(disc, "rgba(40,42,48,0.20)");
  for (const flip of [0, Math.PI]) {
    const a = propAngle + flip;
    const tipX = Math.cos(a) * 1.8;
    const tipY = Math.sin(a) * 1.8;
    const px = -Math.sin(a) * 0.13;
    const py = Math.cos(a) * 0.13;
    face([[px, py, 6.1], [tipX + px * 0.4, tipY + py * 0.4, 6.1],
      [tipX - px * 0.4, tipY - py * 0.4, 6.1], [-px, -py, 6.1]], "#33373f");
  }
  face([[0.34, 0.34, 5.95], [0.34, -0.34, 5.95], [-0.34, -0.34, 5.95], [-0.34, 0.34, 5.95]], CREAM);

  // Painter's sort, far faces first.
  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces) {
    ctx.beginPath();
    ctx.moveTo(f.projected[0].x, f.projected[0].y);
    for (let i = 1; i < f.projected.length; i++) ctx.lineTo(f.projected[i].x, f.projected[i].y);
    ctx.closePath();
    ctx.fillStyle = f.color;
    ctx.fill();
  }

  // Navigation lights: red left, green right, white tail. They blink
  // like they mean it.
  const blink = Math.sin(time * 5.2) > 0.25;
  const lights = [
    { at: [-6.1, 1.57, 0.3], color: "#ff4438" },
    { at: [6.1, 1.57, 0.3], color: "#38e07a" },
    { at: [0, 1.0, -5.6], color: "#ffffff" },
  ];
  for (const light of lights) {
    const w = toWorld(light.at);
    const p = project(w[0], w[1], w[2]);
    if (!p) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, blink ? 4.4 : 2.6, 0, Math.PI * 2);
    ctx.fillStyle = light.color;
    ctx.globalAlpha = blink ? 0.95 : 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// The inside view: cowling, spinning prop arc, canopy pillars and the
// top of the instrument coaming. Gauges themselves are drawn by hud.js.
export function drawCockpitFrame(ctx, W, H, plane, time) {
  // Cowling nose, low in the frame.
  const nose = ctx.createLinearGradient(0, H * 0.72, 0, H);
  nose.addColorStop(0, "#d8432f");
  nose.addColorStop(1, "#8f241a");
  ctx.beginPath();
  ctx.moveTo(W * 0.36, H);
  ctx.quadraticCurveTo(W * 0.4, H * 0.76, W * 0.47, H * 0.735);
  ctx.lineTo(W * 0.53, H * 0.735);
  ctx.quadraticCurveTo(W * 0.6, H * 0.76, W * 0.64, H);
  ctx.closePath();
  ctx.fillStyle = nose;
  ctx.fill();
  ctx.fillStyle = "rgba(243,234,216,0.9)";
  ctx.fillRect(W * 0.492, H * 0.742, W * 0.016, H * 0.2);

  // Propeller arc sweeping past the windscreen.
  const cx = W / 2;
  const cy = H * 0.71;
  const radius = H * 0.46;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(45,48,55,0.10)";
  ctx.lineWidth = 18;
  ctx.stroke();
  const a = time * (7 + plane.throttle * 40);
  ctx.strokeStyle = "rgba(40,42,48,0.18)";
  ctx.lineWidth = 5;
  for (const flip of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a + flip) * radius, cy + Math.sin(a + flip) * radius);
    ctx.stroke();
  }

  // Canopy pillars and header rail.
  ctx.fillStyle = "#23262d";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.055, 0); ctx.lineTo(W * 0.16, H); ctx.lineTo(0, H);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W * 0.945, 0); ctx.lineTo(W * 0.84, H); ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.045);
  ctx.fillRect(W * 0.497, 0, W * 0.006, H * 0.22);

  // Coaming lip above the panel.
  ctx.beginPath();
  ctx.moveTo(W * 0.1, H);
  ctx.quadraticCurveTo(W * 0.5, H * 0.8, W * 0.9, H);
  ctx.closePath();
  ctx.fillStyle = "#1d2026";
  ctx.fill();
}
