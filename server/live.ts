// Fetches live Metrobüs positions (İETT) and the traffic index (İBB) once a minute,
// and turns them into the RaceSetup the game needs.
import fs from "node:fs";
import type { RaceSetup, Station, Zone } from "../src/shared/types.ts";
import fallback from "./data/fallback.json" with { type: "json" };
import route from "./data/route.json" with { type: "json" };

const FLEET_URL = "https://api.ibb.gov.tr/iett/FiloDurum/SeferGerceklesme.asmx";
const TRAFFIC_URL = "https://api.ibb.gov.tr/tkmservices/api/TrafficData/v1/TrafficIndex_Sc1_Cont";
const LINE = "34G"; // runs the whole route with over 100 buses, so one request is enough

const POLL_MS = 60_000; // İETT limits requests, so never ask more often than this
const FAILURE_PAUSE_MS = 5 * 60_000; // after a refusal or no answer, leave them alone for a while
const SAMPLE_LIFETIME_MS = 10 * 60_000; // speeds are averaged over the last 10 minutes
const LIVE_MAX_AGE_MS = 5 * 60_000; // older data is labelled "recorded"
const MIN_SAMPLES = 3;
const CACHE_DIR = process.env.VERCEL ? "/tmp" : ".cache"; // Vercel only allows writing to /tmp
const CACHE_FILE = `${CACHE_DIR}/last-race.json`;
const STATE_FILE = `${CACHE_DIR}/live-state.json`; // survives restarts, so a restart costs no extra request

interface RawBus {
  kapino: string; // door number
  enlem: string; // latitude
  boylam: string; // longitude
  guzergahkodu: string; // contains _G_ when heading to Söğütlüçeşme
  son_konum_zamani: string; // Istanbul time
}
interface Point { lat: number; lon: number }
interface BusFix { km: number; time: number }
interface SpeedSample { km: number; kmh: number; time: number }

const stations: (Station & Point)[] = route.stations;

const ZONES: Omit<Zone, "busKmh">[] = [
  { name: "Beylikdüzü", startKm: 0, endKm: 9.47, side: "europe" },
  { name: "Küçükçekmece", startKm: 9.47, endKm: 14.57, side: "europe" },
  { name: "Sefaköy", startKm: 14.57, endKm: 20.64, side: "europe" },
  { name: "İncirli", startKm: 20.64, endKm: 26.84, side: "europe" },
  { name: "Topkapı", startKm: 26.84, endKm: 30.33, side: "europe" },
  { name: "Haliç", startKm: 30.33, endKm: 35.28, side: "europe" },
  { name: "Mecidiyeköy", startKm: 35.28, endKm: 37.94, side: "europe" },
  { name: "Boğaz Köprüsü", startKm: 37.94, endKm: 42.17, side: "europe" },
  { name: "Kadıköy", startKm: 42.17, endKm: 48.52, side: "asia" },
];

interface LiveState { nextPoll: number; fixes: [string, BusFix][]; samples: SpeedSample[] }
const saved = readJson<LiveState>(STATE_FILE);
const lastFix = new Map<string, BusFix>(saved?.fixes);
let samples: SpeedSample[] = saved?.samples ?? [];
let nextPoll = saved?.nextPoll ?? 0;
let latest: RaceSetup | null = null;

/** Position along the route in km, or null when the bus is not on it. */
function kmAlongRoute(p: Point): number | null {
  const kx = 111.32 * Math.cos((p.lat * Math.PI) / 180);
  const ky = 110.57;
  let best = { distance: Infinity, km: 0 };
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1];
    const b = stations[i];
    const abx = (b.lon - a.lon) * kx, aby = (b.lat - a.lat) * ky;
    const apx = (p.lon - a.lon) * kx, apy = (p.lat - a.lat) * ky;
    const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / (abx * abx + aby * aby)));
    const distance = Math.hypot(apx - abx * t, apy - aby * t);
    if (distance < best.distance) best = { distance, km: a.km + (b.km - a.km) * t };
  }
  return best.distance < 0.8 ? best.km : null;
}

async function request(name: string, url: string, options: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  } catch (err) {
    throw new Error(`${name}: ${(err as Error).message}`);
  }
}

async function fetchBuses(): Promise<RawBus[]> {
  const res = await request("İETT buses", FLEET_URL, {
    method: "POST",
    headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: '"http://tempuri.org/GetHatOtoKonum_json"' },
    body: `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetHatOtoKonum_json xmlns="http://tempuri.org/"><HatKodu>${LINE}</HatKodu></GetHatOtoKonum_json></soap:Body></soap:Envelope>`,
  });
  const reply = await res.text();
  if (reply.includes("Rate limit exceeded")) throw new Error("İETT request limit reached");
  if (!res.ok) throw new Error(`İETT: HTTP ${res.status}`);
  const xml = reply.replaceAll("&quot;", '"').replaceAll("&amp;", "&");
  const json = xml.match(/_jsonResult>(.*?)<\/GetHat/s);
  return json ? JSON.parse(json[1]) : [];
}

