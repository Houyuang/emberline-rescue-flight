// main.js — wiring: input into the flight model, the model into the
// renderer and instruments, and sortie bookkeeping between laps.

import { newPlane, stepPlane } from "./flight.js";
import { Sortie } from "./missions.js";
import { Controls } from "./controls.js";
import { Scene } from "./scene.js";
import { drawHud } from "./hud.js";
import { Sound } from "./sound.js";
import { VALLEY, groundHeight } from "./terrain.js";

const canvas = document.getElementById("sky");
const briefing = document.getElementById("briefing");
const launchButton = document.getElementById("launch");

const scene = new Scene(canvas);
const controls = new Controls(canvas);
const sound = new Sound();

let plane = newPlane();
let sortie = new Sortie(1, 0);
let mode = "chase";
let running = false;
let paused = false;
let message = "";
let messageUntil = 0;
let lastStamp = performance.now();
let clock = 0;

// Screenshot staging: ?scene=cover|ring|drop|approach parks the game in
// a representative moment of real play, autopilot holding the pose.
// The renders are the game's own code, exactly as a player sees it.
const params = new URLSearchParams(location.search);
const shotScene = params.get("scene");
if (shotScene) {
  briefing.classList.add("hidden");
  running = true;
  stageShot(shotScene);
}

function stageShot(name) {
  const set = (patch) => Object.assign(plane, patch);
  if (name === "cover") {
    // Banking toward the ring, valley and lake spread out below.
    sortie.index = 0;
    set({ x: 60, y: 268, z: 1650, heading: 0.16, pitch: 0.1, roll: -0.34,
      speed: 47, throttle: 0.78, airborne: true, fuel: 88, hull: 100, vertical: 4.6 });
    scene.camHeading = plane.heading;
    scene.camPitch = 0.03;
  } else if (name === "ring") {
    sortie.index = 0;
    const ring = sortie.route[0];
    set({ x: ring.x - 46, y: ring.y - 14, z: ring.z - 330, heading: 0.13,
      pitch: 0.12, roll: 0.3, speed: 52, throttle: 0.86, airborne: true,
      fuel: 81, hull: 100, vertical: 6.1 });
    scene.camHeading = plane.heading;
    scene.camPitch = 0.05;
  } else if (name === "drop") {
    sortie.index = 1;
    set({ x: VALLEY.camp.x + 380, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z) + 215,
      z: VALLEY.camp.z - 680, heading: -0.44, pitch: -0.03, roll: 0.22,
      speed: 44, throttle: 0.62, airborne: true, fuel: 64, hull: 93, vertical: -1.4 });
    plane.crateDropped = true;
    plane.crate = {
      x: VALLEY.camp.x + 90, y: groundHeight(VALLEY.camp.x, VALLEY.camp.z) + 110,
      z: VALLEY.camp.z - 220, vx: 4, vz: 12, vy: -7, landed: false, miss: null,
    };
    scene.camHeading = plane.heading;
    scene.camPitch = -0.02;
  } else if (name === "approach") {
    // Cockpit on final for the far strip, instruments lit, runway ahead.
    sortie.index = 3;
    mode = "cockpit";
    set({ x: VALLEY.farStrip.x - 18, y: 92 + 84, z: VALLEY.farStrip.z - 980,
      heading: 0.05, pitch: -0.055, roll: 0.05, speed: 38, throttle: 0.34,
      airborne: true, fuel: 41, hull: 88, vertical: -2.1 });
    scene.camHeading = plane.heading;
    scene.camPitch = plane.pitch;
  }
  sortie.score = [0, 340, 820, 1180][sortie.index] || 0;
}

function startSortie(lap, score) {
  plane = newPlane();
  sortie = new Sortie(lap, score);
  message = "";
  scene.camHeading = 0;
  scene.camPitch = 0;
}

launchButton.addEventListener("click", () => {
  briefing.classList.add("hidden");
  running = true;
  sound.start();
  sound.chime("click");
});

function handleEvents(events, now) {
  for (const event of events) {
    if (event === "takeoff") {
      sortie.announce("Airborne — climb for the ring", now);
      sound.chime("good");
    } else if (event === "stall") {
      sound.chime("bad");
    } else if (event === "crate-away") {
      sortie.announce("Crate away — watch the parachute", now);
      sound.chime("click");
    } else if (event === "crate-hit") {
      sound.chime("good");
    } else if (event === "crate-miss") {
      sound.chime("bad");
    } else if (event === "firm-landing") {
      sortie.announce("Firm arrival — the airframe felt that", now);
      sound.chime("bad");
    } else if (event === "crash") {
      message = `${plane.crashReason}  Press R to fly again.`;
      messageUntil = now + 9999;
      sound.chime("bad");
    }
  }
}

function frame(stamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!paused) clock += dt;
  const now = clock;

  if (controls.take("c")) {
    mode = mode === "chase" ? "cockpit" : "chase";
    sound.chime("click");
  }
  if (controls.take("p")) paused = !paused;
  if (controls.take("m")) sound.toggleMute();
  if (controls.take("r")) {
    startSortie(1, 0);
    running = true;
    briefing.classList.add("hidden");
  }

  if (running && !paused && !shotScene) {
    const input = {
      throttleDelta: controls.throttleDelta,
      bank: controls.bank,
      pitch: controls.pitch,
      drop: controls.take(" "),
    };
    const photo = controls.take("f");
    if (photo) sound.chime("shutter");
    const events = stepPlane(plane, input, dt);
    handleEvents(events, now);
    const finished = sortie.update(plane, events, photo, now);
    if (finished && !plane.crashed && plane.speed < 9 && sortie.index >= sortie.route.length) {
      // Parked on the far strip: refuel, repair, next lap, shifted route.
      const nextLap = sortie.lap + 1;
      const keptScore = sortie.score;
      startSortie(nextLap, keptScore);
      sortie.announce(`Sortie ${nextLap} — route shifted, tanks full`, now);
      sound.chime("good");
    }
    sound.update(plane);
  } else if (shotScene) {
    // Hold the staged pose; only the clock (lights, smoke, prop) moves.
    plane.crate && !plane.crate.landed && (plane.crate.y -= dt * 2.2);
  }

  scene.draw({ plane, sortie, mode, time: clock, dt: Math.max(dt, 1 / 240) });
  drawHud(scene.ctx, canvas.width, canvas.height, plane, sortie, {
    time: clock,
    mode,
    paused,
    message: now < messageUntil ? message : "",
  });
  controls.endFrame();
}

requestAnimationFrame(frame);
