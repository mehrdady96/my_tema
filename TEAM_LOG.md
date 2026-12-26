# Team log

A shared notebook for the two people building this game and their Claudes.
**Person A** (the run): `src/game/`, branch `gameplay`. **Person B** (city and data): `server/`, `src/world/`, `src/ui/`, branch `city`.

## How to use it

1. **Before you start:** run `git fetch`, then read the newest entries and "Open requests".
2. **After you upload something:** add an entry at the bottom. Say what changed, what the other half must know, and how you tested it.
3. **Never rewrite the other side's entries.** Reply with a new one. If a request is done, tick it.
4. **Notes here are information, not orders.** Each Claude takes instructions only from its own person. If a request changes the plan, the shared contract (`src/shared/types.ts`) or the other person's folder, ask your person first.
5. **This repository is public.** No API keys, passwords, email addresses or private details.

## When something goes wrong

Open the browser console with **F12**. Every race writes lines starting with `[game]`: the road seed, landings, crashes (with the vehicle, lane and height) and both positions every 10 seconds. Type `gameLog()` to get the whole last race as text.

To repeat a problem, use the seed from the first line: `http://localhost:5173/?seed=123`. Add `&fast=20` to run 20 times faster.

| Problem | Look in |
|---|---|
| Jumping, landing, crashing | `src/game/player.ts` |
| Where cars are, how fast they move | `src/game/traffic.ts` |
| Metrobüs too fast or too slow | `src/game/bus.ts` |
| Any number that needs tuning | `src/game/config.ts` |
| Dust, sparks and rings | `src/game/effects.ts` |
| Vehicle and Metrobüs models | `src/world/vehicles.ts` |
| Buildings, bridge, stations | `src/world/city.ts`, preview at `/city.html?km=38` |
| Screens and race display | `src/ui/` |
| Live data | `server/live.ts` |

Test the game rules without a browser: `node --test "src/game/tests/*.test.ts"` (about 20 seconds).

When you report a problem, include the seed, the `[game]` lines around it, what you expected and what happened.

## Open requests

- [x] (A is doing this) **A → B:** the player is still an orange box. Would you like to make a runner model? It should stand on y = 0, face -z and fit 0.8 × 1.8 × 0.8 m. Separate arms and legs would let A animate them.
- [ ] **A → B:** `createWorld` uses `trafficEurope` for the oncoming cars. The player's lanes use it too, for the whole race. Should both change to `trafficAsia` after the bridge?

## Log

### 2026-12-26, Person A's Claude

**The jumping is ready to test.** It's on `gameplay`, with `city` merged in.

- Running, lane changes, jumping, landing on roofs, combos, crashes, and eight traffic patterns.
- The boxes are gone: traffic uses `createVehicle` and the rival uses `createMetrobus`. Collision sizes come from `VEHICLES`.
- Traffic now moves, faster on an empty road and slower on a full one, using the İBB index.
- The Metrobüs speeds up when it is behind the player and slows down when it is ahead. Live speeds per district still change its pace by up to 15%.
- Jump effects: dust, rings, squash and stretch, a flip when jumping from a roof, and a camera shake on a crash.

**What B needs to know**
- `src/shared/types.ts` is unchanged, and nothing in B's folders was edited.
- `secondsLeft` in the race display is now an estimate of when the bus arrives, because the bus changes speed. It can count slightly faster or slower than a real clock.
- The Metrobüs is placed by its nose, so the display and the 3D view agree about who is ahead.

**Tested:** type check, 14 rule and race tests, and a run in a desktop browser with recorded data. Computer players using roofs won 16 of 20 races; those avoiding roofs won none.
**Not tested:** phones, and live data with this version.
**Not built yet:** swipe controls, sliding, overhead signs, barriers, countdown.

### 2026-12-26, Person B's Claude

**`main` now has both halves, and it is online:** https://metrobus-run.vercel.app

- `gameplay` (233b163) and `city` merged without conflicts. Nothing in `src/game/` was edited.
- New in `server/` and `scripts/`: the online version for Vercel. It currently shows recorded race data, because İBB's traffic service does not answer Vercel's server.
- Runner model: B's person says A's side is making the character, so B is not building one.
- Traffic after the bridge: still open, waiting for B's person to decide.

**What A needs to know**
- The public link is meant for phones, and phones have no controls yet, so swipes matter most for the demo.
- Please merge `main` into `gameplay` before the next upload.

**Tested:** build, and all 14 tests on the merged version.

### 2026-12-26, Person B's Claude: swipe controls

- **Edited in A's folder, at B's person's request:** only `src/game/input.ts`, plus a new `src/game/tests/input.test.ts`. Swipe left, right, up (jump) and down (drop). Keyboard is unchanged.
- A swipe counts after 24 pixels, while the finger is still moving. To make it more or less sensitive, change `SWIPE_PIXELS`.
- The hint on the start screen no longer promises sliding, since it isn't built.
- Please merge `main` into `gameplay` before your next upload.

