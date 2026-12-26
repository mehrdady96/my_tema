// A tour of the city without the game, for checking the scenery: /city.html?km=38&speed=20
import * as THREE from "three";
import "../ui/style.css";
import { BUS_LANE_X, LANES_X, TRACK_LENGTH, type RaceSetup, type VehicleKind } from "../shared/types.ts";
import { createMetrobus, createVehicle, createWorld } from "./index.ts";

const params = new URLSearchParams(location.search);
const setup: RaceSetup = await (await fetch("/api/race")).json();
await document.fonts.load('800 40px "Overpass Variable"', "SÖĞÜTLÜÇEŞME");

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.querySelector("#stage")!.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
const started = performance.now();
const world = createWorld(scene, setup);
const buildMs = Math.round(performance.now() - started);

const kinds: VehicleKind[] = ["car", "taxi", "dolmus", "truck", "cityBus", "car"];
const cars = Array.from({ length: 24 }, (_, i) => {
  const mesh = createVehicle(kinds[i % kinds.length], i);
  mesh.position.x = LANES_X[i % 3];
  scene.add(mesh);
  return mesh;
});
const bus = createMetrobus();
bus.position.x = BUS_LANE_X;
scene.add(bus);

const resize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
resize();
addEventListener("resize", resize);

const totalKm = setup.stations.at(-1)!.km;
let distance = ((Number(params.get("km")) || 0) / totalKm) * TRACK_LENGTH;
const speed = Number(params.get("speed") ?? 20);

function draw(dt: number) {
  distance = (distance + speed * dt) % TRACK_LENGTH;
  cars.forEach((car, i) => (car.position.z = -(Math.floor(distance / 12) * 12 + 14 + i * 12)));
  bus.position.z = -distance - 22;
  camera.position.set(0, 5, -distance + 8);
  camera.lookAt(0, 1.5, -distance - 8);
  world.update(distance);
  renderer.render(scene, camera);
}

/** For checks from the console: jump somewhere and measure the cost of drawing it. */
Object.assign(window, {
  jump(km: number) {
    distance = (km / totalKm) * TRACK_LENGTH;
    draw(0);
    return { buildMs, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
  },
});

let before = performance.now();
renderer.setAnimationLoop((now) => {
  draw(Math.max(0, Math.min((now - before) / 1000, 0.1)));
  before = now;
});
