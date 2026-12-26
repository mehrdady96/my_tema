// The city around the road: light, sky, scenery and oncoming traffic. Person B owns this folder.
import * as THREE from "three";
import type { RaceSetup, Station } from "../shared/types.ts";
import { buildCity } from "./city.ts";
import { Kit, seededRandom } from "./kit.ts";
import { createMetrobus, createVehicle } from "./vehicles.ts";

export { createMetrobus, createVehicle } from "./vehicles.ts";

export interface World {
  /** Call every frame with how far the player has run, in metres. */
  update(distance: number): void;
}

const HORIZON = "#f7a982";
const SKY: [number, string][] = [[0, HORIZON], [0.1, "#f08f7c"], [0.26, "#c9608a"], [0.5, "#73478f"], [1, "#2f2a62"]];
const SKY_RADIUS = 370;
const ONCOMING_RANGE = 330;

let city: THREE.Group | undefined; // built once, reused for every race

/** Builds the city early, while the start screen is showing, so the race starts without a pause. */
export async function prepareCity(stations: Station[]): Promise<void> {
  await document.fonts.load('800 40px "Overpass Variable"', "SÖĞÜTLÜÇEŞME").catch(() => []);
  city ??= buildCity(stations);
}

export function createWorld(scene: THREE.Scene, setup: RaceSetup): World {
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 70, 330);
  scene.add(new THREE.HemisphereLight("#ffe6d2", "#77688f", 2.3));
  const sun = new THREE.DirectionalLight("#ffd9a8", 2.1);
  sun.position.set(30, 38, 26);
  scene.add(sun);

  const sky = createSky();
  scene.add(sky);
  scene.add((city ??= buildCity(setup.stations)));
  const oncoming = createOncoming(scene, setup.trafficEurope);

  let before = performance.now();
  return {
    update(distance) {
      const now = performance.now();
      const dt = Math.max(0, Math.min((now - before) / 1000, 0.1));
      before = now;
      sky.position.z = -distance;
      oncoming(distance, dt);
    },
  };
}

/** A sunset dome with a sun and a far skyline. It moves with the player, so it stays far away. */
function createSky(): THREE.Group {
  const group = new THREE.Group();
  const dome = new THREE.SphereGeometry(SKY_RADIUS, 24, 24);
  const position = dome.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const stops = SKY.map(([at, hex]) => ({ at, color: new THREE.Color(hex) }));
  for (let i = 0; i < position.count; i++) {
    const height = Math.max(0, position.getY(i) / SKY_RADIUS);
    const next = Math.max(1, stops.findIndex((s) => s.at >= height));
    const [a, b] = [stops[next - 1], stops[next]];
    color.lerpColors(a.color, b.color, (height - a.at) / (b.at - a.at)).toArray(colors, i * 3);
  }
  dome.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  // All transparent, so they are drawn last, in order, and only where no scenery covers them.
  const plain = { fog: false, depthWrite: false, transparent: true };
  const skyMesh = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ ...plain, vertexColors: true, side: THREE.BackSide }));

  const sun = new THREE.Mesh(new THREE.CircleGeometry(24, 40), new THREE.MeshBasicMaterial({ ...plain, color: "#ffe9b8" }));
  sun.position.set(46, 46, -350);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshBasicMaterial({ ...plain, color: "#ffd39a", opacity: 0.35 }));
  glow.position.set(46, 46, -352);

  const skyline = new Kit();
  const rng = seededRandom(1453);
  const haze = "#d98583";
  for (let x = -330; x < 330; x += 9 + rng() * 8) skyline.box(8 + rng() * 9, 12 + rng() * 20, 1, x, -6, 0, haze);
  for (const [x, s] of [[-150, 1.5], [-62, 1.1], [96, 1.7], [210, 1.2]]) {
    skyline.box(26 * s, 22 * s, 1, x, -6, 0, haze).dome(11 * s, x, 15 * s, 0, haze);
    for (const dx of [-19, 19]) skyline.box(1.5 * s, 38 * s, 1, x + dx * s, -6, 0, haze).cylinder(0.05, 1.2 * s, 7 * s, x + dx * s, 38 * s - 6, 0, haze, 5);
  }
  const far = new THREE.Mesh(skyline.geometry(), new THREE.MeshBasicMaterial({ ...plain, vertexColors: true }));
  far.position.z = -345;

  [skyMesh, glow, sun, far].forEach((mesh, i) => {
    mesh.renderOrder = i - 10;
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  return group;
}

/** Traffic on the other side of the road. Fuller and slower when İBB says the city is busy. */
function createOncoming(scene: THREE.Scene, traffic: number) {
  const rng = seededRandom(5);
  const jam = Math.max(0, Math.min(1, traffic / 100));
  const lanes = [-20.4, -24.3, -28];
  const perLane = Math.round(5 + jam * 9);
  const movers: { mesh: THREE.Object3D; at: number; speed: number }[] = [];
  for (const [lane, x] of lanes.entries()) {
    for (let i = 0; i < perLane; i++) {
      const kind = (["car", "car", "taxi", "car", "dolmus", "truck", "cityBus"] as const)[Math.floor(rng() * 7)];
      const mesh = createVehicle(kind, Math.floor(rng() * 7));
      mesh.rotation.y = Math.PI;
      mesh.position.x = x;
      movers.push({ mesh, at: ((i + rng() * 0.35) / perLane) * ONCOMING_RANGE, speed: 17 - jam * 13 + lane });
    }
  }
  for (const at of [90, 250]) {
    const mesh = createMetrobus("BEYLİKDÜZÜ");
    mesh.rotation.y = Math.PI;
    mesh.position.x = -16;
    movers.push({ mesh, at, speed: 15 });
  }
  for (const m of movers) scene.add(m.mesh);

  return (distance: number, dt: number) => {
    for (const m of movers) {
      const behind = distance - 25;
      m.at = behind + THREE.MathUtils.euclideanModulo(m.at - m.speed * dt - behind, ONCOMING_RANGE);
      m.mesh.position.z = -m.at;
    }
  };
}