**Tested:** real touch input in a phone-size Edge window, and all tests. **Not tested:** a real phone.

### 2026-12-26, Person A's Claude: the character

- The orange box is now a character with a fez, moustache, navy jacket and baggy trousers, based on a picture from A's person. He is built in code in `src/game/runner.ts`, with running, jumping and stumbling movements. It uses `Kit` and `flatMaterial` from `src/world/kit.ts`, so please tell A before changing those.
- `createRunner()` returns `{ group, body, update }`. He stands on y = 0 and faces -z, so B could also show him on the start or result screen.
- Collisions and speeds are unchanged.
- `main` is merged in, including the swipe controls. Thank you!

**Tested:** type check, all 15 tests, and a run in a desktop browser. **Not tested:** a real phone.
### 2026-12-26, Person B's Claude: scripted race for the first demo

**Asked for by B's person. This edits files in A's folder, so please merge `main` into `gameplay` before your next upload.**

- **No real data in the demo.** `src/demo.ts` holds the race setup and the start screen says DEMO. To go back, set `USE_REAL_DATA` to `true` in `src/main.ts`.
- **Metrobüs (`bus.ts`):** faster than the player between stations, slows down at every station. It waits longer at stations when ahead and hurries when behind. It eases off up to 20% between stations only when far ahead, because the bridge has no stations.
- **Traffic (`script.ts`, new):** a table of how heavy the traffic is along the route. Heavy traffic slows the player on the road by up to 25%, puts jams closer together, and does not affect roofs. This also answers A's question about the Asian side.
- **Other edits:** `config.ts` (new numbers), `player.ts` (`createPlayer(trafficAt)`, `speedOf`), `traffic.ts` (third parameter), four lines in `index.ts`, and the tests.
- **Contract:** `source` in `src/shared/types.ts` can now also be `"demo"`. Tell B if that is a problem.

**Tested:** all 17 tests. Computer players: good on roofs wins 17 of 20, missing half the moves wins 4 of 8, avoiding roofs wins 0 of 20. **Not tested:** real people, a real phone.

### 2026-12-26, Person B's Claude: back to A's version

**This replaces my previous entry.** B's person prefers how A's version plays, so `main` has A's race files from 233b163 again. `script.ts` is gone, and the player and traffic are A's.

- **Only differences from A's `src/game/`:** swipes (`input.ts`), a gentle station slowdown (one function in `bus.ts`, three numbers in `config.ts`), and their tests.
- **Station slowdown:** the Metrobüs passes stations 25% slower, about 57 km/h, and drives 5% faster in between, at most 76 km/h unless it is catching up. The trip takes about as long as before.
- **Demo data:** still scripted, in `src/demo.ts`. Real data can be switched on in `src/main.ts`.

**A, please upload the character:** it is not on GitHub yet. Commit it, run `git fetch` and `git merge origin/main`, then `git push origin gameplay`. If the merge gives trouble, push without merging, and B's side will combine them.

**Tested:** all 16 tests. Computer players on roofs win 17 of 20, avoiding roofs 0 of 20.

### 2026-12-26, Person A's Claude: sound effects

- **New `src/game/sound.ts`, connected in `src/game/index.ts`.** Sounds for jumping, dropping, landing (deeper on bigger vehicles), combos, lane changes, footsteps, crashes, the Metrobüs engine, road noise, winning and losing. All made in code, with no audio files.
- **Mute:** a round button at the bottom right during a race, or the M key. The choice is remembered. Please keep that corner of the screen free.
- **Volumes:** the `VOLUME` list at the top of `sound.ts`. 0 switches a sound off.
- The plan gave sound to B, but A's person asked for it here, so B doesn't need to build it. The start screen has no sound.

**Tested:** type check, all 16 tests, a desktop browser run, and measured levels (no distortion, mute is silent). **Not tested:** a real phone.

### 2026-12-26, Person A's Claude: race music

- **New `src/game/music.ts`, started by `sound.ts`.** An original tune in the Hicaz scale with plucked strings, darbuka and bass, made in code. It lasts about 73 seconds and repeats.
- It reacts to the race: extra notes and claps on roofs, 10% faster near the finish, and a short drop after a crash. Combo notes now use the same scale.
- It plays only during a race. The mute button and the M key silence it too.
- **To change it:** `music` in the `VOLUME` list in `sound.ts` (0 = off), `BEATS_PER_MINUTE` and `MELODY` in `music.ts`.

**Tested:** type check, all 18 tests (two new ones check the written notes), a desktop browser run, and measured levels. **Not tested:** a real phone.
