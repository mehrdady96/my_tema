// The contract between the two halves of the game. Agree together before changing it.

/** Everything a race needs, fetched once from GET /api/race before the start. */
export interface RaceSetup {
  source: "live" | "recorded" | "demo"; // demo = scripted, see src/demo.ts
  fetchedAt: string; // ISO time
  rivalBus: string; // e.g. "M3152"
  rivalStation: string; // station the rival bus was last seen near
  estimatedMinutes: number; // real trip time, e.g. 82
  raceSeconds: number; // 170 to 190, how long the Metrobüs needs if it keeps to its timetable
  trafficEurope: number; // 0 to 100
  trafficAsia: number; // 0 to 100
  zones: Zone[];
  stations: Station[];
}

export interface Zone {
  name: string;
  startKm: number;
  endKm: number;
  busKmh: number; // average Metrobüs speed in this zone
  side: "europe" | "asia";
}

export interface Station {
  name: string;
  km: number;
}

/** What the game tells the race display on every frame. */
export interface RaceState {
  playerProgress: number; // 0 to 1
  busProgress: number; // 0 to 1
  secondsLeft: number;
  onRoof: boolean;
  combo: number;
  crashes: number;
}

export interface RaceResult {
  won: boolean;
  playerSeconds: number;
  busSeconds: number;
  crashes: number;
  bestCombo: number;
  reachedStation: string;
}

/** Race display. Person B builds it, the game calls it. */
export interface Hud {
  update(state: RaceState): void;
  remove(): void;
}

/**
 * Space used by both halves, in metres:
 * the player runs from z = 0 towards z = -TRACK_LENGTH, y is up, the road surface is y = 0.
 * The Metrobüs lane is to the left of the three player lanes.
 */
export const TRACK_LENGTH = 3600;
export const LANES_X = [-3.2, 0, 3.2] as const;
export const BUS_LANE_X = -8;

export type VehicleKind = "car" | "taxi" | "dolmus" | "truck" | "cityBus";

/** Sizes for collisions and for the 3D models, in metres. */
export const VEHICLES: Record<VehicleKind, { height: number; width: number; length: number }> = {
  car: { height: 1.4, width: 1.9, length: 4.4 },
  taxi: { height: 1.4, width: 1.9, length: 4.4 },
  dolmus: { height: 2.2, width: 2.1, length: 5.6 },
  truck: { height: 3.2, width: 2.5, length: 9 },
  cityBus: { height: 3.2, width: 2.5, length: 12 },
};
