// Checks jumping, landing, crashing, traffic and the bus. Run all tests with: node --test "src/game/tests/*.test.ts"
import assert from "node:assert/strict";
import { test } from "node:test";
import { VEHICLES, type VehicleKind } from "../../shared/types.ts";
import { createBus, normalBusSpeed, stepBus } from "../bus.ts";
import { CONFIG } from "../config.ts";
import { act, createPlayer, step, STEP, type Action } from "../player.ts";
import { createTraffic, rearOf, seeded, type Vehicle } from "../traffic.ts";
import { setupWith, vehicle } from "./helpers.ts";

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
const reachable = (kind: VehicleKind, speed: number) =>
  Array.from({ length: 80 }, (_, i) => run([vehicle(kind, 1, 50, 0, speed)], 110, [[30 + i / 2, "jump"]]))
    .some((r) => r.p.crashes === 0 && r.highest === VEHICLES[kind].height);

const jam = (speed: number) => Array.from({ length: 12 }, (_, i) => vehicle("car", 1, 50 + i * (4.4 + CONFIG.bumperGap), i, speed));

for (const speed of [0, 4, 7]) {
  test(`cars and vans can be reached from the ground, trucks cannot (traffic at ${speed} m/s)`, () => {
    assert.ok(reachable("car", speed));
    assert.ok(reachable("dolmus", speed));
    assert.ok(!reachable("truck", speed));
  });

  test(`a jam works as one long roof, wherever you land (traffic at ${speed} m/s)`, () => {
    const p = createPlayer();
    while (!p.standing || p.y === 0) {
      if (50 + p.seconds * speed - p.distance < 7) act(p, "jump");
      step(p, jam(speed));
      assert.equal(p.crashes, 0);
    }
    for (let wait = 0; wait < 0.5; wait += 0.01) {
      for (const drop of [false, true]) {
        const q = { ...p };
        for (let t = 0; t < wait; t += STEP) step(q, jam(speed));
        act(q, "jump");
        for (let t = 0; t < 0.4; t += STEP) step(q, jam(speed));
        if (drop) act(q, "down");
        for (let t = 0; t < 0.5; t += STEP) step(q, jam(speed));
        assert.equal(q.crashes, 0, `jump after ${wait.toFixed(2)} s, drop ${drop}`);
        assert.ok(q.combo > 1);
      }
    }
  });
}

test("a truck can be reached from a car", () => {
  const road = [vehicle("car", 1, 50, 0), vehicle("car", 1, 55.4, 1), vehicle("truck", 1, 64, 2)];
  const { p, highest } = run(road, 72, [[40, "jump"], [55, "jump"]]);
  assert.equal(p.crashes, 0);
  assert.equal(highest, 3.2);
});

test("a crash costs about 30 metres, and one jam causes only one crash", () => {
  for (const speed of [CONFIG.trafficSpeedFull, 4, CONFIG.trafficSpeedEmpty]) {
    const p = createPlayer();
    const seconds = 14;
    for (let i = 0; i < seconds / STEP; i++) step(p, jam(speed).slice(0, 5));
    assert.equal(p.crashes, 1);
    assert.equal(p.ghost, false);
    const lost = seconds * CONFIG.groundSpeed - p.distance;
    assert.ok(lost > 26 && lost < 33, `lost ${lost}`);
  }
});

test("hitting the side of a truck bounces back to the same lane", () => {
  const { p } = run([vehicle("truck", 2, 50)], 57, [[53, "right"]]);
  assert.equal(p.crashes, 1);
  assert.equal(p.lane, 1);
});

test("moving traffic never overlaps and never blocks all three lanes with tall vehicles", () => {
  for (let seed = 1; seed <= 100; seed++) {
    const traffic = createTraffic(seeded(seed), 70);
    for (const seconds of [0, 1.7, 60, 143.2]) {
      const now = traffic.map((v) => ({ lane: v.lane, tall: v.height > 3, rear: rearOf(v, seconds), front: rearOf(v, seconds) + v.length }));
      for (const lane of [0, 1, 2]) {
        const line = now.filter((v) => v.lane === lane).sort((a, b) => a.rear - b.rear);
        for (let i = 1; i < line.length; i++) assert.ok(line[i].rear > line[i - 1].front + 0.5, `seed ${seed} overlap`);
      }
      const tall = now.filter((v) => v.tall);
      for (const a of tall) {
        const lanes = new Set(tall.filter((b) => b.rear < a.front + 7 && b.front > a.rear - 7).map((b) => b.lane));
        assert.ok(lanes.size < 3, `seed ${seed} blocked at ${a.rear}`);
      }
    }
  }
});

test("the bus speeds up when behind and slows down when ahead", () => {
  const setup = setupWith(180);
  const speedWhen = (playerAhead: number) => {
    const bus = { ...createBus(), distance: 3300 }; // the sprint, where live speeds do not apply, and between two stations
    stepBus(bus, setup, bus.distance + playerAhead, STEP);
    return Number((bus.speed / normalBusSpeed(setup) / CONFIG.busStationMakeUp).toFixed(6));
  };
  assert.equal(speedWhen(0), 1);
  assert.ok(speedWhen(20) > 1.1);
  assert.ok(speedWhen(-20) < 0.9);
  assert.equal(speedWhen(500), CONFIG.busFastest);
  assert.equal(speedWhen(-500), CONFIG.busSlowest);
});

test("the bus slows down gently at stations", () => {
  const setup = setupWith(180);
  const station = setup.stations.find((s) => s.name === "UZUNÇAYIR")!;
  const bus = { ...createBus(), distance: (station.km / setup.stations.at(-1)!.km) * 3600 + 9 };
  stepBus(bus, setup, bus.distance, STEP);
  const share = bus.speed / normalBusSpeed(setup);
  assert.ok(share > 0.7 && share < 0.85, `${share}`);
});
