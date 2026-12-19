// hud.js — lit instruments and the mission card. Everything a pilot
// needs is on screen at once: altitude, speed and heading in large
// digits, five round gauges, fuel and hull, and where the job is.

import { headingDeg, knots, clamp } from "./flight.js";
import { groundHeight, VALLEY } from "./terrain.js";

const AMBER = "#ffb340";
const CREAM = "#fff3dd";

export function drawHud(ctx, W, H, plane, sortie, opts) {
  const { time, mode, paused, message } = opts;
  ctx.save();
  ctx.textBaseline = "middle";

  drawCompass(ctx, W, plane, sortie);
  drawMissionCard(ctx, plane, sortie, time);
  drawScoreCard(ctx, W, plane, sortie);
  drawPanel(ctx, W, H, plane, time, mode);
  drawFlightPathMarker(ctx, W, H, plane);

  if (sortie.banner && time < sortie.bannerUntil) {
    ctx.font = "700 30px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(sortie.banner).width + 52;
    roundRect(ctx, W / 2 - w / 2, H * 0.16, w, 52, 14);
    ctx.fillStyle = "rgba(14,22,36,0.82)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,179,64,0.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = CREAM;
    ctx.fillText(sortie.banner, W / 2, H * 0.16 + 27);
  }

  const warnings = [];
  if (plane.airborne && plane.speed < 26) warnings.push("STALL — nose down, add power");
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push("FUEL LOW");
  if (plane.fuel <= 0 && plane.airborne) warnings.push("ENGINE STARVED — glide for the strip");
  if (plane.hull < 35) warnings.push("AIRFRAME HURT — land gently");
  if (plane.airborne && plane.y - groundHeight(plane.x, plane.z) < 42 && plane.vertical < -6) {
    warnings.push("SINK RATE");
  }
  warnings.slice(0, 2).forEach((text, i) => {
    if (Math.sin(time * 6) < -0.55) return; // blink, do not strobe
    ctx.font = "800 21px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(text).width + 40;
    roundRect(ctx, W / 2 - w / 2, H * 0.255 + i * 44, w, 36, 10);
    ctx.fillStyle = "rgba(120,24,16,0.86)";
    ctx.fill();
    ctx.fillStyle = "#ffe9d6";
    ctx.fillText(text, W / 2, H * 0.255 + i * 44 + 19);
  });

  if (paused) centreNote(ctx, W, H, "PAUSED — P to resume");
  if (message) centreNote(ctx, W, H, message);

  ctx.font = "500 13px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,243,221,0.78)";
  ctx.fillText("W/S throttle · A/D bank · ↑↓ climb · Space drop · F photo · C camera", 18, H - 16);
  ctx.restore();
}

function centreNote(ctx, W, H, text) {
  ctx.font = "800 34px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(text).width + 64;
  roundRect(ctx, W / 2 - w / 2, H / 2 - 86, w, 62, 16);
  ctx.fillStyle = "rgba(14,22,36,0.88)";
  ctx.fill();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.fillText(text, W / 2, H / 2 - 54);
}

function drawCompass(ctx, W, plane, sortie) {
  const cx = W / 2;
  const y = 34;
  const width = 430;
  roundRect(ctx, cx - width / 2, 12, width, 44, 12);
  ctx.fillStyle = "rgba(12,20,34,0.72)";
  ctx.fill();
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - width / 2 + 6, 12, width - 12, 44);
  ctx.clip();
  ctx.font = "700 17px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let d = -60; d <= 60; d += 10) {
    const bearing = ((Math.round(hdg / 10) * 10 + d) % 360 + 360) % 360;
    const x = cx + (bearing - hdg + (bearing - hdg > 180 ? -360 : bearing - hdg < -180 ? 360 : 0)) * 3.4;
    const label = { 0: "N", 90: "E", 180: "S", 270: "W" }[bearing] || String(bearing / 10).padStart(2, "0");
    ctx.fillStyle = bearing % 90 === 0 ? AMBER : "rgba(255,243,221,0.85)";
    ctx.fillText(label, x, y);
    ctx.fillRect(x - 1, 46, 2, 7);
  }
  ctx.restore();
  // Lubber line and the mission bearing bug.
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 7, 12); ctx.lineTo(cx + 7, 12); ctx.lineTo(cx, 24);
  ctx.closePath(); ctx.fill();
  if (sortie.current) {
    let rel = sortie.bearingTo(plane) - hdg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    const bx = cx + clamp(rel, -58, 58) * 3.4;
    ctx.fillStyle = "#7ee2a0";
    ctx.beginPath();
    ctx.moveTo(bx, 58); ctx.lineTo(bx - 6, 48); ctx.lineTo(bx + 6, 48);
    ctx.closePath(); ctx.fill();
  }
}

