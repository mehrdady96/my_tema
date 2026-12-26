// The city around the road. Person B owns this folder.
import * as THREE from "three";
import { BUS_LANE_X, LANES_X, TRACK_LENGTH, type RaceSetup } from "../shared/types.ts";

export interface World {
  /** Call every frame with how far the player has run, in metres. */
  update(distance: number): void;
}

export function createWorld(scene: THREE.Scene, _setup: RaceSetup): World {
  scene.background = new THREE.Color("#f0906a");
  scene.fog = new THREE.Fog("#f0906a", 60, 260);
  scene.add(new THREE.HemisphereLight("#ffe3c2", "#4a4468", 2.2));
  const sun = new THREE.DirectionalLight("#fff0d8", 2);
  sun.position.set(20, 40, 15);
  scene.add(sun);

  const length = TRACK_LENGTH + 600;
  const strip = (x: number, width: number, color: string, y: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshLambertMaterial({ color }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, -length / 2 + 100);
    scene.add(mesh);
  };
  strip(0, 400, "#7d8a5c", -0.05);
  strip(0, 10.4, "#3c3d49", 0);
  strip(BUS_LANE_X, 4.4, "#5a5160", 0);
  strip(-5.5, 0.5, "#d8d2c4", 0.02);
  strip(5.2, 0.2, "#ffffff", 0.02);

  const dashes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.02, 3),
    new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    60,
  );
  dashes.frustumCulled = false;
  scene.add(dashes);
  const matrix = new THREE.Matrix4();
  const lines = [(LANES_X[0] + LANES_X[1]) / 2, (LANES_X[1] + LANES_X[2]) / 2];

  return {
    update(distance) {
      const first = Math.floor(distance / 10) * 10 - 20;
      for (let i = 0; i < 60; i++) {
        matrix.setPosition(lines[i % 2], 0.02, -(first + Math.floor(i / 2) * 10));
        dashes.setMatrixAt(i, matrix);
      }
      dashes.instanceMatrix.needsUpdate = true;
    },
  };
}
