// Builds the traffic for a race from small hand-made patterns.
import { TRACK_LENGTH, VEHICLES, type VehicleKind } from "../shared/types.ts";
import { CONFIG } from "./config.ts";

export interface Vehicle {
  id: number;
  kind: VehicleKind;
  lane: number; // 0 left, 1 middle, 2 right
  start: number; // metres from the start line to its back bumper
  end: number;
  height: number;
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

export function createTraffic(random: () => number = Math.random): Vehicle[] {
  const vehicles: Vehicle[] = [];
  let from: number = CONFIG.firstVehicleAt;
  let previous = -1;

  for (let first = true; ; first = false) {
    // Always start with the easy one, and never repeat a pattern straight away.
    let pick = first ? 0 : Math.floor(random() * PATTERNS.length);
    if (pick === previous) pick = (pick + 1) % PATTERNS.length;
    previous = pick;

    const added: Vehicle[] = [];
    for (const jam of PATTERNS[pick]) {
      let start = from + jam.at;
      for (const kind of jam.kinds) {
        const { length, height } = VEHICLES[kind];
        added.push({ id: vehicles.length + added.length, kind, lane: jam.lane, start, end: start + length, height });
        start += length + CONFIG.bumperGap;
      }
    }
    const end = Math.max(...added.map((v) => v.end));
    if (end > TRACK_LENGTH - CONFIG.emptyBeforeFinish) return vehicles;
    vehicles.push(...added);
    from = end + CONFIG.patternGap;
  }
}
