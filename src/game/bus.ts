// The rival Metrobüs. It drives faster than the player between stations and slows down at every station.
// To keep the race close, it hurries when it is behind and waits longer at stations when it is ahead.
import { TRACK_LENGTH, type RaceSetup, type Station } from "../shared/types.ts";
import { CONFIG } from "./config.ts";

export interface Bus {
  distance: number; // metres its nose has travelled
  speed: number; // metres per second
}

export const createBus = (): Bus => ({ distance: 0, speed: 0 });

interface Timetable {
  atStation: Float32Array; // for every metre: 0 between stations, 1 in the middle of a platform
  timeTo: Float32Array; // for every metre: time needed to get there at a top speed of 1
}
const timetables = new WeakMap<Station[], Timetable>();

function timetableOf(stations: Station[]): Timetable {
  let table = timetables.get(stations);
  if (table) return table;
  const metres = TRACK_LENGTH / stations.at(-1)!.km;
  // The first and last stations are the start and the finish. The nose is half a bus ahead of its middle.
  const stops = stations.slice(1, -1).map((s) => s.km * metres + CONFIG.busHalfLength);
  table = { atStation: new Float32Array(TRACK_LENGTH + 1), timeTo: new Float32Array(TRACK_LENGTH + 1) };
  for (let d = 0; d <= TRACK_LENGTH; d++) {
    const away = Math.min(...stops.map((stop) => Math.abs(stop - d)), CONFIG.busStationZone);
    table.atStation[d] = (1 + Math.cos((away / CONFIG.busStationZone) * Math.PI)) / 2;
    if (d > 0) table.timeTo[d] = table.timeTo[d - 1] + 1 / (1 - CONFIG.busStationSlowdown * table.atStation[d]);
  }
  timetables.set(stations, table);
  return table;
}

/** Speed between stations, chosen so that a race without any catching up takes raceSeconds. */
export const topBusSpeed = (setup: RaceSetup): number => timetableOf(setup.stations).timeTo[TRACK_LENGTH] / setup.raceSeconds;

export function stepBus(bus: Bus, setup: RaceSetup, playerDistance: number, dt: number): void {
  const behind = playerDistance - bus.distance; // negative when the bus is ahead
  // Some stretches, like the bridge, have no stations, so it also eases off a little when it is far ahead.
  const farAhead = clamp((-behind - CONFIG.busGapForLongestWait) / CONFIG.busGapForLongestWait, 0, 1);
  const hurry = clamp(1 + behind / CONFIG.busGapForDouble, 1, CONFIG.busFastest) * (1 - CONFIG.busEaseOff * farAhead);
  const wait = clamp(-behind / CONFIG.busGapForLongestWait, 0, 1);
  const slowdown = CONFIG.busStationSlowdown + (CONFIG.busLongestWait - CONFIG.busStationSlowdown) * wait;
  const { atStation } = timetableOf(setup.stations);
  bus.speed = topBusSpeed(setup) * hurry * (1 - slowdown * atStation[Math.min(TRACK_LENGTH, Math.round(bus.distance))]);
  bus.distance += bus.speed * dt;
}

/** Seconds until the bus finishes if it keeps to its timetable from here. */
export function busSecondsLeft(bus: Bus, setup: RaceSetup): number {
  const { timeTo } = timetableOf(setup.stations);
  return (timeTo[TRACK_LENGTH] - timeTo[Math.min(TRACK_LENGTH, Math.round(bus.distance))]) / topBusSpeed(setup);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
