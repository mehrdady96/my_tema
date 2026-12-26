// PLACEHOLDER. Person A owns this folder and replaces the inside of runRace().
// Keep the function's shape: it gets the page area, the race data and the display, and resolves with the result.
// It only drives a yellow block forward so the rest of the game can be tested.
import * as THREE from "three";
import { BUS_LANE_X, TRACK_LENGTH, VEHICLES, type Hud, type RaceResult, type RaceSetup } from "../shared/types.ts";
import { createWorld } from "../world/index.ts";
import { busProgressAt } from "./bus.ts";

export function runRace(stage: HTMLElement, setup: RaceSetup, hud: Hud): Promise<RaceResult> {
  // Add ?fast=20 to the address to run a race 20 times faster while testing.
  const fast = Number(new URLSearchParams(location.search).get("fast")) || 1;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  const world = createWorld(scene, setup);

  const box = (w: number, h: number, l: number, color: string) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color }));
    mesh.position.y = h / 2;
    scene.add(mesh);
    return mesh;
  };
  const player = box(0.8, 1.8, 0.8, "#ffd23f");
  const { width, height, length } = VEHICLES.cityBus;
  const bus = box(width, height, length, "#ff5a4e");
  bus.position.x = BUS_LANE_X;

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  return new Promise((resolve) => {
    let seconds = 0;
    let distance = 0;
    let before = performance.now();

    renderer.setAnimationLoop((now) => {
      const dt = Math.max(0, Math.min((now - before) / 1000, 0.1)) * fast;
      before = now;
      seconds += dt;
      distance += 20.5 * dt;

      const busProgress = busProgressAt(setup, seconds);
      const playerProgress = Math.min(1, distance / TRACK_LENGTH);
      player.position.z = -distance;
      bus.position.z = -busProgress * TRACK_LENGTH;
      camera.position.set(0, 5, -distance + 8);
      camera.lookAt(0, 1.5, -distance - 8);
      world.update(distance);
      hud.update({ playerProgress, busProgress, secondsLeft: setup.raceSeconds - seconds, onRoof: false, combo: 0, crashes: 0 });
      renderer.render(scene, camera);

      if (playerProgress < 1 && busProgress < 1) return;
      renderer.setAnimationLoop(null);
      removeEventListener("resize", resize);
      renderer.dispose();
      const km = playerProgress * setup.stations.at(-1)!.km;
      resolve({
        won: playerProgress >= 1,
        playerSeconds: seconds,
        busSeconds: setup.raceSeconds,
        crashes: 0,
        bestCombo: 0,
        reachedStation: setup.stations.findLast((s) => s.km <= km + 0.01)!.name,
      });
    });
  });
}
