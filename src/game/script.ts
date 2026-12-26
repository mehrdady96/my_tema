// The scripted race for the demo: how heavy the traffic is along the route. No live data.
import { TRACK_LENGTH } from "../shared/types.ts";

const ROUTE_KM = 48.52;

/** Traffic from 0 (empty) to 100 (full) at real kilometres. It changes smoothly from one point to the next. */
const TRAFFIC: [km: number, traffic: number][] = [
  [0, 30], // Beylikdüzü
  [9.5, 75], // Avcılar
  [15, 40], // Florya
  [22, 85], // Bahçelievler
  [29.5, 50], // Edirnekapı
  [36, 95], // Mecidiyeköy
  [42, 70], // the bridge
  [48.52, 35], // Söğütlüçeşme
];

/** How heavy the traffic is at a distance along the track, from 0 (empty) to 1 (full). */
export function trafficAt(distance: number): number {
  const km = Math.max(0, Math.min(ROUTE_KM, (distance / TRACK_LENGTH) * ROUTE_KM));
  const next = Math.max(1, TRAFFIC.findIndex(([at]) => at >= km));
  const [[fromKm, from], [toKm, to]] = [TRAFFIC[next - 1], TRAFFIC[next]];
  return (from + ((to - from) * (km - fromKm)) / (toKm - fromKm)) / 100;
}

/** Average traffic between two kilometres, from 0 to 100. */
export function averageTraffic(fromKm: number, toKm: number): number {
  let sum = 0;
  for (let i = 0; i < 100; i++) sum += trafficAt(((fromKm + ((toKm - fromKm) * (i + 0.5)) / 100) / ROUTE_KM) * TRACK_LENGTH);
  return Math.round(sum);
}
