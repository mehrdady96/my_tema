// The player's character: a cheerful gentleman with a fez, a moustache and baggy trousers.
// Built from simple shapes. He stands on y = 0, faces -z, and fits about 0.8 x 1.8 x 0.8 m.
// Only for looks: jumping and crashing are decided in player.ts.
import * as THREE from "three";
import { Kit, flatMaterial } from "../world/kit.ts";

const NAVY = "#2b3354";
const GOLD = "#d9a441";
const CREAM = "#f6ecd2";
const SASH = "#9c1f30";
const BROWN = "#74492f";
const SKIN = "#f0b48c";
const HAIR = "#2b1d18";
const FEZ = "#b81f2c";
const BLACK = "#1d1a1f";

const MIDDLE = 0.9; // he flips around this height
const HIP = 0.6;
const SHOULDER = 1.13;
const OPENING = 0.55; // half the width of the open jacket front, in radians
const outline = new THREE.MeshBasicMaterial({ color: "#1a1216", side: THREE.BackSide });

type Point = [number, number, number];

const ball = (rx: number, ry: number, rz: number) => new THREE.SphereGeometry(1, 16, 12).scale(rx, ry, rz);
const tube = (points: Point[], radius: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 14, radius, 6);

/** Turns a finished kit into a mesh with a thin dark outline, like the drawing. */
function part(kit: Kit): THREE.Mesh {
  const geometry = kit.geometry();
  const mesh = new THREE.Mesh(geometry, flatMaterial);
  const shell = geometry.clone();
  const { position, normal } = shell.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, position.getX(i) + normal.getX(i) * 0.012, position.getY(i) + normal.getY(i) * 0.012, position.getZ(i) + normal.getZ(i) * 0.012);
  }
  mesh.add(new THREE.Mesh(shell, outline));
  return mesh;
}

/** The jacket's outside, from hem to neck: [radius, height]. */
const JACKET: [number, number][] = [[0.37, 0.56], [0.375, 0.7], [0.36, 0.86], [0.325, 1.02], [0.26, 1.15], [0.13, 1.23]];
const DEPTH = 0.88; // he is a little wider than he is deep

function jacketRadius(y: number): number {
  const i = Math.max(1, JACKET.findIndex(([, height]) => height >= y));
  const [[r1, y1], [r2, y2]] = [JACKET[i - 1], JACKET[i]];
  return THREE.MathUtils.lerp(r1, r2, (y - y1) / (y2 - y1));
}

/** A point on the jacket. Angle 0 is his back, π is his front. */
function onJacket(angle: number, y: number, out = 0.008): Point {
  const r = jacketRadius(y) + out;
  return [Math.sin(angle) * r, y, Math.cos(angle) * r * DEPTH];
}

function torso(): THREE.Mesh {
  const k = new Kit();
  const lathe = (points: [number, number][], start = 0, length = Math.PI * 2) =>
    new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 28, start, length).scale(1, 1, DEPTH);
  const open: [number, number] = [Math.PI + OPENING, Math.PI * 2 - OPENING * 2];

  k.add(lathe(JACKET.map(([r, y]) => [r - 0.02, y])), CREAM, 0, 0, 0); // shirt
  k.add(lathe([[0.36, 0.6], [0.372, 0.66], [0.372, 0.76], [0.355, 0.8]], Math.PI - OPENING, OPENING * 2), SASH, 0, 0, 0); // front only, or it shows through the jacket
  k.add(lathe(JACKET, ...open), NAVY, 0, 0, 0);
  k.add(lathe([[0.378, 0.56], [0.383, 0.565], [0.385, 0.6], [0.377, 0.605]], ...open), GOLD, 0, 0, 0);
  k.add(ball(0.33, 0.2, 0.3), BROWN, 0, 0.56, 0); // top of the trousers
  k.add(new THREE.CylinderGeometry(0.13, 0.15, 0.07, 18), NAVY, 0, 1.235, 0);
  k.add(new THREE.TorusGeometry(0.135, 0.014, 6, 20).rotateX(Math.PI / 2), GOLD, 0, 1.265, 0);

  // Gold edges down both sides of the opening
  const heights = [0.58, 0.7, 0.82, 0.94, 1.06, 1.15, 1.21];
  for (const side of [-1, 1]) {
    k.add(tube(heights.map((y) => onJacket(Math.PI + side * OPENING, y)), 0.016), GOLD, 0, 0, 0);
  }
  // Embroidery: curls beside the opening, and mirrored curls on his back, which is what the player sees
  const curl = (angle: number, y: number, side: number, size: number) => {
    const points: Point[] = [];
    for (let i = 0; i <= 12; i++) {
      const turn = (i / 12) * Math.PI * 1.7;
      const r = size * (1 - i / 17);
      points.push(onJacket(angle + (side * Math.sin(turn) * r) / 0.34, y - Math.cos(turn) * r));
    }
    k.add(tube(points, 0.011), GOLD, 0, 0, 0);
  };
  for (const side of [-1, 1]) {
    for (const [i, y] of [0.7, 0.81, 0.92, 1.03].entries()) curl(Math.PI + side * (OPENING + 0.24), y, i % 2 ? side : -side, 0.05);
    curl(side * 0.2, 0.71, side, 0.075);
    curl(side * 0.19, 0.87, side, 0.062);
    curl(side * 0.18, 1.01, side, 0.05);
    curl(side * 0.75, 0.69, -side, 0.055);
  }
  k.add(tube([0.62, 0.75, 0.9, 1.05, 1.14].map((y) => onJacket(0, y)), 0.011), GOLD, 0, 0, 0);

  const mesh = part(k);
  mesh.position.y = -MIDDLE;
  return mesh;
}

