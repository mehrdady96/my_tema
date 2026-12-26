// The race used for the demo. Everything here is scripted: no İBB or İETT data except the real station list.
import route from "../server/data/route.json" with { type: "json" };
import type { RaceSetup } from "./shared/types.ts";

const stations = route.stations.map(({ name, km }) => ({ name, km }));

export const demoSetup: RaceSetup = {
  source: "demo",
  fetchedAt: new Date().toISOString(),
  rivalBus: "34G",
  rivalStation: stations[0].name,
  estimatedMinutes: 82, // about how long the real trip took on 26 December 2026
  raceSeconds: 180,
  trafficEurope: 65,
  trafficAsia: 52,
  // One zone, so the Metrobüs keeps the same normal speed all the way.
  zones: [{ name: "E-5", startKm: 0, endKm: stations.at(-1)!.km, busKmh: 36, side: "europe" }],
  stations,
};
