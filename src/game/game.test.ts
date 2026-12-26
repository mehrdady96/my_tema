// Checks the rules without a browser. Run with: node --test src/game/
import assert from "node:assert/strict";
import { test } from "node:test";
import { TRACK_LENGTH, VEHICLES, type VehicleKind } from "../shared/types.ts";
import { CONFIG } from "./config.ts";
import { act, createPlayer, step, STEP, type Action, type Player } from "./player.ts";
import { createTraffic, type Vehicle } from "./traffic.ts";

const vehicle = (kind: VehicleKind, lane: number, start: number, id = 0): Vehicle => ({
  id, kind, lane, start, end: start + VEHICLES[kind].length, height: VEHICLES[kind].height,
});

/** Runs until a distance, pressing keys at given distances. Reports the highest roof stood on. */
function run(vehicles: Vehicle[], until: number, keys: [number, Action][] = []) {
  const p = createPlayer();
  const todo = [...keys];
  let highest = 0;
  while (p.distance < until) {
    while (todo.length && p.distance >= todo[0][0]) act(p, todo.shift()![1]);
    step(p, vehicles);
    if (p.standing) highest = Math.max(highest, p.y);
  }
  return { p, highest };
}

/** Can any jump from the ground land on this vehicle? */
const reachable = (kind: VehicleKind) =>
  Array.from({ length: 40 }, (_, i) => run([vehicle(kind, 1, 50)], 80, [[30 + i / 2, "jump"]]))
    .some((r) => r.p.crashes === 0 && r.highest === VEHICLES[kind].height);

/** Repeatable random numbers. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test("cars and vans can be reached from the ground, trucks cannot", () => {
  assert.ok(reachable("car"));
  assert.ok(reachable("dolmus"));
  assert.ok(!reachable("truck"));
});

test("a truck can be reached from a car", () => {
  const road = [vehicle("car", 1, 50, 0), vehicle("car", 1, 55.4, 1), vehicle("truck", 1, 64, 2)];
  const { p, highest } = run(road, 72, [[40, "jump"], [55, "jump"]]);
  assert.equal(p.crashes, 0);
  assert.equal(highest, 3.2);
});

test("a jam can be run across without jumping, and each roof adds to the combo", () => {
  const road = [0, 1, 2, 3].map((i) => vehicle("car", 1, 50 + i * 5.4, i));
  const { p } = run(road, 70, [[40, "jump"]]);
  assert.equal(p.crashes, 0);
  assert.equal(p.combo, 4);
  assert.equal(run(road, 100, [[40, "jump"]]).p.combo, 0);
});

test("a jump can land anywhere on a jam, even between two cars", () => {
  const road = [0, 1, 2, 3, 4, 5].map((i) => vehicle("car", 1, 50 + i * (4.4 + CONFIG.bumperGap), i));
  for (let at = 60; at < 66; at += 0.1) {
    assert.equal(run(road, 80, [[40, "jump"], [at, "jump"]]).p.crashes, 0, `roof jump at ${at}`);
    assert.equal(run(road, 80, [[40, "jump"], [at, "jump"], [at + 8, "down"]]).p.crashes, 0, `drop at ${at}`);
  }
});

test("a crash costs about 28 metres and does not end the run", () => {
  const p = createPlayer();
  const seconds = 8;
  for (let i = 0; i < seconds / STEP; i++) step(p, [vehicle("car", 1, 50)]);
  assert.equal(p.crashes, 1);
  assert.equal(p.ghost, false);
  const lost = seconds * CONFIG.groundSpeed - p.distance;
  assert.ok(lost > 26 && lost < 30, `lost ${lost}`);
});

test("hitting the side of a truck bounces back to the same lane", () => {
  const { p } = run([vehicle("truck", 2, 50)], 57, [[53, "right"]]);
  assert.equal(p.crashes, 1);
  assert.equal(p.lane, 1);
});

test("traffic never blocks all three lanes with tall vehicles", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const tall = createTraffic(seeded(seed)).filter((v) => v.height > 3);
    for (const a of tall) {
      const lanes = new Set(tall.filter((b) => b.start < a.end + 9 && b.end > a.start - 9).map((b) => b.lane));
      assert.ok(lanes.size < 3, `seed ${seed} at ${a.start}`);
    }
  }
});

/** A computer player that tries each key, looks one second ahead and takes the best. */
function playRace(vehicles: Vehicle[], useRoofs: boolean) {
  const p = createPlayer();
  let steps = 0;
  let roofSteps = 0;
  const choices: Action[][] = [[], ["left"], ["right"], ["jump"], ["left", "jump"], ["right", "jump"]];
  while (p.distance < TRACK_LENGTH && steps * STEP < 250) {
    if (steps % 18 === 0) {
      const near = vehicles.filter((v) => v.end > p.distance - 5 && v.start < p.distance + 45);
      let best = -Infinity;
      let chosen: Action[] = [];
      for (const actions of choices) {
        const q: Player = { ...p };
        for (const a of actions) act(q, a);
        let roof = 0;
        for (let i = 0; i < 120; i++) {
          step(q, near);
          if (q.fromRoof) roof++;
        }
        const score = (p.crashes - q.crashes) * 1000 + (useRoofs ? roof : -roof) - actions.length;
        if (score > best) [best, chosen] = [score, actions];
      }
      for (const a of chosen) act(p, a);
    }
    step(p, vehicles);
    steps++;
    if (p.fromRoof) roofSteps++;
  }
  return { seconds: steps * STEP, crashes: p.crashes, roof: roofSteps / steps, combo: p.bestCombo };
}