function head(): { group: THREE.Group; tassel: THREE.Object3D } {
  const k = new Kit(); // y = 0 is the neck
  k.add(ball(0.205, 0.19, 0.195), SKIN, 0, 0.16, 0);
  k.add(ball(0.15, 0.09, 0.13), SKIN, 0, 0.06, -0.05); // chin
  k.add(ball(0.21, 0.17, 0.17), HAIR, 0, 0.19, 0.045);
  for (const side of [-1, 1]) {
    k.add(ball(0.035, 0.055, 0.035), SKIN, side * 0.215, 0.14, -0.005);
    k.add(ball(0.03, 0.07, 0.03), HAIR, side * 0.19, 0.16, -0.055); // sideburns
    k.add(ball(0.04, 0.045, 0.02), "#ffffff", side * 0.075, 0.2, -0.175);
    k.add(ball(0.02, 0.026, 0.012), BLACK, side * 0.07, 0.2, -0.194);
    k.add(tube([[side * 0.03, 0.262, -0.182], [side * 0.08, 0.285, -0.176], [side * 0.135, 0.262, -0.15]], 0.014), HAIR, 0, 0, 0);
    // Moustache, wide enough to see from behind
    k.add(tube([[0, 0.105, -0.215], [side * 0.08, 0.085, -0.215], [side * 0.17, 0.08, -0.175], [side * 0.235, 0.11, -0.13], [side * 0.245, 0.15, -0.12]], 0.022), HAIR, 0, 0, 0);
  }
  k.add(ball(0.045, 0.042, 0.045), "#e89f78", 0, 0.145, -0.215);
  k.add(ball(0.04, 0.018, 0.015), "#8f2a2a", 0, 0.06, -0.175);

  const group = new THREE.Group();
  group.add(part(k));

  const fez = new Kit();
  fez.add(new THREE.CylinderGeometry(0.135, 0.175, 0.22, 20), FEZ, 0, 0.11, 0);
  fez.add(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 8), BLACK, 0, 0.23, 0);
  const hat = part(fez);
  hat.position.set(0, 0.27, 0.015);
  hat.rotation.z = -0.12;
  group.add(hat);

  const strands = new Kit(); // hangs from the edge of the fez
  strands.add(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), BLACK, 0, -0.06, 0);
  strands.add(ball(0.024, 0.024, 0.024), GOLD, 0, -0.13, 0);
  strands.add(new THREE.CylinderGeometry(0.02, 0.036, 0.13, 8), BLACK, 0, -0.2, 0);
  const tassel = new THREE.Group();
  tassel.add(part(strands));
  tassel.position.set(-0.1, 0.225, 0.11);
  hat.add(tassel);
  hat.add(new THREE.Mesh(new Kit().add(tube([[0, 0.235, 0], [-0.06, 0.24, 0.065], [-0.1, 0.225, 0.11]], 0.009), BLACK, 0, 0, 0).geometry(), flatMaterial));

  group.position.y = 1.24 - MIDDLE;
  return { group, tassel };
}

