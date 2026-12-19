// scene.js — a small software 3D renderer on Canvas 2D. It projects a
// heightfield valley, the landmarks and the route furniture with a
// painter's sort; the aircraft and instruments live in their own files.

import { groundHeight, scatterNear, cabins, VALLEY, hash01 } from "./terrain.js";
import { drawAircraft, drawCockpitFrame } from "./aircraft.js";
import { clamp } from "./flight.js";

const SUN = normalize([0.62, 0.34, 0.45]);

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.W = canvas.width;
    this.H = canvas.height;
    this.focal = 760;
    this.camHeading = 0;
    this.camPitch = 0;
    this.cabins = cabins();
    this.clouds = [];
    for (let i = 0; i < 46; i++) {
      this.clouds.push({
        x: (hash01(i * 13 + 1) - 0.5) * 9000,
        y: 780 + hash01(i * 17 + 2) * 420,
        z: hash01(i * 19 + 3) * 14000 - 1200,
        size: 260 + hash01(i * 23 + 4) * 420,
      });
    }
  }

  // Build the camera basis for this frame and return a projector.
  camera(plane, mode, dt) {
    const targetH = plane.heading;
    let dh = targetH - this.camHeading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    const ease = mode === "cockpit" ? 1 : Math.min(1, dt * 4.5);
    this.camHeading += dh * ease;
    const targetP = mode === "cockpit" ? plane.pitch : plane.pitch * 0.72 - 0.13;
    this.camPitch += (targetP - this.camPitch) * Math.min(1, dt * 5);

    const h = this.camHeading;
    const p = this.camPitch;
    const fwd = [Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p)];
    let right = normalize(cross([0, 1, 0], fwd));
    let up = cross(fwd, right);
    // The camera rolls only part-way with the bank: the horizon tilts
    // enough to feel the turn, never enough to fight the pilot.
    const roll = plane.roll * (mode === "cockpit" ? 0.92 : 0.5);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const r2 = right.map((v, i) => v * cr + up[i] * sr);
    const u2 = up.map((v, i) => up[i] * cr - right[i] * sr);
    right = r2; up = u2;

    let cam;
    if (mode === "cockpit") {
      cam = [plane.x + fwd[0] * 1.2, plane.y + 1.7, plane.z + fwd[2] * 1.2];
    } else {
      const back = 24;
      cam = [
        plane.x - Math.sin(h) * back,
        plane.y + 5.2 - Math.sin(p) * back * 0.4,
        plane.z - Math.cos(h) * back,
      ];
      const floorY = groundHeight(cam[0], cam[2]) + 3;
      if (cam[1] < floorY) cam[1] = floorY;
    }
    this.camPos = cam;
    this.fwd = fwd; this.right = right; this.up = up;
    const { W, H, focal } = this;
    this.project = (x, y, z) => {
      const d = [x - cam[0], y - cam[1], z - cam[2]];
      const cz = dot(d, fwd);
      if (cz < 2.5) return null;
      return {
        x: W / 2 + (dot(d, right) / cz) * focal,
        y: H / 2 - (dot(d, up) / cz) * focal,
        depth: cz,
        scale: focal / cz,
      };
    };
    return cam;
  }

  poly(points, fill, stroke) {
    const ctx = this.ctx;
    const pts = points.map((p) => this.project(p[0], p[1], p[2]));
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  fog(color, depth) {
    const t = clamp((depth - 900) / 5200, 0, 0.86);
    return mix(color, [196, 205, 214], t);
  }

  drawSky(plane) {
    const ctx = this.ctx;
    const grad = ctx.createLinearGradient(0, 0, 0, this.H);
    grad.addColorStop(0, "#274a74");
    grad.addColorStop(0.42, "#6f9cc4");
    grad.addColorStop(0.68, "#d9b98c");
    grad.addColorStop(0.82, "#f4bd7d");
    grad.addColorStop(1, "#e8a56b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.W, this.H);
    // Dawn sun, low in the east, with a warm halo.
    const sunAt = this.project(
      this.camPos[0] + SUN[0] * 9000,
      this.camPos[1] + SUN[1] * 9000,
      this.camPos[2] + SUN[2] * 9000);
    if (sunAt) {
      const halo = ctx.createRadialGradient(sunAt.x, sunAt.y, 4, sunAt.x, sunAt.y, 340);
      halo.addColorStop(0, "rgba(255,236,190,0.95)");
      halo.addColorStop(0.18, "rgba(255,196,110,0.55)");
      halo.addColorStop(1, "rgba(255,170,80,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(sunAt.x - 340, sunAt.y - 340, 680, 680);
      ctx.beginPath();
      ctx.arc(sunAt.x, sunAt.y, 30, 0, Math.PI * 2);
      ctx.fillStyle = "#fff3d0";
      ctx.fill();
    }
    void plane;
  }

  drawTerrain() {
    const step = 240;
    const extent = 5280;
    const cx = Math.round(this.camPos[0] / step) * step;
    const cz = Math.round(this.camPos[2] / step) * step;
    const quads = [];
    for (let gx = -extent; gx < extent; gx += step) {
      for (let gz = -extent; gz < extent; gz += step) {
        const x = cx + gx;
        const z = cz + gz;
        const corners = [
          [x, groundHeight(x, z), z],
          [x + step, groundHeight(x + step, z), z],
          [x + step, groundHeight(x + step, z + step), z + step],
          [x, groundHeight(x, z + step), z + step],
        ];
        const mid = [
          x + step / 2,
          corners.reduce((s, c) => s + c[1], 0) / 4,
          z + step / 2,
        ];
        const d = [mid[0] - this.camPos[0], mid[1] - this.camPos[1], mid[2] - this.camPos[2]];
        const depth = dot(d, this.fwd);
        if (depth < -step) continue;
        quads.push({ corners, mid, depth });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);
    for (const q of quads) {
      const h = q.mid[1];
      const slope = Math.max(...q.corners.map((c) => c[1])) - Math.min(...q.corners.map((c) => c[1]));
      let base;
      if (h > 760) base = [238, 242, 246];                    // snowfields
      else if (h > 520 || slope > 150) base = [112, 104, 98]; // bare rock
      else if (h > 300) base = [74, 96, 66];                  // high pine
      else if (h > 120) base = [86, 118, 64];                 // forest
      else base = [116, 140, 74];                             // valley meadow
      // Sun shading from the quad normal gives the relief its modelling.
      const n = normalize(cross(
        [q.corners[1][0] - q.corners[0][0], q.corners[1][1] - q.corners[0][1], q.corners[1][2] - q.corners[0][2]],
        [q.corners[3][0] - q.corners[0][0], q.corners[3][1] - q.corners[0][1], q.corners[3][2] - q.corners[0][2]]));
      const lit = 0.72 + 0.45 * Math.max(0, dot(n, SUN));
      const shaded = base.map((v) => Math.min(255, v * lit));
      this.poly(q.corners, css(this.fog(shaded, q.depth)));
    }
  }

  drawLakeAndStrips(time) {
    const lake = VALLEY.lake;
    const rim = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      rim.push([lake.x + Math.cos(a) * lake.radiusX * 0.96, lake.level,
        lake.z + Math.sin(a) * lake.radiusZ * 0.96]);
    }
    this.poly(rim, "rgba(62,116,152,0.92)");
    // Sun glitter path on the water.
    const ctx = this.ctx;
    for (let i = 0; i < 26; i++) {
      const gx = lake.x + 180 + Math.sin(i * 7.3 + time * 0.7) * 150;
      const gz = lake.z - 800 + i * 64;
      const p = this.project(gx, lake.level + 0.4, gz);
      if (!p) continue;
      ctx.fillStyle = `rgba(255,214,150,${0.25 + 0.2 * Math.sin(time * 2 + i)})`;
      ctx.fillRect(p.x - p.scale * 14, p.y, p.scale * 28, Math.max(1, p.scale * 1.6));
    }
    for (const strip of [VALLEY.startStrip, VALLEY.farStrip]) {
      this.drawStrip(strip, time);
    }
  }

  drawStrip(strip, time) {
    const dx = Math.sin(strip.heading);
    const dz = Math.cos(strip.heading);
    const rx = dz;
    const rz = -dx;
    const halfL = strip.length / 2;
    const halfW = strip.width / 2;
    const y = groundHeight(strip.x, strip.z) + 0.6;
    const corner = (along, side) => [
      strip.x + dx * along + rx * side, y, strip.z + dz * along + rz * side];
    this.poly([corner(-halfL, -halfW), corner(halfL, -halfW),
      corner(halfL, halfW), corner(-halfL, halfW)], "#3c4148");
    // Threshold bars and centreline dashes.
    for (const end of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const a = end * (halfL - 26);
        this.poly([corner(a, i * 7 - 2.2), corner(a + end * 34, i * 7 - 2.2),
          corner(a + end * 34, i * 7 + 2.2), corner(a, i * 7 + 2.2)], "#e8e4d8");
      }
    }
    for (let a = -halfL + 90; a < halfL - 80; a += 76) {
      this.poly([corner(a, -1.1), corner(a + 38, -1.1), corner(a + 38, 1.1), corner(a, 1.1)],
        "rgba(240,236,220,0.9)");
    }
    // Edge lights, warm against the dawn.
    const ctx = this.ctx;
    for (let a = -halfL; a <= halfL; a += 92) {
      for (const side of [-halfW - 3, halfW + 3]) {
        const c = corner(a, side);
        const p = this.project(c[0], y + 1.2, c[2]);
        if (!p) continue;
        const tw = 0.65 + 0.35 * Math.sin(time * 3 + a * 0.05);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 1.1), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,190,90,${tw})`;
        ctx.fill();
      }
    }
  }

  drawObjects(plane, sortie, time) {
    const items = [];
    const push = (x, y, z, draw) => {
      const d = [x - this.camPos[0], y - this.camPos[1], z - this.camPos[2]];
      const depth = dot(d, this.fwd);
      if (depth > 4) items.push({ depth, draw });
    };

    for (const tree of scatterNear(plane.x, plane.z, 2300)) {
      push(tree.x, tree.h, tree.z, () => this.drawPine(tree));
    }
    for (const cabin of this.cabins) {
      push(cabin.x, cabin.h, cabin.z, () => this.drawCabin(cabin, time));
    }
    // Fire tower on its shoulder.
    const tower = VALLEY.fireTower;
    push(tower.x, groundHeight(tower.x, tower.z), tower.z, () => this.drawTower(time));
    // Camp: tents, a smoke column and the drop target ring.
    const camp = VALLEY.camp;
    push(camp.x, groundHeight(camp.x, camp.z), camp.z, () => this.drawCamp(time, sortie));
    // Route furniture for the active mission.
    const m = sortie.current;
    if (m && m.id === "ring") push(m.x, m.y, m.z, () => this.drawRing(m, time));
    if (plane.crate) {
      const c = plane.crate;
      push(c.x, c.y, c.z, () => this.drawCrate(c));
    }
    for (const cloud of this.clouds) {
      push(cloud.x, cloud.y, cloud.z, () => this.drawCloud(cloud));
    }
    items.sort((a, b) => b.depth - a.depth);
    for (const item of items) item.draw();
  }

  drawPine(tree) {
    const base = this.project(tree.x, tree.h, tree.z);
    if (!base) return;
    const s = base.scale * tree.size;
    if (s < 2.5) return;
    const ctx = this.ctx;
    const green = tree.tone > 0.5 ? "#2e5238" : "#38603f";
    ctx.fillStyle = "#4a3826";
    ctx.fillRect(base.x - s * 0.03, base.y - s * 0.22, s * 0.06, s * 0.22);
    for (let tier = 0; tier < 3; tier++) {
      const w = s * (0.42 - tier * 0.11);
      const yBase = base.y - s * (0.16 + tier * 0.26);
      ctx.beginPath();
      ctx.moveTo(base.x - w, yBase);
      ctx.lineTo(base.x, yBase - s * 0.42);
      ctx.lineTo(base.x + w, yBase);
      ctx.closePath();
      ctx.fillStyle = tier === 2 ? "#47754c" : green;
      ctx.fill();
    }
  }

  drawCabin(cabin, time) {
    const w = 13, d = 10, hgt = 6.5;
    const cos = Math.cos(cabin.rot), sin = Math.sin(cabin.rot);
    const local = (lx, ly, lz) => [
      cabin.x + lx * cos - lz * sin, cabin.h + ly, cabin.z + lx * sin + lz * cos];
    const wall = cabin.camp ? "#8a5a34" : "#7c6248";
    this.poly([local(-w/2, 0, -d/2), local(w/2, 0, -d/2), local(w/2, hgt, -d/2), local(-w/2, hgt, -d/2)], wall);
    this.poly([local(w/2, 0, -d/2), local(w/2, 0, d/2), local(w/2, hgt, d/2), local(w/2, hgt, -d/2)], shade(wall, 0.78));
    this.poly([local(-w/2 - 1.4, hgt, -d/2 - 1.2), local(w/2 + 1.4, hgt, -d/2 - 1.2),
      local(w/2 + 1.4, hgt, d/2 + 1.2), local(-w/2 - 1.4, hgt, d/2 + 1.2)], "#5d3b2e");
    // One lit window per cabin: somebody is awake down there.
    const win = this.project(...local(2.5, 3.4, -d / 2 - 0.1));
    if (win && win.scale > 0.35) {
      const ctx = this.ctx;
      const flicker = 0.8 + 0.2 * Math.sin(time * 5 + cabin.x);
      ctx.fillStyle = `rgba(255,196,96,${flicker})`;
      ctx.fillRect(win.x - win.scale * 1.1, win.y - win.scale * 1.4, win.scale * 2.2, win.scale * 2.8);
    }
  }

  drawTower(time) {
    const { x, z } = VALLEY.fireTower;
    const base = groundHeight(x, z);
    const legTop = base + 34;
    for (const [ox, oz] of [[-7, -7], [7, -7], [7, 7], [-7, 7]]) {
      this.poly([[x + ox, base, z + oz], [x + ox * 0.45, legTop, z + oz * 0.45],
        [x + ox * 0.45 + 1.4, legTop, z + oz * 0.45], [x + ox + 1.4, base, z + oz]], "#5a4632");
    }
    // Cross braces.
    this.poly([[x - 7, base + 4, z - 7], [x + 3.2, legTop - 2, z - 3.2],
      [x + 4.4, legTop - 2, z - 3.2], [x - 5.6, base + 4, z - 7]], "#6b543c");
    this.poly([[x + 7, base + 4, z - 7], [x - 3.2, legTop - 2, z - 3.2],
      [x - 2, legTop - 2, z - 3.2], [x + 8.4, base + 4, z - 7]], "#6b543c");
    // Cabin with a glass band and a red roof.
    this.poly([[x - 8, legTop, z - 8], [x + 8, legTop, z - 8], [x + 8, legTop + 8, z - 8], [x - 8, legTop + 8, z - 8]], "#8a6a48");
    this.poly([[x + 8, legTop, z - 8], [x + 8, legTop, z + 8], [x + 8, legTop + 8, z + 8], [x + 8, legTop + 8, z - 8]], "#755a3d");
    this.poly([[x - 8, legTop + 4.6, z - 8.15], [x + 8, legTop + 4.6, z - 8.15],
      [x + 8, legTop + 7.4, z - 8.15], [x - 8, legTop + 7.4, z - 8.15]], "rgba(170,220,240,0.85)");
    this.poly([[x - 10, legTop + 8, z - 10], [x + 10, legTop + 8, z - 10],
      [x, legTop + 14, z]], "#9c3b2e");
    this.poly([[x + 10, legTop + 8, z - 10], [x + 10, legTop + 8, z + 10],
      [x, legTop + 14, z]], "#843125");
    const beacon = this.project(x, legTop + 15.5, z);
    if (beacon) {
      const ctx = this.ctx;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.arc(beacon.x, beacon.y, Math.max(2, beacon.scale * 2.4), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,90,60,${0.45 + pulse * 0.55})`;
      ctx.fill();
    }
  }

  drawCamp(time, sortie) {
    const { x, z } = VALLEY.camp;
    const base = groundHeight(x, z);
    // Tents.
    for (let i = 0; i < 4; i++) {
      const tx = x + Math.cos(i * 1.9) * 42;
      const tz = z + Math.sin(i * 1.9) * 42;
      const th = groundHeight(tx, tz);
      this.poly([[tx - 7, th, tz], [tx, th + 6.5, tz], [tx + 7, th, tz]], i % 2 ? "#c46a2d" : "#b8542a");
    }
    // Smoke from the campfire, drifting east.
    const ctx = this.ctx;
    for (let i = 0; i < 9; i++) {
      const rise = ((time * 6 + i * 13) % 95);
      const p = this.project(x + rise * 0.55, base + 6 + rise, z + Math.sin(i * 2.4) * 4);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2, p.scale * (3 + rise * 0.16)), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232,230,226,${0.34 * (1 - rise / 95)})`;
      ctx.fill();
    }
    // The drop target: a dashed amber circle the size of the scoring zone.
    if (sortie.current && sortie.current.id === "drop") {
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const px = x + Math.cos(a) * 150;
        const pz = z + Math.sin(a) * 150;
        pts.push(this.project(px, groundHeight(px, pz) + 1.5, pz));
      }
      ctx.beginPath();
      let pen = false;
      pts.forEach((p, i) => {
        if (!p || i % 4 === 3) { pen = false; return; }
        if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = "rgba(255,179,64,0.95)";
      ctx.lineWidth = 3;
      ctx.stroke();
      // A light pillar so the camp can be found from altitude.
      const top = this.project(x, base + 210, z);
      const bot = this.project(x, base, z);
      if (top && bot) {
        ctx.beginPath();
        ctx.moveTo(bot.x, bot.y);
        ctx.lineTo(top.x, top.y);
        ctx.strokeStyle = "rgba(255,170,70,0.35)";
        ctx.lineWidth = Math.max(2, bot.scale * 3);
        ctx.stroke();
      }
    }
  }

  drawRing(mission, time) {
    const ctx = this.ctx;
    const pts = [];
    for (let i = 0; i <= 56; i++) {
      const a = (i / 56) * Math.PI * 2;
      pts.push(this.project(
        mission.x + Math.cos(a) * mission.radius,
        mission.y + Math.sin(a) * mission.radius,
        mission.z));
    }
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = "rgba(255,190,90,0.10)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,140,40,0.55)";
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = "#ffb340";
    ctx.lineWidth = 6;
    ctx.stroke();
    // Chasing lights around the rim show the way through.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + time * 1.6;
      const p = this.project(
        mission.x + Math.cos(a) * mission.radius,
        mission.y + Math.sin(a) * mission.radius, mission.z);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(2.2, p.scale * 2.6), 0, Math.PI * 2);
      ctx.fillStyle = "#ffe9bd";
      ctx.fill();
    }
  }

  drawCrate(crate) {
    const ctx = this.ctx;
    const p = this.project(crate.x, crate.y, crate.z);
    if (!p) return;
    const s = Math.max(5, p.scale * 5.6);
    if (!crate.landed) {
      // Parachute canopy and lines.
      ctx.beginPath();
      ctx.arc(p.x, p.y - s * 2.6, s * 2.5, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = "#e8e2d4";
      ctx.fill();
      ctx.strokeStyle = "rgba(60,50,40,0.8)";
      ctx.lineWidth = 1;
      for (const off of [-2.4, -0.8, 0.8, 2.4]) {
        ctx.beginPath();
        ctx.moveTo(p.x + off * s, p.y - s * 2.6);
        ctx.lineTo(p.x, p.y - s * 0.4);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "#9a6a38";
    ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.strokeStyle = "#6e4a24";
    ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
    ctx.beginPath();
    ctx.moveTo(p.x - s / 2, p.y);
    ctx.lineTo(p.x + s / 2, p.y);
    ctx.stroke();
  }

  drawCloud(cloud) {
    const p = this.project(cloud.x, cloud.y, cloud.z);
    if (!p) return;
    const ctx = this.ctx;
    const w = p.scale * cloud.size;
    if (w < 14) return;
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * w * 0.24;
      const oy = Math.sin(i * 2.1) * w * 0.05;
      const r = w * (0.2 - Math.abs(i - 2) * 0.035);
      const grad = ctx.createRadialGradient(p.x + ox, p.y + oy - r * 0.3, r * 0.1, p.x + ox, p.y + oy, r);
      grad.addColorStop(0, "rgba(255,246,235,0.62)");
      grad.addColorStop(0.7, "rgba(244,226,210,0.32)");
      grad.addColorStop(1, "rgba(240,220,205,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * 1.5, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  draw(state) {
    const { plane, sortie, mode, time, dt } = state;
    this.camera(plane, mode, dt);
    this.drawSky(plane);
    this.drawTerrain();
    this.drawLakeAndStrips(time);
    this.drawObjects(plane, sortie, time);
    if (mode === "cockpit") {
      drawCockpitFrame(this.ctx, this.W, this.H, plane, time);
    } else {
      drawAircraft(this.ctx, this.project, plane, time);
    }
  }
}

function mix(a, b, t) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
function css(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}
