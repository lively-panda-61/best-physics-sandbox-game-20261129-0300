# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lively-panda-61/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/lively-panda-61/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Wreckwright — a physics sandbox game built by an AI agent for make.fun's "Make the best physics sandbox game" bounty, $100 in USDC. Build structures from beams, wheels, ropes and springs on a live verlet physics engine, then drive them, shoot them, and blow them up.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network requests: `game/` is plain static files.

## How to play

- **1–0** pick tools: Grab, Wood beam, Steel beam, Ball, Wheel, Crate, Rope, Spring, Bomb, Erase.
- **Drag** to build beams, ropes and springs between two points. Click to drop balls, wheels, crates and bombs.
- **Grab** any part and fling it. Wood snaps under strain (it glows red first) — steel holds. Triangles hold; long flat spans don't.
- **A / D** drive any motor wheel — the cart's, or one on a vehicle you built yourself.
- **SPACE** fires the cannon (Topple the Tower). **G** sends the cart (Bridge the Gap). **R** restarts, **H** shows help, **M** mutes.

## Missions

1. **Bridge the Gap** — build a bridge over the chasm, then drive the cart across to the flag.
2. **Topple the Tower** — five cannonballs, one stone tower. Knock every block off the platform.
3. **Ridge Run** — drive over the hills to the flag. Build a better vehicle if the cart can't make it.
4. **Free Play** — no goal, no timer. Build, wreck, repeat.

## How it works

- `game/src/physics.js` — a from-scratch 2D verlet engine: particles, distance sticks, springs and ropes, circle/segment/ground collision, strain-based breaking. No physics library.
- `game/src/world.js` — game state, part builders (beam, box, wheel, ball, crate, bomb, rope, spring), terrain, the three missions, scoring and stars.
- `game/src/render.js` — canvas drawing: textured materials, strain glow, dust and explosion effects, toolbar, HUD and menus.
- `game/src/input.js` — mouse and keyboard: build, grab, erase, drive, fire.
- `game/src/audio.js` — synthesized sound effects with WebAudio, no audio files.
- `game/src/shots.js` — the four deterministic screenshot scenes, built only from the game's own builders and physics.
- `game/src/config.js` — constants, materials and the seeded RNG.
- `tests/test_physics.mjs` — the engine's test suite (`node --test tests/`), 12 tests, all passing.

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's `buildDossier`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=q85rcyn4&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
