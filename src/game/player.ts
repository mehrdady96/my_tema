// The rules of running, jumping, landing and crashing. No graphics here, so it can be tested on its own.
import { LANES_X } from "../shared/types.ts";
import { CONFIG } from "./config.ts";
import type { Vehicle } from "./traffic.ts";

export type Action = "left" | "right" | "jump" | "down";

export interface Player {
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
  safeFor: number;
  ghost: boolean; // passes through vehicles after a crash
  combo: number;
  bestCombo: number;
  crashes: number;
}

export const createPlayer = (): Player => ({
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
  safeFor: 0,
  ghost: false,
  combo: 0,
  bestCombo: 0,
  crashes: 0,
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
  if (p.slowFor > 0) return CONFIG.groundSpeed * CONFIG.crashSpeedFactor;
  return p.fromRoof ? CONFIG.roofSpeed : CONFIG.groundSpeed;
}

export function vehicleAt(vehicles: Vehicle[], lane: number, distance: number): Vehicle | undefined {
  return vehicles.find((v) => v.lane === lane && distance > v.start - REACH && distance < v.end + REACH);
}

/** Moves the player forward by one STEP. */
export function step(p: Player, vehicles: Vehicle[]): void {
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
  }
  p.earlyJump = Math.max(0, p.earlyJump - STEP);
  p.lateJump = Math.max(0, p.lateJump - STEP);
  p.y += p.vy * STEP - (CONFIG.gravity * STEP * STEP) / 2;
  p.vy -= CONFIG.gravity * STEP;

  // Crash into the back or the side of a vehicle
  let vehicle = vehicleAt(vehicles, p.bodyLane, p.distance);
  let tooLow = vehicle !== undefined && p.y < vehicle.height - CONFIG.landingHelp;
  if (p.ghost && p.safeFor === 0 && !tooLow) p.ghost = false;
  if (tooLow && !p.ghost) {
    p.crashes++;
    p.combo = 0;
    p.fromRoof = false;
    p.roofId = -1;
    p.slowFor = CONFIG.crashSeconds;
    p.safeFor = CONFIG.crashSeconds + CONFIG.protectionSeconds;
    p.ghost = true;
    if (p.bodyLane !== laneBefore) {
      // Hit the side: bounce back to the lane we came from.
      p.lane = laneBefore;
      p.bodyLane = laneBefore;
      vehicle = vehicleAt(vehicles, p.bodyLane, p.distance);
      tooLow = vehicle !== undefined && p.y < vehicle.height - CONFIG.landingHelp;
    }
  }

  // Landing
  const roof = vehicle && !tooLow ? vehicle : undefined;
  const floor = roof ? roof.height : 0;
  if (p.vy <= 0 && p.y <= floor) {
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
}
