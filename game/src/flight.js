// flight.js — the aircraft model. Arcade-honest: throttle buys speed,
// bank makes the turn, pitch trades speed for height, and the ground
// always collects its debt. No rendering in here; the model is testable
// in plain Node.

import { groundHeight, stripAt, overWater, VALLEY } from "./terrain.js";

export const LIMITS = {
  stallSpeed: 24,       // m/s — below this the nose drops on its own
  cruiseSpeed: 62,
  maxSpeed: 96,
  rotateSpeed: 31,
};

export function newPlane() {
  const strip = VALLEY.startStrip;
  return {
    x: strip.x, y: groundHeight(strip.x, strip.z - 380) + 2.2, z: strip.z - 380,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0, vertical: 0,
    fuel: 100, hull: 100,
    airborne: false, crashed: false, crashReason: "",
    crate: null, crateDropped: false,
    gLoad: 1, buffet: 0,
  };
}

// input: {throttleDelta, bank, pitch, drop} with bank/pitch in -1..1.
// Returns a list of event strings the caller may announce.
export function stepPlane(p, input, dt) {
  const events = [];
  if (p.crashed) return events;
  dt = Math.min(dt, 0.05);

  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;

  // --- longitudinal: thrust, drag, gravity along the flight path
  const thrust = p.throttle * 9.6;
  // Holding S on the ground is the brake; in the air it only idles.
  const braking = !p.airborne && input.throttleDelta < 0 && p.throttle <= 0.01;
  const drag = 0.0022 * p.speed * p.speed + (p.airborne ? 0.4 : braking ? 5.2 : 1.6);
  const gravityAlong = Math.sin(p.pitch) * 9.81;
  p.speed = clamp(p.speed + (thrust - drag - gravityAlong) * dt, 0, LIMITS.maxSpeed + 14);

  // --- attitude: authority grows with airspeed, so a slow plane feels
  // heavy on the controls exactly when a pilot can least afford it.
  const authority = clamp(p.speed / 46, 0.25, 1.25);
  const targetRoll = input.bank * 1.05;
  p.roll += (targetRoll - p.roll) * Math.min(1, dt * 3.4 * authority);
  const stalled = p.airborne && p.speed < LIMITS.stallSpeed;
  const targetPitch = stalled ? -0.34 : input.pitch * 0.42;
  p.pitch += (targetPitch - p.pitch) * Math.min(1, dt * 2.6 * authority);
  p.buffet = stalled ? Math.min(1, p.buffet + dt * 3) : Math.max(0, p.buffet - dt * 2);
  if (stalled && !p.wasStalled) events.push("stall");
  p.wasStalled = stalled;

  // Coordinated turn: bank angle and speed set the turn rate.
  if (p.airborne) {
    const turnRate = (9.81 * Math.tan(clamp(p.roll, -1.1, 1.1))) / Math.max(p.speed, 18);
    p.heading += turnRate * dt;
    p.gLoad = 1 / Math.max(0.35, Math.cos(p.roll));
  } else {
    p.heading += input.bank * dt * clamp(p.speed / 30, 0, 1) * 0.35;
    p.gLoad = 1;
  }

  // --- move
  const climb = p.airborne ? Math.sin(p.pitch) * p.speed : 0;
  p.vertical += (climb - p.vertical) * Math.min(1, dt * 2.2);
  const flat = Math.cos(p.pitch) * p.speed;
  p.x += Math.sin(p.heading) * flat * dt;
  p.z += Math.cos(p.heading) * flat * dt;
  p.y += p.vertical * dt;

  // --- fuel and strain
  p.fuel = Math.max(0, p.fuel - dt * (0.1 + p.throttle * p.throttle * 0.95));
  if (p.speed > LIMITS.maxSpeed) {
    p.hull = Math.max(0, p.hull - dt * 2.2);
    if (!p.wasOverspeed) events.push("overspeed");
    p.wasOverspeed = true;
  } else p.wasOverspeed = false;
  if (p.gLoad > 2.6) p.hull = Math.max(0, p.hull - dt * 1.4);

  // --- ground contact
  const ground = groundHeight(p.x, p.z);
  const gearY = ground + 2.2;
  if (!p.airborne) {
    p.y = gearY;
    if (p.speed > LIMITS.rotateSpeed && p.pitch > 0.07) {
      p.airborne = true;
      p.vertical = 3.2;
      events.push("takeoff");
    }
  } else if (p.y <= gearY) {
    const verdict = judgeTouchdown(p);
    if (verdict.crash) {
      p.crashed = true;
      p.crashReason = verdict.reason;
      p.y = gearY;
      events.push("crash");
    } else {
      p.airborne = false;
      p.y = gearY;
      p.pitch = Math.min(p.pitch, 0.02);
      p.roll *= 0.3;
      p.hull = Math.max(0, p.hull - verdict.damage);
      events.push(verdict.damage > 6 ? "firm-landing" : "landing");
      if (p.hull <= 0) {
        p.crashed = true;
        p.crashReason = "The airframe gave up on that arrival.";
        events.push("crash");
      }
    }
  }

  // --- the supply crate, once away, flies its own small story
  if (input.drop && !p.crateDropped && p.airborne) {
    p.crateDropped = true;
    p.crate = {
      x: p.x, y: p.y - 3, z: p.z,
      vx: Math.sin(p.heading) * p.speed * 0.92,
      vz: Math.cos(p.heading) * p.speed * 0.92,
      vy: p.vertical - 2, landed: false, miss: null,
    };
    events.push("crate-away");
  }
  if (p.crate && !p.crate.landed) {
    const c = p.crate;
    c.vy = Math.max(c.vy - 9.81 * dt, -11); // parachute terminal sink
    const dragK = Math.exp(-dt * 0.38);
    c.vx *= dragK; c.vz *= dragK;
    c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    const cg = groundHeight(c.x, c.z);
    if (c.y <= cg + 1) {
      c.y = cg + 1;
      c.landed = true;
      c.miss = Math.hypot(c.x - VALLEY.camp.x, c.z - VALLEY.camp.z);
      events.push(c.miss <= 150 ? "crate-hit" : "crate-miss");
    }
  }
  return events;
}

export function judgeTouchdown(p) {
  const strip = stripAt(p.x, p.z);
  const sink = -p.vertical;
  if (overWater(p.x, p.z)) {
    return { crash: true, reason: "Ditched in the lake — the rescue plane needed rescuing.", damage: 100 };
  }
  if (Math.abs(p.roll) > 0.55) {
    return { crash: true, reason: "A wingtip caught first and slewed the plane around.", damage: 100 };
  }
  if (sink > 7.5) {
    return { crash: true, reason: "Arrived like a dropped toolbox — sink rate far too high.", damage: 100 };
  }
  if (!strip && p.speed > 44) {
    return { crash: true, reason: "Too fast for rough ground; the gear folded.", damage: 100 };
  }
  let damage = 0;
  if (sink > 3.2) damage += (sink - 3.2) * 7;
  if (!strip) damage += 9;
  if (Math.abs(p.roll) > 0.28) damage += 6;
  return { crash: false, reason: "", damage: Math.round(damage) };
}

export function headingDeg(p) {
  const deg = (p.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function knots(p) {
  return p.speed * 1.94384;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}
