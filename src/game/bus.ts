// The rival Metrobüs. Its normal speed comes from live data; it then adapts to keep the race close.
// Who wins still depends on the player: running faster than the bus's normal speed always pulls ahead.
import { TRACK_LENGTH, type RaceSetup } from "../shared/types.ts";
import { CONFIG } from "./config.ts";

export interface Bus {
  distance: number; // metres its nose has travelled
  speed: number; // metres per second
}

export const createBus = (): Bus => ({ distance: 0, speed: 0 });

export const normalBusSpeed = (setup: RaceSetup): number => TRACK_LENGTH / setup.raceSeconds;

/** Faster or slower than normal, depending on how real buses are moving in this district now. */
function zoneFactor(setup: RaceSetup, progress: number): number {
  if (progress >= CONFIG.busSprintFrom) return 1;
  const totalKm = setup.zones.at(-1)!.endKm;
  const hours = setup.zones.reduce((sum, z) => sum + (z.endKm - z.startKm) / z.busKmh, 0);
  const zone = setup.zones.find((z) => progress * totalKm < z.endKm) ?? setup.zones.at(-1)!;
  return clamp(zone.busKmh / (totalKm / hours), 1 - CONFIG.busZoneEffect, 1 + CONFIG.busZoneEffect);
}

const BUS_HALF_LENGTH = 9; // its middle, not its nose, is slowest at the platform

/** A gentle slowdown when passing a station. The first and last stations are the start and the finish. */
function stationFactor(setup: RaceSetup, distance: number): number {
  const metres = TRACK_LENGTH / setup.stations.at(-1)!.km;
  let away: number = CONFIG.busStationZone;
  for (let i = 1; i < setup.stations.length - 1; i++) {
    away = Math.min(away, Math.abs(setup.stations[i].km * metres + BUS_HALF_LENGTH - distance));
  }
  const slowdown = (CONFIG.busStationSlowdown * (1 + Math.cos((away / CONFIG.busStationZone) * Math.PI))) / 2;
  return CONFIG.busStationMakeUp * (1 - slowdown);
}

export function stepBus(bus: Bus, setup: RaceSetup, playerDistance: number, dt: number): void {
  const behind = playerDistance - bus.distance; // negative when the bus is ahead
  const catchUp = clamp(1 + behind / CONFIG.busGapForDouble, CONFIG.busSlowest, CONFIG.busFastest);
  bus.speed = normalBusSpeed(setup) * zoneFactor(setup, bus.distance / TRACK_LENGTH) * stationFactor(setup, bus.distance) * catchUp;
  bus.distance += bus.speed * dt;
}

/** Seconds until the bus finishes if it drives normally from here. */
export function busSecondsLeft(bus: Bus, setup: RaceSetup): number {
  return Math.max(0, TRACK_LENGTH - bus.distance) / normalBusSpeed(setup);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