/** The fastest finish found by following many different routes at once. */
function bestTime(vehicles: Vehicle[]) {
  const choices: Action[][] = [[], ["left"], ["right"], ["jump"], ["down"], ["left", "jump"], ["right", "jump"]];
  let routes = [createPlayer()];
  for (let steps = 0; steps * STEP < 250; steps += 18) {
    const furthest = Math.max(...routes.map((r) => r.distance));
    if (furthest >= TRACK_LENGTH) return { seconds: steps * STEP, crashes: routes[0].crashes };
    const near = vehicles.filter((v) => v.end > furthest - 60 && v.start < furthest + 10);
    const next = new Map<string, Player>();
    for (const route of routes) {
      for (const actions of choices) {
        const q = { ...route };
        for (const a of actions) act(q, a);
        for (let i = 0; i < 18; i++) step(q, near);
        const key = [q.lane, Math.round(q.y * 2), Math.round(q.vy / 3), Math.round(q.distance)].join();
        const same = next.get(key);
        if (!same || q.distance > same.distance) next.set(key, q);
      }
    }
    routes = [...next.values()].sort((a, b) => b.distance - a.distance).slice(0, 80);
  }
  return { seconds: Infinity, crashes: 0 };
}

test("a normal race is usually won by using roofs and always lost by avoiding them", () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const vehicles = createTraffic(seeded(seed));
    const roofs = playRace(vehicles, true);
    const ground = playRace(vehicles, false);
    if (seed <= 5) {
      console.log(
        `road ${seed}: roofs ${roofs.seconds.toFixed(1)} s, ${roofs.crashes} crashes, ` +
          `${(roofs.roof * 100).toFixed(0)}% on roofs, combo ${roofs.combo} | ground ${ground.seconds.toFixed(1)} s`,
      );
    }
    if (roofs.seconds < 180) wins++;
    assert.ok(ground.seconds > 180, `road ${seed}: ground took ${ground.seconds}`);
  }
  console.log(`average player wins ${wins} of 20`);
  assert.ok(wins >= 16);
});

test("even the shortest race can be won on every road", () => {
  const times = Array.from({ length: 10 }, (_, i) => bestTime(createTraffic(seeded(i + 1))).seconds);
  console.log(`best possible: ${times.map((s) => s.toFixed(1)).join(", ")} s`);
  assert.ok(Math.max(...times) < 170);
});
