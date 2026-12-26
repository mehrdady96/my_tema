// Runs one race: reads the controls, moves the player and the bus, draws, and reports the result.
import * as THREE from "three";
import {
  BUS_LANE_X,
  LANES_X,
  TRACK_LENGTH,
  VEHICLES,
  type Hud,
  type RaceResult,
  type RaceSetup,
  type VehicleKind,
} from "../shared/types.ts";
import { createWorld } from "../world/index.ts";
import { busProgressAt } from "./bus.ts";
import { listen } from "./input.ts";
import { act, createPlayer, step, STEP, vehicleAt } from "./player.ts";
import { createTraffic, type Vehicle } from "./traffic.ts";

// Plain boxes for now: [sides, roof]. Roofs are lighter because they are the road.
const COLORS: Record<VehicleKind, [string, string]> = {
  car: ["#3f7fbf", "#8fc4f2"],
  taxi: ["#e0a800", "#ffe27a"],
  dolmus: ["#2f9e77", "#8be0bf"],
  truck: ["#8a4f9e", "#cf9fe0"],
  cityBus: ["#a8443c", "#e89a92"],
};

function drawTraffic(scene: THREE.Scene, vehicles: Vehicle[]): void {
  const matrix = new THREE.Matrix4();
  for (const kind of Object.keys(COLORS) as VehicleKind[]) {
    const { width, height, length } = VEHICLES[kind];
    const group = vehicles.filter((v) => v.kind === kind);
    const [side, roof] = COLORS[kind].map((color) => new THREE.MeshLambertMaterial({ color }));
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(width, height, length),
      [side, side, roof, side, side, side],
      group.length,
    );
    mesh.frustumCulled = false;
    group.forEach((v, i) => {
      matrix.setPosition(LANES_X[v.lane], height / 2, -(v.start + v.end) / 2);
      mesh.setMatrixAt(i, matrix);
    });
    scene.add(mesh);
  }
}

export function runRace(stage: HTMLElement, setup: RaceSetup, hud: Hud): Promise<RaceResult> {
  // Add ?fast=20 to the address to run a race 20 times faster while testing.
  const fast = Number(new URLSearchParams(location.search).get("fast")) || 1;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  const world = createWorld(scene, setup);

  const vehicles = createTraffic();
  drawTraffic(scene, vehicles);

  const box = (w: number, h: number, l: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color }));
    scene.add(mesh);
    return mesh;
  };
  const runner = box(0.8, 1.8, 0.8, "#ff6b2c");
  const { width, height, length } = VEHICLES.cityBus;
  const bus = box(width, height, length, "#ff5a4e");
  bus.position.set(BUS_LANE_X, height / 2, 0);

  // A shadow under the player shows where a jump will land.
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 24),
    new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.35, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  const player = createPlayer();
  const stopListening = listen((action) => act(player, action));

  return new Promise((resolve) => {
    let seconds = 0;
    let unused = 0; // time not yet turned into steps
    let cameraX = 0;
    let cameraY = 0;
    let before = performance.now();

    renderer.setAnimationLoop((now) => {
      const dt = Math.max(0, Math.min((now - before) / 1000, 0.1));
      before = now;
      unused += dt * fast;
      while (unused >= STEP && player.distance < TRACK_LENGTH && seconds < setup.raceSeconds) {
        step(player, vehicles);
        seconds += STEP;
        unused -= STEP;
      }

      const busProgress = busProgressAt(setup, seconds);
      const playerProgress = Math.min(1, player.distance / TRACK_LENGTH);
      const z = -player.distance;

      runner.position.set(player.x, player.y + 0.9, z);
      runner.rotation.z = (player.x - LANES_X[player.lane]) * 0.12;
      runner.visible = !player.ghost || Math.floor(seconds * 10) % 2 === 0;
      const below = vehicleAt(vehicles, player.bodyLane, player.distance);
      shadow.position.set(player.x, (below && player.y >= below.height - 0.4 ? below.height : 0) + 0.04, z);
      bus.position.z = -busProgress * TRACK_LENGTH;

      const follow = 1 - Math.exp(-8 * dt);
      cameraX += (player.x * 0.7 - cameraX) * follow;
      cameraY += (player.y - cameraY) * follow;
      camera.position.set(cameraX, cameraY + 5, z + 8);
      camera.lookAt(cameraX, cameraY + 1.5, z - 8);

      world.update(player.distance);
      hud.update({
        playerProgress,
        busProgress,
        secondsLeft: setup.raceSeconds - seconds,
        onRoof: player.fromRoof,
        combo: player.combo,
        crashes: player.crashes,
      });
      renderer.render(scene, camera);

      if (playerProgress < 1 && seconds < setup.raceSeconds) return;
      renderer.setAnimationLoop(null);
      removeEventListener("resize", resize);
      stopListening();
      renderer.dispose();
      const km = playerProgress * setup.stations.at(-1)!.km;
      resolve({
        won: playerProgress >= 1,
        playerSeconds: seconds,
        busSeconds: setup.raceSeconds,
        crashes: player.crashes,
        bestCombo: player.bestCombo,
        reachedStation: setup.stations.findLast((s) => s.km <= km + 0.01)!.name,
      });
    });
  });
}
