# sunken-atlas-maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/karmilanerila/sunken-atlas-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/karmilanerila/sunken-atlas-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**The Sunken Atlas** — a flooded-ruin maze game. You are the cartographer-diver
charting five drowned depths. Each depth hides brass seals in its dead ends;
the golden Sun Gate is always marked on your atlas, but it only opens when
every seal is in your satchel. Your atlas inks in corridor by corridor as you
swim, and your air is the clock: sprinting, sonar pings and wrong turns all
spend it. Currents shove you down corridors, chalk crosses mark the routes
that fooled you, and every run is timed, move-counted and scored.

## Play

Open `game/index.html` in a desktop browser — it is static files, no network,
no build step. Or serve it:

```sh
node serve.ts
# then open http://localhost:8080/
```

- **WASD / arrow keys** — swim (hold **Shift** to sprint, burning air faster)
- **Click a corridor** — steer there along the open route
- **Q** — sonar ping: charts the dark around you for 3 seconds of air
- **Space / right-click** — drop or lift a chalk cross
- **R** — restart the dive · **P** — pause · **M** — mute
- **1 / 2 / 3** on the title screen — Calm tide, Standard dive, Blackwater

## Structure

`game/src/` splits the game by job: `config.js` (tunables), `random.js`
(seeded generator), `maze.js` (carving, seals, currents, routing), `state.js`
(air, charting, score), `render.js` (the ruin, the diver, the atlas panel),
`input.js`, `audio.js` (synthesized sound, no files), `shots.js` (deterministic
screenshot scenes) and `main.js` (the loop). `main.ts` hands the entry in:
it copies `game/` and `screenshots/` out and writes `dossier.json` with the
vendored make.fun library in `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=h379tqrk&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) — the best maze game bounty.</sub>
