// The rules of running, jumping, landing and crashing. No graphics here, so it can be tested on its own.
import { LANES_X } from "../shared/types.ts";
import { CONFIG } from "./config.ts";
import { rearOf, type Vehicle } from "./traffic.ts";

export type Action = "left" | "right" | "jump" | "down";

/** What happened in a step, for effects and the problem log. */
export type PlayerEvent = { type: "jump" } | { type: "land"; roof?: Vehicle } | { type: "crash"; into: Vehicle; side: boolean };

export interface Player {
  seconds: number; // since the race began; also decides where the traffic is
  distance: number;
  lane: number; // the lane the player is heading for
  bodyLane: number; // the lane the player is actually in
  x: number;
  y: number; // height of the feet
  vy: number;
  standing: boolean;
  fromRoof: boolean; // last touched a roof, so runs at roof speed even in the air
  roofId: number; // last roof touched, -1 after touching the ground
  lateJump: number;
  earlyJump: number;
  slowFor: number;
  slowSpeed: number; // speed while slowFor lasts
  safeFor: number;
  ghost: boolean; // passes through vehicles after a crash
  combo: number;
  bestCombo: number;
  crashes: number;
  trafficAt: (distance: number) => number; // how heavy the traffic is, 0 to 1
}

export const createPlayer = (trafficAt: Player["trafficAt"] = () => 0): Player => ({
  seconds: 0,
  distance: 0,
  lane: 1,
  bodyLane: 1,
  x: LANES_X[1],
  y: 0,
  vy: 0,
  standing: true,
  fromRoof: false,
  roofId: -1,
  lateJump: 0,
  earlyJump: 0,
  slowFor: 0,
  slowSpeed: 0,
  safeFor: 0,
  ghost: false,
  combo: 0,
  bestCombo: 0,
  crashes: 0,
  trafficAt,
});

/** Movement is always calculated in steps this small, so slow and fast phones play the same race. */
export const STEP = 1 / 120;
const REACH = 0.4; // half the player's depth, in metres

export function act(p: Player, action: Action): void {
  if (action === "left") p.lane = Math.max(0, p.lane - 1);
  if (action === "right") p.lane = Math.min(LANES_X.length - 1, p.lane + 1);
  if (action === "jump") p.earlyJump = CONFIG.earlyJumpSeconds;
  if (action === "down" && !p.standing) p.vy = Math.min(p.vy, -CONFIG.dropSpeed);
}

export function speedOf(p: Player): number {
  if (p.slowFor > 0) return p.slowSpeed;
  if (p.fromRoof) return CONFIG.roofSpeed;
  return CONFIG.groundSpeed * (1 - CONFIG.trafficSlowdown * p.trafficAt(p.distance));
}

/** The vehicle in a lane at a distance, or up to some metres further ahead. */
export function vehicleAt(vehicles: Vehicle[], lane: number, distance: number, seconds: number, ahead = 0): Vehicle | undefined {
  return vehicles.find((v) => {
    if (v.lane !== lane || Math.abs(v.home + v.speed * seconds - distance) > 40) return false; // quick check first
    const rear = rearOf(v, seconds);
    return distance + ahead > rear - REACH && distance < rear + v.length + REACH;
  });
}

/** Moves the player forward by one STEP. */
export function step(p: Player, vehicles: Vehicle[]): PlayerEvent | undefined {
  let event: PlayerEvent | undefined;
  p.seconds += STEP;
  p.distance += speedOf(p) * STEP;
  p.slowFor = Math.max(0, p.slowFor - STEP);
  p.safeFor = Math.max(0, p.safeFor - STEP);

  // Sideways
  const sideways = ((LANES_X[1] - LANES_X[0]) / CONFIG.laneChangeSeconds) * STEP;
  const toGo = LANES_X[p.lane] - p.x;
  p.x += Math.sign(toGo) * Math.min(Math.abs(toGo), sideways);
  const laneBefore = p.bodyLane;
  for (let i = 0; i < LANES_X.length; i++) {
    if (Math.abs(p.x - LANES_X[i]) < Math.abs(p.x - LANES_X[p.bodyLane])) p.bodyLane = i;
  }

  // Up and down
  if (p.earlyJump > 0 && (p.standing || p.lateJump > 0)) {
    p.vy = CONFIG.jumpSpeed;
    p.standing = false;
    p.earlyJump = 0;
    p.lateJump = 0;
    event = { type: "jump" };
  }
  p.earlyJump = Math.max(0, p.earlyJump - STEP);
  p.lateJump = Math.max(0, p.lateJump - STEP);
  p.y += p.vy * STEP - (CONFIG.gravity * STEP * STEP) / 2;
  p.vy -= CONFIG.gravity * STEP;

  // Crash into the back or the side of a vehicle
  let vehicle = vehicleAt(vehicles, p.bodyLane, p.distance, p.seconds);
  let tooLow = vehicle !== undefined && p.y < vehicle.height - CONFIG.landingHelp;
  if (p.ghost && p.safeFor === 0) {
    // Wait for free space ahead, or protection could end between two cars and cause a second crash.
    const next = vehicleAt(vehicles, p.bodyLane, p.distance, p.seconds, CONFIG.protectionClearAhead);
    if (!next || p.y >= next.height - CONFIG.landingHelp) p.ghost = false;
  }
  if (vehicle && tooLow && !p.ghost) {
    const side = p.bodyLane !== laneBefore;
    event = { type: "crash", into: vehicle, side };
    p.crashes++;
    p.combo = 0;
    p.fromRoof = false;
    p.roofId = -1;
    p.slowFor = CONFIG.crashSeconds;
    // After hitting the back of a car, stay behind it instead of sliding into it.
    p.slowSpeed = CONFIG.groundSpeed * CONFIG.crashSpeedFactor;
    if (!side) p.slowSpeed = Math.min(p.slowSpeed, vehicle.speed);
    p.safeFor = CONFIG.crashSeconds + CONFIG.protectionSeconds;
    p.ghost = true;
    if (side) {
      // Hit the side: bounce back to the lane we came from.
      p.lane = laneBefore;
      p.bodyLane = laneBefore;
      vehicle = vehicleAt(vehicles, p.bodyLane, p.distance, p.seconds);
      tooLow = vehicle !== undefined && p.y < vehicle.height - CONFIG.landingHelp;
    }
  }

  // Landing
  const roof = vehicle && !tooLow ? vehicle : undefined;
  const floor = roof ? roof.height : 0;
  if (p.vy <= 0 && p.y <= floor) {
    if (!event && p.vy < -4) event = { type: "land", roof }; // ignores the tiny drops between cars
    p.y = floor;
    p.vy = 0;
    p.standing = true;
    p.fromRoof = roof !== undefined;
    if (!roof) {
      p.combo = 0;
      p.roofId = -1;
    } else if (roof.id !== p.roofId) {
      p.roofId = roof.id;
      p.combo++;
      p.bestCombo = Math.max(p.bestCombo, p.combo);
    }
  } else if (p.standing) {
    p.standing = false;
    p.lateJump = CONFIG.lateJumpSeconds;
  }
  return event;
}