/** An arm bent at the elbow, hanging from the shoulder. */
function arm(side: number): THREE.Mesh {
  const k = new Kit();
  k.add(ball(0.095, 0.095, 0.095), NAVY, 0, 0, 0);
  k.add(tube([[0, 0, 0], [side * 0.035, -0.13, 0.01], [side * 0.03, -0.22, -0.04], [0, -0.22, -0.16]], 0.078), NAVY, 0, 0, 0);
  const cuff = (z: number, r: number, l: number, color: string) => k.add(new THREE.CylinderGeometry(r, r, l, 14).rotateX(Math.PI / 2), color, 0, -0.22, z);
  cuff(-0.17, 0.092, 0.09, NAVY);
  cuff(-0.128, 0.096, 0.016, GOLD);
  cuff(-0.17, 0.095, 0.02, GOLD);
  cuff(-0.212, 0.096, 0.016, GOLD);
  k.add(ball(0.06, 0.06, 0.065), SKIN, 0, -0.22, -0.26);
  k.add(ball(0.02, 0.035, 0.02), SKIN, -side * 0.03, -0.17, -0.27);
  const mesh = part(k);
  mesh.position.set(side * 0.31, SHOULDER - MIDDLE, 0);
  return mesh;
}

function leg(side: number): THREE.Mesh {
  const k = new Kit(); // y = 0 is the hip
  k.add(ball(0.185, 0.23, 0.21), BROWN, 0, -0.14, 0);
  k.add(new THREE.CylinderGeometry(0.15, 0.095, 0.09, 14), BROWN, 0, -0.34, 0);
  k.add(new THREE.CylinderGeometry(0.062, 0.055, 0.16, 12), CREAM, 0, -0.45, 0);
  k.add(ball(0.078, 0.06, 0.15), BLACK, 0, -0.54, -0.045);
  k.add(new THREE.BoxGeometry(0.13, 0.03, 0.09), BLACK, 0, -0.585, 0.05);
  k.add(new THREE.BoxGeometry(0.075, 0.02, 0.05), GOLD, 0, -0.485, -0.085);
  const mesh = part(k);
  mesh.position.set(side * 0.165, HIP - MIDDLE, 0);
  return mesh;
}

export interface Pose {
  speed: number; // metres per second
  inAir: boolean;
  stumbling: boolean; // just after a crash
}

export function createRunner() {
  const group = new THREE.Group(); // stands on his feet
  const body = new THREE.Group(); // turns around his middle
  body.position.y = MIDDLE;
  group.add(body);

  const { group: headGroup, tassel } = head();
  const [leftArm, rightArm] = [arm(-1), arm(1)];
  const [leftLeg, rightLeg] = [leg(-1), leg(1)];
  body.add(torso(), headGroup, leftArm, rightArm, leftLeg, rightLeg);

  let stride = 0;
  let air = 0; // 0 running, 1 jumping; changes smoothly
  return {
    group,
    body,
    update(dt: number, { speed, inAir, stumbling }: Pose) {
      stride += speed * dt * 0.85;
      air += ((inAir ? 1 : 0) - air) * (1 - Math.exp(-18 * dt));
      const swing = Math.sin(stride);
      const run = 1 - air;

      leftLeg.rotation.x = swing * 0.95 * run + 0.9 * air;
      rightLeg.rotation.x = -swing * 0.95 * run - 0.5 * air;
      leftArm.rotation.x = -swing * 0.9 * run + 1.9 * air;
      rightArm.rotation.x = swing * 0.9 * run + 1.9 * air;
      const wide = 0.12 + 0.55 * air + (stumbling ? 0.9 + Math.sin(stride * 4) * 0.3 : 0);
      leftArm.rotation.z = -wide;
      rightArm.rotation.z = wide;

      body.position.y = MIDDLE + Math.abs(Math.cos(stride)) * 0.05 * run;
      body.rotation.z = Math.sin(stride) * 0.05 * run;
      headGroup.rotation.x = stumbling ? 0.3 : 0;
      tassel.rotation.x = -0.25 - Math.abs(swing) * 0.35 - air * 0.8;
      tassel.rotation.z = swing * 0.3;
    },
  };
}
