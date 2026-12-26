// Shared by the tests: test vehicles, a real race setup, and computer players.
import { readFileSync } from "node:fs";
import { TRACK_LENGTH, VEHICLES, type RaceSetup, type VehicleKind } from "../../shared/types.ts";
import { createBus, stepBus, type Bus } from "../bus.ts";
import { act, createPlayer, step, STEP, type Action, type Player } from "../player.ts";
import { averageTraffic, trafficAt } from "../script.ts";
import { createTraffic, rearOf, seeded, type Vehicle } from "../traffic.ts";

const recorded: RaceSetup = JSON.parse(readFileSync(new URL("../../../server/data/fallback.json", import.meta.url), "utf8"));
export const setupWith = (raceSeconds: number): RaceSetup => ({ ...recorded, raceSeconds });

/** The road of a real race. */
export const roadWith = (seed: number) => createTraffic(seeded(seed), averageTraffic(0, 48.52), trafficAt);

export const vehicle = (kind: VehicleKind, lane: number, home: number, id = 0, speed = 0): Vehicle => ({
  id, kind, lane, home, speed, variant: 0, sway: 0, length: VEHICLES[kind].length, height: VEHICLES[kind].height,
});

const nearby = (vehicles: Vehicle[], seconds: number, from: number, to: number) =>
  vehicles.filter((v) => {
    const rear = rearOf(v, seconds);
    return rear + v.length > from && rear < to;
  });

const finished = (p: Player, bus: Bus) => p.distance >= TRACK_LENGTH || bus.distance >= TRACK_LENGTH;
const DECIDE_EVERY = 18; // steps, 0.15 s

/** An average player: tries each key, looks one second ahead and takes the best. */
export function averagePlayer(vehicles: Vehicle[], setup: RaceSetup, useRoofs: boolean) {
  const p = createPlayer(trafficAt);
  const bus = createBus();
  const choices: Action[][] = [[], ["left"], ["right"], ["jump"], ["left", "jump"], ["right", "jump"]];
  let largestGap = 0;
  for (let steps = 0; !finished(p, bus); steps++) {
    if (steps % DECIDE_EVERY === 0) {
      const near = nearby(vehicles, p.seconds, p.distance - 10, p.distance + 45);
      let best = -Infinity;
      let chosen: Action[] = [];
      for (const actions of choices) {
        const q = { ...p };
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
    stepBus(bus, setup, p.distance, STEP);
    largestGap = Math.max(largestGap, Math.abs(p.distance - bus.distance));
  }
  const won = p.distance >= TRACK_LENGTH;
  return { won, seconds: p.seconds, crashes: p.crashes, combo: p.bestCombo, largestGap, endGap: p.distance - bus.distance };
}

/** A very good player: follows many different routes at once and keeps the furthest ones. */
export function bestPlayer(vehicles: Vehicle[], setup: RaceSetup) {
  const choices: Action[][] = [[], ["left"], ["right"], ["jump"], ["down"], ["left", "jump"], ["right", "jump"]];
  let routes = [{ p: createPlayer(trafficAt), bus: createBus() }];
  for (;;) {
    const first = routes[0];
    if (finished(first.p, first.bus)) return { won: first.p.distance >= TRACK_LENGTH, seconds: first.p.seconds };
    const near = nearby(vehicles, first.p.seconds, first.p.distance - 70, first.p.distance + 20);
    const next = new Map<string, (typeof routes)[number]>();
    for (const route of routes) {
      for (const actions of choices) {
        const p = { ...route.p };
        const bus = { ...route.bus };
        for (const a of actions) act(p, a);
        for (let i = 0; i < DECIDE_EVERY; i++) {
          step(p, near);
          stepBus(bus, setup, p.distance, STEP);
        }
        const key = [p.lane, Math.round(p.y * 2), Math.round(p.vy / 3), Math.round(p.distance)].join();
        const same = next.get(key);
        if (!same || p.distance > same.p.distance) next.set(key, { p, bus });
      }
    }
    routes = [...next.values()].sort((a, b) => b.p.distance - a.p.distance).slice(0, 80);
  }
}
