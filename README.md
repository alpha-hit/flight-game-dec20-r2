# flight-game-dec20-r2

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/alpha-hit/flight-game-dec20-r2/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/alpha-hit/flight-game-dec20-r2/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Glasswing Pollinator — Dawn Dust Run over the Bloom Valley.** Pilot a
dragonfly-winged biplane at first light: thread golden pollen rings to load
pollen, swoop low past six giant sleeping blooms and dust them awake with
SPACE, dodge the bee guards and sideways gust ribbons, then land low and
centred on the greenhouse runway before the dawn timer runs out. Chase and
cockpit cameras, lit instruments (airspeed, altimeter, attitude, heading,
vertical speed), compass ribbon, objective arrow, course-progress rail,
combo scoring, hull/boost management, a graded debrief (S–D), and a fully
synthesised WebAudio soundscape — engine putter, wind, ring chimes, bloom
chords and bee stings. No image or audio assets: every petal, wing vein and
gauge is drawn from code, and the game runs offline from static files.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Controls:
Arrows / WASD or mouse to fly, SHIFT boost, B brake, SPACE release pollen,
C camera (chase/cockpit), P pause, M mute, R restart.

Hand-in check (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How a sortie works

1. **Thread golden rings** — each loads one pollen charge (carry up to 3);
   dead-centre passes and combos pay bonus points.
2. **Dust the blooms** — fly low and close to a sleeping giant bloom and
   press SPACE; it opens in a burst of petals for 1,500 points.
3. **Mind the valley** — bee-guard swarms sting 16% hull (near misses pay
   +120), gust ribbons shove you sideways with a warning, and the flower
   cliffs scrape.
4. **Land** — after the sixth bloom, the objective arrow swings to the
   greenhouse runway; a gentle, centred landing plus time and hull bonuses
   decide the final grade.

## Design notes (round-2 rebuild)

Three original candidates were drafted for this round and only the sharpest
was built:

1. *Kite Mail over the Shattered Coast* (ring-courier over islands) —
   rejected: the field is saturated with courier/ring entries, so it would
   read as one more of the same in a side-by-side screenshot comparison.
2. *Storm Shepherd* (herd rain clouds to dry villages with slipstream) —
   rejected: the herding verb is hard to read in a still frame and fights
   the aircraft/instruments/HUD brief.
3. *Glasswing Pollinator* (built) — freshest angle, a goal readable in five
   seconds, a complete loop (collect → dust → dodge → land), and a
   pink/gold/green dawn palette that stands apart from typical
   blue-and-orange flight screenshots.

Screenshots are real renders of the game code (`game/index.html?shot=1..4`
poses four moments of a sortie). Source layout: `game/src/config.js`
(tuning/palette), `world.js` (seeded course), `physics.js` (flight model
and rules), `render.js` (pseudo-3D valley, blooms, rings, bees, the
glasswing, cockpit), `hud.js` (instruments and screens), `audio.js`
(synthesised sound), `input.js` (keyboard/mouse/touch), `main.js` (states
and loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
