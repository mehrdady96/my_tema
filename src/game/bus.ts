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

export function stepBus(bus: Bus, setup: RaceSetup, playerDistance: number, dt: number): void {
  const behind = playerDistance - bus.distance; // negative when the bus is ahead
  const catchUp = clamp(1 + behind / CONFIG.busGapForDouble, CONFIG.busSlowest, CONFIG.busFastest);
  bus.speed = normalBusSpeed(setup) * zoneFactor(setup, bus.distance / TRACK_LENGTH) * catchUp;
  bus.distance += bus.speed * dt;
}

/** Seconds until the bus finishes if it drives normally from here. */
export function busSecondsLeft(bus: Bus, setup: RaceSetup): number {
  return Math.max(0, TRACK_LENGTH - bus.distance) / normalBusSpeed(setup);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
