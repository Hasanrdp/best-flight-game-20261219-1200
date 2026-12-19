# TIDELINE — Monsoon Mail Pilot

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Hasanrdp/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Hasanrdp/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Entry for the [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200) bounty on make.fun.

Dawn, twelve volcanic isles, one coral mail plane, and the monsoon turning.
Fly six sorties over a teal archipelago: thread eight gold mail rings north
to Far Post, skim Lantern Cay at rooftop height, ride Volcano Ibu's thermal
on a whisper of throttle, drop the mail sack over Salt Chapel, punch through
three storm gates in a gusting crosswind, and put her down gentle on the
Far Post strip. Fuel burns, hull bends, a slow wing stalls, and the thermals
over warm water are free altitude if you can find them.

## Play

Serve `game/` with any static server and open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No network, no build step, no dependencies: a software 3D renderer on a 2D
canvas, synthesised engine and wind sound, seeded scenery.

## Controls

- **Enter / click** — take off · **1–6** — choose a sortie
- **↑ ↓** pitch · **← →** bank · **W/S** throttle · **A/D** rudder
- **Hold mouse** — steer with the pointer
- **C** — chase / cockpit view (lit instrument panel) · **Space** — drop mail / brake
- **P** pause · **M** mute · **R** restart the sortie

The HUD always shows altitude, airspeed in knots, heading on a compass tape,
climb rate, attitude, throttle, fuel, hull, an archipelago chart, and a
bearing arrow to the current objective.

## Layout

- `game/index.html` — the page; loads only files under `game/`
- `game/src/world.js` — twelve isles, rings, thermals, strips, six missions
- `game/src/flight.js` — throttle, stall, gusts, thermals, fuel, hull, landings
- `game/src/render.js` — dawn sky, sea, isles, rings, aircraft, cockpit
- `game/src/hud.js` — instruments, mission card, chart, menus
- `game/src/input.js` / `game/src/audio.js` — keyboard+mouse, synthesised sound
- `game/src/main.js` — sortie loop, scoring, deterministic screenshot poses
- `main.ts` — hand-in: copies `game/` and `screenshots/` out, writes the dossier
- `vendor/makefun-game.ts` — the kit library, copied unchanged
- `screenshots/` — four real renders of the game's own code (`?shot=cover|rings|cockpit|landing`)

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
