# Emberline Rescue — build notes

## Concept variants considered (6) and eliminations

Scored against the brief's five criteria in weight order: (1) a complete
flight game visible in screenshots — chase or cockpit view, recognisable
terrain, aircraft in frame with lit instruments, runway or target ring
ahead, altitude/speed/heading on the HUD; (2) fun and depth — throttle
and turn discipline, missions with different goals, fuel or damage that
turns a sortie into decisions; (3) feel and polish; (4) look and
originality; (5) source structure.

1. **Emberline Rescue (WINNER)** — a red rescue plane works a dawn
   mountain valley: climb through a beacon ring, parachute supplies to
   a stranded camp, make a low photo pass by a fire tower, land on the
   far strip. Every criterion shows in one frame, and each job demands
   different flying (climb discipline, drop lead, low-and-slow framing,
   landing flare). Fuel and hull make the throttle a decision, not a
   button. Original name, valley, aircraft and route.
2. **Glacier Freight** — cargo hops between ice strips. Pretty, but
   white-on-white terrain reads as blank in screenshots and every leg is
   the same landing. Eliminated on criteria 1 and 2.
3. **Volcano Survey** — photograph vents through ash columns. Strong
   mood, but smoke hides the aircraft and instruments the judge must
   see. Eliminated on criterion 1.
4. **Harbour Patrol** — seaplane circuits over a port. Water landings
   read poorly in stills and boats ate the art budget. Eliminated on
   criteria 1 and 4.
5. **Night Mail Run** — instrument approaches to lit strips. Gauges
   shine, terrain vanishes; screenshots would be dials on black.
   Eliminated on criteria 1 and 4.
6. **Canyon Slalom** — pure gate racing through a gorge. Fast and
   readable, but one repeated goal, no fuel, no landing skill.
   Eliminated on criterion 2.

## Sparring opponent (C1) and why Emberline wins

The strongest rival concept is a polished **arcade ring-racer over a
low-poly valley**: chase camera, glowing rings, combo timer, speedometer
HUD. It is the sparring opponent this design was built against. On the
brief's own order, criterion 1 ties — both show aircraft, terrain, ring
and HUD. Criterion 2 decides it: the racer repeats one goal, while
Emberline chains four different goals and makes fuel burn with the
square of throttle and hull damage from firm arrivals into real
decisions (push and arrive dry, or nurse it and lose the light).
Criterion 3 also favours Emberline: touchdown quality is judged from
sink rate, bank, alignment and surface, and crashes name their cause,
where the racer only resets. The racer keeps one edge — raw speed feel —
so Emberline borrows its lesson: a big readable ring, generous banking,
and a camera that rolls only part-way with the bank.

## Criteria evidence

1. **Complete flight game in screenshots** — `1-cover.jpg` is a chase
   view over a snow-walled valley and lake: the red rescue plane centred
   with rescue crosses on its wings, the amber beacon ring ahead, lit
   gauges, and ALT / SPD / HDG readouts on the panel. `2-ring.jpg` banks
   through the ring; `3-drop.jpg` shows the camp, its dashed drop zone
   and the parachute crate away; `4-approach.jpg` is the cockpit on
   final with the runway, threshold bars and centreline ahead.
2. **Fun and depth** — `missions.js` chains four different goals per
   sortie and shifts the route each lap; `flight.js` burns fuel with
   throttle squared, drops the nose in a stall, strains the hull when
   overspeed or over-g, and charges hull for firm or sideways arrivals.
   Landing refuels and repairs, so each sortie is a fuel-versus-time
   decision with a score for gentle hands and leftover fuel.
3. **Feel and polish** — control authority scales with airspeed, turns
   are coordinated (bank makes the turn, speed sets its radius), the
   camera never fights the pilot, and touchdown verdicts read as what
   happened. Verified headlessly in Node against the shipped modules:
   takeoff roll and rotation, climb, stall behaviour, crate drop and
   parachute descent, strip landing with braking, and crash causes.
4. **Look and originality** — one dawn style across sky, snow peaks,
   pine valley, lake and village; the aircraft is a built-looking
   high-wing rescue plane with cheatline, canopy glass, gear spats,
   struts, nav lights and a blurred propeller; gauges are lit dials
   with needles and glass glints, not bars. Name, route, art and
   synthesised audio are original; no commercial game is copied.
5. **Structure** — one job per file, named for it: `terrain.js`,
   `flight.js`, `missions.js`, `controls.js`, `scene.js`,
   `aircraft.js`, `hud.js`, `sound.js`, `main.js`. `main.ts` copies
   `game/` and `screenshots/` and writes `dossier.json` via the kit's
   `buildDossier`; `vendor/makefun-game.ts` is the kit copy unchanged.
   Screenshots are real headless-Chrome renders of the game's own code
   at 1280x720; the game makes no network requests.