async function fetchTraffic(): Promise<{ TI_An: number; TI_Av: number }> {
  const res = await request("İBB traffic", TRAFFIC_URL);
  if (!res.ok) throw new Error(`İBB traffic: HTTP ${res.status}`);
  const data = await res.json();
  if (!Number.isFinite(data.TI_An) || !Number.isFinite(data.TI_Av)) throw new Error("İBB traffic: unexpected reply");
  return data;
}

const average = (list: SpeedSample[]) => list.reduce((sum, s) => sum + s.kmh, 0) / list.length;

function zonesWithSpeeds(): Zone[] {
  const overall = average(samples);
  return ZONES.map((zone) => {
    const inZone = samples.filter((s) => s.km >= zone.startKm && s.km < zone.endKm);
    const kmh = inZone.length >= MIN_SAMPLES ? average(inZone) : overall;
    return { ...zone, busKmh: Math.round(Math.max(10, kmh)) };
  });
}

/** Real conditions move the race length a little, but every race stays winnable. */
function raceSecondsFor(minutes: number): number {
  return Math.round(Math.max(170, Math.min(190, 180 + (minutes - 80) * 0.5)));
}

export async function poll(): Promise<void> {
  const traffic = await fetchTraffic();
  const buses = await fetchBuses();
  const now = Date.now();
  let rival: { bus: string; km: number } | null = null;

  for (const bus of buses) {
    if (!bus.guzergahkodu?.includes("_G_")) continue; // only buses heading to Söğütlüçeşme
    const km = kmAlongRoute({ lat: Number(bus.enlem), lon: Number(bus.boylam) });
    const time = Date.parse(bus.son_konum_zamani.replace(" ", "T") + "+03:00");
    if (km === null || !Number.isFinite(time) || now - time > LIVE_MAX_AGE_MS) continue;

    const before = lastFix.get(bus.kapino);
    if (before && time > before.time) {
      const kmh = (km - before.km) / ((time - before.time) / 3_600_000);
      const parked = kmh < 1 && (km < 0.3 || km > 48.2); // waiting at a terminal
      if (time - before.time < 300_000 && kmh > -2 && kmh < 90 && !parked) {
        samples.push({ km: (km + before.km) / 2, kmh: Math.max(0, kmh), time });
      }
    }
    lastFix.set(bus.kapino, { km, time });
    if (!rival || km < rival.km) rival = { bus: bus.kapino, km };
  }

  samples = samples.filter((s) => now - s.time < SAMPLE_LIFETIME_MS);
  if (!rival || samples.length < 20) {
    console.log(`Live data: warming up (${samples.length} speed samples)`);
    return;
  }

  const rivalKm = rival.km;
  const zones = zonesWithSpeeds();
  const minutes = zones.reduce((sum, z) => sum + ((z.endKm - z.startKm) / z.busKmh) * 60, 0);
  latest = {
    source: "live",
    fetchedAt: new Date(now).toISOString(),
    rivalBus: rival.bus,
    rivalStation: stations.reduce((a, b) => (Math.abs(b.km - rivalKm) < Math.abs(a.km - rivalKm) ? b : a)).name,
    estimatedMinutes: Math.round(minutes),
    raceSeconds: raceSecondsFor(minutes),
    trafficEurope: traffic.TI_Av,
    trafficAsia: traffic.TI_An,
    zones,
    stations: stations.map(({ name, km }) => ({ name, km })),
  };
  fs.writeFileSync(CACHE_FILE, JSON.stringify(latest, null, 1));
  console.log(`Live data: ${samples.length} samples, trip ${latest.estimatedMinutes} min, rival ${latest.rivalBus}`);
}

/** Newest data first, then the last race saved on this machine, then the example in the project. */
export function getRaceSetup(): RaceSetup {
  const setup = latest ?? readJson<RaceSetup>(CACHE_FILE) ?? (fallback as RaceSetup);
  const fresh = Date.now() - Date.parse(setup.fetchedAt) < LIVE_MAX_AGE_MS;
  return { ...setup, source: fresh ? "live" : "recorded" };
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function saveState(): void {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const state: LiveState = { nextPoll, fixes: [...lastFix], samples };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state));
}

export async function pollAndPlanNext(): Promise<number> {
  nextPoll = Date.now() + POLL_MS;
  saveState();
  try {
    await poll();
  } catch (err) {
    nextPoll = Date.now() + FAILURE_PAUSE_MS;
    console.warn("Live data failed, using saved data:", (err as Error).message);
  }
  saveState();
  return nextPoll;
}

/** For online hosting, where nothing runs between visits: asks İETT only if a minute has passed. */
export async function pollIfDue(): Promise<void> {
  if (Date.now() >= nextPoll) await pollAndPlanNext();
}

export function startLiveData(): void {
  const wait = Math.max(0, nextPoll - Date.now());
  if (wait > 0) console.log(`Live data: next request in ${Math.round(wait / 1000)} s`);
  setTimeout(async () => {
    await pollAndPlanNext();
    startLiveData();
  }, wait);
}
