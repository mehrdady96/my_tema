import type { RaceSetup } from "../shared/types.ts";

/** How far the Metrobüs is (0 to 1) after some seconds: slow in zones where real buses are slow now. */
export function busProgressAt(setup: RaceSetup, seconds: number): number {
  const hours = setup.zones.map((z) => (z.endKm - z.startKm) / z.busKmh);
  const totalKm = setup.zones.at(-1)!.endKm;
  let left = (seconds / setup.raceSeconds) * hours.reduce((a, b) => a + b, 0);
  for (const [i, zone] of setup.zones.entries()) {
    if (left < hours[i]) return Math.max(0, (zone.startKm + left * zone.busKmh) / totalKm);
    left -= hours[i];
  }
  return 1;
}
