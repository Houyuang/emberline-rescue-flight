// missions.js — one sortie, four different kinds of flying. The route
// shifts a little every lap so the second run is not the first memorised.

import { VALLEY, groundHeight, stripAt } from "./terrain.js";

export function buildRoute(lap) {
  const shift = ((lap * 137) % 5 - 2) * 90;
  return [
    {
      id: "ring",
      title: "Thread the beacon ring",
      detail: "Climb through the amber ring over the shoulder of the valley.",
      x: 330 + shift, y: 300 + lap * 12, z: 2550, radius: 62,
      points: 300,
    },
    {
      id: "drop",
      title: "Drop supplies on the camp",
      detail: "Space releases the crate. Lead the camp — the parachute drifts.",
      x: VALLEY.camp.x, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z), z: VALLEY.camp.z,
      radius: 150, points: 400,
    },
    {
      id: "photo",
      title: "Low photo pass at the fire tower",
      detail: "Pass within 380 m and under 170 m above the ground, then press F.",
      x: VALLEY.fireTower.x, y: groundHeight(VALLEY.fireTower.x, VALLEY.fireTower.z),
      z: VALLEY.fireTower.z, radius: 380, points: 350,
    },
    {
      id: "land",
      title: "Land on the far strip",
      detail: "Slow, wings level, gentle sink. The strip crew has fuel and patches.",
      x: VALLEY.farStrip.x, y: 92, z: VALLEY.farStrip.z, radius: 520,
      points: 450,
    },
  ];
}

export class Sortie {
  constructor(lap = 1, score = 0) {
    this.lap = lap;
    this.score = score;
    this.route = buildRoute(lap);
    this.index = 0;
    this.done = [];
    this.banner = "";
    this.bannerUntil = 0;
    this.startedAt = performance.now() / 1000;
  }

  get current() {
    return this.route[this.index] || null;
  }

  distanceTo(p) {
    const m = this.current;
    if (!m) return 0;
    return Math.hypot(p.x - m.x, p.z - m.z);
  }

  bearingTo(p) {
    const m = this.current;
    if (!m) return 0;
    const deg = (Math.atan2(m.x - p.x, m.z - p.z) * 180) / Math.PI;
    return ((deg % 360) + 360) % 360;
  }

  announce(text, now) {
    this.banner = text;
    this.bannerUntil = now + 4.2;
  }

  complete(points, now, label) {
    const m = this.current;
    this.done.push(m.id);
    this.score += points;
    this.index += 1;
    this.announce(`${label}  +${points}`, now);
  }

  // Feed flight events plus a photo request; returns true when the whole
  // sortie is finished and the plane is parked on the far strip.
  update(p, events, photoPressed, now) {
    const m = this.current;
    if (!m) return true;
    if (m.id === "ring" && p.airborne) {
      const through = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z);
      if (through <= m.radius) this.complete(m.points, now, "Ring threaded clean");
      else if (p.z > m.z + 420) {
        this.done.push("ring-missed");
        this.index += 1;
        this.announce("Ring missed — the valley keeps its secrets", now);
      }
    } else if (m.id === "drop") {
      if (events.includes("crate-hit")) {
        const bonus = Math.max(0, 150 - Math.round(p.crate.miss));
        this.complete(m.points + bonus, now, `Crate down ${Math.round(p.crate.miss)} m from the tents`);
      } else if (events.includes("crate-miss")) {
        this.done.push("drop-missed");
        this.index += 1;
        this.announce(`Crate landed ${Math.round(p.crate.miss)} m out — a long walk for someone`, now);
      }
    } else if (m.id === "photo") {
      const dist = this.distanceTo(p);
      const agl = p.y - groundHeight(p.x, p.z);
      if (photoPressed && p.airborne) {
        if (dist <= m.radius && agl <= 170) {
          const framing = Math.round(120 * (1 - dist / m.radius));
          this.complete(m.points + framing, now, "Photo pass framed and sharp");
        } else if (dist <= m.radius) {
          this.announce("Too high — the tower is a postage stamp from up here", now);
        } else {
          this.announce("Too far — get the tower in the frame first", now);
        }
      } else if (p.z > m.z + 900) {
        this.done.push("photo-missed");
        this.index += 1;
        this.announce("The tower slid past unphotographed", now);
      }
    } else if (m.id === "land") {
      const onStrip = stripAt(p.x, p.z) === VALLEY.farStrip;
      if (!p.airborne && onStrip && p.speed < 9 && events.length >= 0) {
        const gentle = Math.max(0, 160 - Math.round((100 - p.hull) * 2));
        const fuelBonus = Math.round(p.fuel * 1.5);
        this.complete(m.points + gentle + fuelBonus, now, "Down and parked — crew is already running");
        return true;
      }
    }
    return this.index >= this.route.length;
  }
}
