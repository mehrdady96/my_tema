// Builds the traffic for a race from small hand-made patterns, and says where each vehicle is at any moment.
import { TRACK_LENGTH, VEHICLES, type VehicleKind } from "../shared/types.ts";
import { CONFIG } from "./config.ts";

export interface Vehicle {
  id: number;
  kind: VehicleKind;
  lane: number; // 0 left, 1 middle, 2 right
  variant: number; // which paint colour
  home: number; // metres from the start line to its back bumper when the race begins
  length: number;
  height: number;
  speed: number; // metres per second
  sway: number; // where its jam is in the stop-and-go rhythm. Vehicles in one jam share it
}

/** Metres from the start line to the back bumper, some seconds into the race. */
export function rearOf(v: Vehicle, seconds: number): number {
  const rhythm = (seconds / CONFIG.trafficSwaySeconds) * Math.PI * 2;
  return v.home + v.speed * seconds + v.sway * Math.sin(rhythm + v.sway * 9);
}

/** Repeatable random numbers: the same seed always gives the same road. */
export function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** A line of vehicles, bumper to bumper, in one lane. */
interface Jam {
  lane: number;
  at: number; // metres from the start of the pattern
  kinds: VehicleKind[];
}

const PATTERNS: Jam[][] = [
  // One easy jam
  [{ lane: 1, at: 0, kinds: ["car", "taxi", "car", "car", "taxi"] }],
  // Jump from one jam to the next
  [
    { lane: 0, at: 0, kinds: ["car", "car", "taxi", "car"] },
    { lane: 0, at: 32, kinds: ["taxi", "car", "car", "car"] },
  ],
  // Change lanes on the roofs, left to right
  [
    { lane: 0, at: 0, kinds: ["car", "taxi", "car", "car"] },
    { lane: 1, at: 13, kinds: ["car", "car", "taxi", "car", "car"] },
    { lane: 2, at: 32, kinds: ["taxi", "car", "car", "car"] },
  ],
  // Stairs: car, dolmuş, truck
  [
    { lane: 1, at: 0, kinds: ["car", "car", "car", "dolmus", "dolmus", "dolmus", "truck", "truck"] },
    { lane: 2, at: 26, kinds: ["car", "taxi", "car"] },
  ],
  // Trucks on both sides, cars in the middle
  [
    { lane: 0, at: 0, kinds: ["truck", "truck", "truck"] },
    { lane: 1, at: 0, kinds: ["car", "taxi", "car", "car", "car"] },
    { lane: 2, at: 0, kinds: ["truck", "truck", "truck"] },
  ],
  // Dolmuş line, with an easier taxi line opposite
  [
    { lane: 2, at: 0, kinds: ["dolmus", "dolmus", "dolmus", "dolmus", "dolmus"] },
    { lane: 0, at: 8, kinds: ["taxi", "taxi", "taxi", "taxi"] },
  ],
  // Full jam: every lane is jumpable
  [
    { lane: 0, at: 0, kinds: ["car", "car", "taxi", "car", "car"] },
    { lane: 1, at: 0, kinds: ["taxi", "car", "car", "dolmus", "dolmus"] },
    { lane: 2, at: 0, kinds: ["car", "car", "car", "taxi", "car"] },
  ],
  // City buses to weave around
  [
    { lane: 0, at: 0, kinds: ["cityBus"] },
    { lane: 2, at: 0, kinds: ["cityBus"] },
    { lane: 1, at: 34, kinds: ["cityBus"] },
    { lane: 2, at: 34, kinds: ["car", "taxi", "car"] },
  ],
];

/**
 * trafficIndex sets how fast all cars drive: 0 is an empty road with fast cars, 100 is full and slow.
 * trafficAt says how close together the jams are at each distance, from 0 (empty) to 1 (full).
 */
export function createTraffic(random: () => number, trafficIndex: number, trafficAt: (distance: number) => number = () => 1): Vehicle[] {
  const full = Math.max(0, Math.min(1, trafficIndex / 100));
  const speed = CONFIG.trafficSpeedEmpty + (CONFIG.trafficSpeedFull - CONFIG.trafficSpeedEmpty) * full;
  const vehicles: Vehicle[] = [];
  let from: number = CONFIG.firstVehicleAt;
  let previous = -1;

  for (let first = true; ; first = false) {
    // Always start with the easy one, and never repeat a pattern straight away.
    let pick = first ? 0 : Math.floor(random() * PATTERNS.length);
    if (pick === previous) pick = (pick + 1) % PATTERNS.length;
    previous = pick;

    const added: Vehicle[] = [];
    let end = from;
    for (const jam of PATTERNS[pick]) {
      let home = from + jam.at;
      const sway = (random() * 2 - 1) * CONFIG.trafficSway;
      for (const kind of jam.kinds) {
        const { length, height } = VEHICLES[kind];
        const id = vehicles.length + added.length;
        added.push({ id, kind, lane: jam.lane, variant: Math.floor(random() * 7), home, length, height, speed, sway });
        end = Math.max(end, home + length);
        home += length + CONFIG.bumperGap;
      }
    }
    if (end > TRACK_LENGTH) return vehicles;
    vehicles.push(...added);
    from = end + CONFIG.patternGapEmpty + (CONFIG.patternGap - CONFIG.patternGapEmpty) * trafficAt(end);
  }
}
