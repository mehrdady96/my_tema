// The race used for the demo. Everything here is scripted: no İBB or İETT data except the real station list.
import route from "../server/data/route.json" with { type: "json" };
import { averageTraffic } from "./game/script.ts";
import type { RaceSetup } from "./shared/types.ts";

const BRIDGE_KM = 42.17; // the Asian side starts here
const stations = route.stations.map(({ name, km }) => ({ name, km }));

export const demoSetup: RaceSetup = {
  source: "demo",
  fetchedAt: new Date().toISOString(),
  rivalBus: "34G",
  rivalStation: stations[0].name,
  estimatedMinutes: 82, // about how long the real trip took on 26 December 2026
  raceSeconds: 188,
  trafficEurope: averageTraffic(0, BRIDGE_KM),
  trafficAsia: averageTraffic(BRIDGE_KM, stations.at(-1)!.km),
  zones: [],
  stations,
};