function drawMissionCard(ctx, plane, sortie, time) {
  const m = sortie.current;
  roundRect(ctx, 16, 14, 348, 118, 14);
  ctx.fillStyle = "rgba(12,20,34,0.76)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,0.55)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "left";
  ctx.font = "800 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = AMBER;
  ctx.fillText(`EMBERLINE RESCUE · SORTIE ${sortie.lap}`, 34, 38);
  // Progress pips for the four jobs.
  sortie.route.forEach((job, i) => {
    const x = 40 + i * 30;
    ctx.beginPath();
    ctx.arc(x, 62, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < sortie.index ? "#7ee2a0" : i === sortie.index ? AMBER : "rgba(255,255,255,0.22)";
    ctx.fill();
    ctx.fillStyle = "#16202f";
    ctx.font = "800 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x, 63);
    ctx.textAlign = "left";
    void job;
  });
  if (!m) {
    ctx.font = "700 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = CREAM;
    ctx.fillText("Sortie complete — rolling out", 34, 94);
    return;
  }
  ctx.font = "750 19px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = CREAM;
  ctx.fillText(m.title, 34, 92);
  const dist = Math.round(sortie.distanceTo(plane));
  const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`;
  ctx.font = "600 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = "#bfe3c8";
  const pulse = 0.75 + 0.25 * Math.sin(time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillText(`▸ ${distText} · bearing ${String(Math.round(sortie.bearingTo(plane))).padStart(3, "0")}°`, 34, 116);
  ctx.globalAlpha = 1;
}

function drawScoreCard(ctx, W, plane, sortie) {
  roundRect(ctx, W - 216, 14, 200, 118, 14);
  ctx.fillStyle = "rgba(12,20,34,0.76)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,179,64,0.4)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = "right";
  ctx.font = "800 15px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = AMBER;
  ctx.fillText("SCORE", W - 34, 38);
  ctx.font = "800 34px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = CREAM;
  ctx.fillText(String(sortie.score), W - 34, 72);
  // Mini route map: valley line, strips, camp, tower, plane, target.
  const mapX = W - 196, mapY = 88, mapW = 164, mapH = 36;
  ctx.fillStyle = "rgba(90,130,90,0.35)";
  roundRect(ctx, mapX, mapY, mapW, mapH, 8);
  ctx.fill();
  const toMap = (x, z) => [
    mapX + clamp((x + 1600) / 3200, 0, 1) * mapW,
    mapY + mapH - clamp((z + 900) / 12400, 0, 1) * mapH,
  ];
  const dot = (x, z, color, r) => {
    const [mx, my] = toMap(x, z);
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  dot(VALLEY.startStrip.x, VALLEY.startStrip.z, "#e8e4d8", 3);
  dot(VALLEY.farStrip.x, VALLEY.farStrip.z, "#e8e4d8", 3);
  dot(VALLEY.camp.x, VALLEY.camp.z, "#ff9a5c", 3);
  dot(VALLEY.fireTower.x, VALLEY.fireTower.z, "#ffd166", 3);
  if (sortie.current) dot(sortie.current.x, sortie.current.z, "#7ee2a0", 4.5);
  dot(plane.x, plane.z, "#ff5545", 4);
}

function drawPanel(ctx, W, H, plane, time, mode) {
  const panelW = mode === "cockpit" ? 760 : 700;
  const panelH = 128;
  const x0 = W / 2 - panelW / 2;
  const y0 = H - panelH - 12;
  roundRect(ctx, x0, y0, panelW, panelH, 18);
  const grad = ctx.createLinearGradient(0, y0, 0, y0 + panelH);
  grad.addColorStop(0, "rgba(26,32,44,0.94)");
  grad.addColorStop(1, "rgba(13,17,26,0.96)");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,190,100,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Screws in the corners, because a flown panel has screws.
  for (const [sx, sy] of [[x0 + 14, y0 + 14], [x0 + panelW - 14, y0 + 14],
    [x0 + 14, y0 + panelH - 14], [x0 + panelW - 14, y0 + panelH - 14]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#8b93a1";
    ctx.fill();
    ctx.strokeStyle = "#3c424c";
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy);
    ctx.lineTo(sx + 3, sy);
    ctx.stroke();
  }

  const alt = Math.max(0, Math.round(plane.y));
  const spd = Math.round(knots(plane));
  const hdg = Math.round(headingDeg(plane)) % 360;
  const gauges = [
    { label: "ALT", value: `${alt} m`, frac: clamp(alt / 900, 0, 1), color: "#8fd0ff" },
    { label: "SPD", value: `${spd} kt`, frac: clamp(spd / 190, 0, 1), color: "#7ee2a0" },
    { label: "HDG", value: `${String(hdg).padStart(3, "0")}°`, frac: hdg / 360, color: AMBER },
    { label: "V/S", value: `${plane.vertical >= 0 ? "+" : ""}${plane.vertical.toFixed(1)}`, frac: clamp(0.5 + plane.vertical / 24, 0, 1), color: "#d8b4fe" },
    { label: "THR", value: `${Math.round(plane.throttle * 100)}%`, frac: plane.throttle, color: "#ff9a5c" },
  ];
  gauges.forEach((g, i) => {
    const gx = x0 + 78 + i * 108;
    const gy = y0 + 56;
    drawGauge(ctx, gx, gy, 42, g.frac, g.color, time);
    ctx.textAlign = "center";
    ctx.font = "800 19px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = CREAM;
    ctx.fillText(g.value, gx, gy + 2);
    ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = AMBER;
    ctx.fillText(g.label, gx, gy + 58);
  });

  // Fuel and hull as vertical bars on the right of the panel.
  const bars = [
    { label: "FUEL", value: plane.fuel, color: plane.fuel < 18 ? "#ff5545" : "#ffb340" },
    { label: "HULL", value: plane.hull, color: plane.hull < 35 ? "#ff5545" : "#7ee2a0" },
  ];
  bars.forEach((bar, i) => {
    const bx = x0 + panelW - 118 + i * 56;
    ctx.textAlign = "center";
    ctx.font = "800 12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = AMBER;
    ctx.fillText(bar.label, bx + 13, y0 + 20);
    roundRect(ctx, bx, y0 + 32, 26, 72, 7);
    ctx.fillStyle = "rgba(255,255,255,0.13)";
    ctx.fill();
    const fillH = 72 * clamp(bar.value / 100, 0, 1);
    roundRect(ctx, bx, y0 + 32 + 72 - fillH, 26, fillH, 7);
    ctx.fillStyle = bar.color;
    ctx.fill();
    ctx.font = "800 14px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = CREAM;
    ctx.fillText(String(Math.round(bar.value)), bx + 13, y0 + 118);
  });
}

function drawGauge(ctx, cx, cy, r, frac, color, time) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#10151f";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,220,170,0.65)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Tick ring.
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.strokeStyle = i % 5 === 0 ? "#ffe9bd" : "rgba(255,233,189,0.5)";
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.stroke();
  }
  // Lit arc up to the needle.
  ctx.beginPath();
  ctx.arc(cx, cy, r - 11, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  const needle = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 14), cy + Math.sin(needle) * (r - 14));
  ctx.strokeStyle = "#fff7ea";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = AMBER;
  ctx.fill();
  // Glass glint that breathes with time.
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - r * 0.4, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(200,230,255,${0.05 + 0.02 * Math.sin(time * 1.7 + cx)})`;
  ctx.fill();
}

function drawFlightPathMarker(ctx, W, H, plane) {
  if (!plane.airborne) return;
  const cx = W / 2;
  const cy = H * 0.44 - plane.pitch * 120;
  ctx.strokeStyle = "rgba(126,226,160,0.9)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 15, cy);
  ctx.moveTo(cx + 15, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 24); ctx.lineTo(cx, cy - 15);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
