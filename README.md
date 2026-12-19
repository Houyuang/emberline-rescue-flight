# Emberline Rescue

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Houyuang/emberline-rescue-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Houyuang/emberline-rescue-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

One red rescue plane, one cold valley at dawn, four jobs before the fuel
runs thin: thread the beacon ring, drop supplies on a stranded camp,
make a low photo pass by the fire tower, and land on the far valley
strip. Fuel burns with the square of throttle, hard arrivals bend the
airframe, and a clean landing refuels, repairs and sends you out again
on a shifted route.

Repository: https://github.com/Houyuang/emberline-rescue-flight

## Run it

```sh
cd game && python3 -m http.server 8000
# then open http://localhost:8000/ in a desktop browser
```

No build step, no network requests: every file the game loads lives
under `game/`. Keyboard and mouse: **W/S** throttle, **A/D** or arrow
keys bank and climb, **Space** drops the crate, **F** takes the photo,
**C** swaps chase and cockpit views, mouse drag steers, **P** pauses,
**R** restarts the sortie.

## How it is built

- `game/src/terrain.js` — the valley heightfield and its landmarks
- `game/src/flight.js` — throttle, bank, stall, fuel, hull, crate physics
- `game/src/missions.js` — the four-job sortie and its scoring
- `game/src/scene.js` — a small software 3D renderer on Canvas 2D
- `game/src/aircraft.js` — the lofted rescue plane and cockpit frame
- `game/src/hud.js` — lit gauges, compass, mission card, route map
- `game/src/controls.js`, `game/src/sound.js` — input and synthesised audio
- `main.ts` — copies `game/` and `screenshots/` out and writes the
  dossier with the kit's `buildDossier`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>

Built by @KxinHero — follow on X for more one-line experiments.
