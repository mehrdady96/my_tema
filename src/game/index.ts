// Runs one race: reads the controls, moves the player, traffic and bus, draws, and reports the result.
//
// Where to look when something is wrong:
//   jumping, landing, crashing      player.ts
//   where cars are, their speed     traffic.ts
//   the Metrobüs is too fast/slow   bus.ts
//   any number                      config.ts
//   dust and rings                  effects.ts
//   how the character looks, moves  runner.ts
//   sounds and the mute button      sound.ts
//   the tune                        music.ts
//   what happened in the last race  F12 console, lines starting with [game] (log.ts)
//
// Testing help in the address: ?seed=123 repeats a road, ?fast=20 runs 20 times faster.
import * as THREE from "three";
import { BUS_LANE_X, LANES_X, TRACK_LENGTH, type Hud, type RaceResult, type RaceSetup } from "../shared/types.ts";
import { createMetrobus, createVehicle, createWorld } from "../world/index.ts";
import { METROBUS } from "../world/vehicles.ts";
import { busSecondsLeft, createBus, stepBus } from "./bus.ts";
import { createEffects } from "./effects.ts";
import { listen } from "./input.ts";
import { clearLog, log } from "./log.ts";
import { act, createPlayer, speedOf, step, STEP, vehicleAt, type PlayerEvent } from "./player.ts";
import { createRunner } from "./runner.ts";
import { startRaceSound } from "./sound.ts";
import { createTraffic, rearOf, seeded, type Vehicle } from "./traffic.ts";

const SEE_AHEAD = 320; // metres; the city's fog hides everything further away
const SEE_BEHIND = 25;
const LANE_NAMES = ["left", "middle", "right"];

/** Draws all vehicles with Person B's models. Equal models are drawn together, which keeps phones fast. */
function createTrafficView(scene: THREE.Scene, vehicles: Vehicle[]) {
  const groups = new Map<THREE.BufferGeometry, { mesh: THREE.InstancedMesh; vehicles: Vehicle[] }>();
  for (const v of vehicles) {
    const model = createVehicle(v.kind, v.variant);
    let group = groups.get(model.geometry);
    if (!group) {
      const mesh = new THREE.InstancedMesh(model.geometry, model.material, vehicles.length);
      mesh.frustumCulled = false;
      scene.add(mesh);
      groups.set(model.geometry, (group = { mesh, vehicles: [] }));
    }
    group.vehicles.push(v);
  }
  const matrix = new THREE.Matrix4();
  return (distance: number, seconds: number) => {
    for (const { mesh, vehicles } of groups.values()) {
      let shown = 0;
      for (const v of vehicles) {
        const middle = rearOf(v, seconds) + v.length / 2;
        if (middle < distance - SEE_BEHIND || middle > distance + SEE_AHEAD) continue;
        mesh.setMatrixAt(shown++, matrix.setPosition(LANES_X[v.lane], 0, -middle));
      }
      mesh.count = shown;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export function runRace(stage: HTMLElement, setup: RaceSetup, hud: Hud): Promise<RaceResult> {
  const params = new URLSearchParams(location.search);
  const fast = Number(params.get("fast")) || 1;
  const seed = Number(params.get("seed")) || Math.floor(Math.random() * 1_000_000);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
  const world = createWorld(scene, setup);

  const vehicles = createTraffic(seeded(seed), setup.trafficEurope);
  const drawTraffic = createTrafficView(scene, vehicles);
  const effects = createEffects(scene);
  clearLog();
  log(0, `race starts: road seed ${seed}, traffic ${setup.trafficEurope} (${setup.source}), ${setup.raceSeconds} s, ${vehicles.length} vehicles`);

  const character = createRunner();
  const { group: runner, body } = character;
  scene.add(runner);

  const busModel = createMetrobus();
  busModel.position.x = BUS_LANE_X;
  scene.add(busModel);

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
  const bus = createBus();
  const sound = startRaceSound();
  const stopListening = listen((action) => {
    const laneBefore = player.lane;
    act(player, action);
    if (player.lane !== laneBefore) sound?.laneChange();
    if (action === "down" && !player.standing) sound?.drop();
  });

  // Body movement: 1 is normal height, less is squashed, more is stretched.
  let stretch = 1;
  let stretchSpeed = 0;
  let flip = 0; // 1 at the start of a roof jump, 0 when the flip is finished
  let shake = 0;

  const onEvent = (event: PlayerEvent) => {
    const at = [player.x, player.y, -player.distance, speedOf(player)] as const;
    const where = `at ${player.distance.toFixed(0)} m, ${LANE_NAMES[player.bodyLane]} lane`;
    if (event.type === "jump") {
      effects.burst("jump", ...at);
      sound?.jump(player.fromRoof);
      stretchSpeed = 5;
      if (player.fromRoof) flip = 1;
    } else if (event.type === "land") {
      effects.burst(event.roof ? "roof" : "ground", ...at);
      sound?.land(event.roof?.kind, player.combo);
      stretchSpeed = -7;
      flip = 0;
      log(player.seconds, `lands on ${event.roof?.kind ?? "the road"} ${where}, combo ${player.combo}`);
    } else {
      effects.burst("crash", ...at);
      sound?.crash();
      stretchSpeed = -9;
      flip = 0;
      shake = 1;
      log(player.seconds, `CRASH into ${event.side ? "the side" : "the back"} of ${event.into.kind} #${event.into.id} ${where}, height ${player.y.toFixed(2)} m`);
    }
  };

  return new Promise((resolve) => {
    let unused = 0; // time not yet turned into steps
    let cameraX = 0;
    let cameraY = 0;
    let nextReport = 10;
    let before = performance.now();
    const running = () => player.distance < TRACK_LENGTH && bus.distance < TRACK_LENGTH;

    renderer.setAnimationLoop((now) => {
      const dt = Math.max(0, Math.min((now - before) / 1000, 0.1));
      before = now;
      unused += dt * fast;
      while (unused >= STEP && running()) {
        const event = step(player, vehicles);
        if (event) onEvent(event);
        stepBus(bus, setup, player.distance, STEP);
        unused -= STEP;
      }
      if (player.seconds >= nextReport) {
        nextReport += 10;
        log(player.seconds, `player ${player.distance.toFixed(0)} m, bus ${bus.distance.toFixed(0)} m at ${(bus.speed * 3.6).toFixed(0)} km/h`);
      }

      const playerProgress = Math.min(1, player.distance / TRACK_LENGTH);
      const z = -player.distance;

      // Player
      stretchSpeed += ((1 - stretch) * 260 - stretchSpeed * 16) * dt;
      stretch = Math.max(0.5, Math.min(1.5, stretch + stretchSpeed * dt));
      flip = Math.max(0, flip - dt / 0.6);
      runner.position.set(player.x, player.y, z);
      runner.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      runner.rotation.z = (player.x - LANES_X[player.lane]) * 0.12;
      body.rotation.x = -(1 - flip) * Math.PI * 2;
      character.update(dt, { speed: speedOf(player), inAir: !player.standing && player.lateJump === 0, stumbling: player.slowFor > 0 });
      runner.visible = !player.ghost || Math.floor(player.seconds * 10) % 2 === 0;
      const below = vehicleAt(vehicles, player.bodyLane, player.distance, player.seconds);
      shadow.position.set(player.x, (below && player.y >= below.height - 0.4 ? below.height : 0) + 0.05, z);
      effects.update(dt);
      sound?.update(dt, {
        speed: speedOf(player),
        standing: player.standing,
        onRoof: player.fromRoof,
        busAhead: bus.distance - player.distance,
        busSpeed: bus.speed,
        progress: playerProgress,
      });

      // Traffic and bus. The bus's nose, not its middle, is what races the player.
      drawTraffic(player.distance, player.seconds);
      busModel.position.z = -bus.distance + METROBUS.length / 2;

      // Camera
      const follow = 1 - Math.exp(-8 * dt);
      cameraX += (player.x * 0.7 - cameraX) * follow;
      cameraY += (player.y - cameraY) * follow;
      shake = Math.max(0, shake - dt * 3);
      const wobble = Math.sin(now / 18) * shake * 0.25;
      camera.position.set(cameraX + wobble, cameraY + 5 + wobble, z + 8);
      camera.lookAt(cameraX, cameraY + 1.5, z - 8);

      world.update(player.distance);
      hud.update({
        playerProgress,
        busProgress: Math.min(1, bus.distance / TRACK_LENGTH),
        secondsLeft: busSecondsLeft(bus, setup),
        onRoof: player.fromRoof,
        combo: player.combo,
        crashes: player.crashes,
      });
      renderer.render(scene, camera);

      if (running()) return;
      renderer.setAnimationLoop(null);
      removeEventListener("resize", resize);
      stopListening();
      renderer.dispose();
      const won = player.distance >= TRACK_LENGTH;
      sound?.stop();
      sound?.finish(won);
      const gap = Math.abs(player.distance - bus.distance).toFixed(0);
      log(player.seconds, `race ends: ${won ? "won" : "lost"} by ${gap} m, ${player.crashes} crashes, best combo ${player.bestCombo}`);
      const km = playerProgress * setup.stations.at(-1)!.km;
      resolve({
        won,
        playerSeconds: player.seconds,
        busSeconds: player.seconds + busSecondsLeft(bus, setup),
        crashes: player.crashes,
        bestCombo: player.bestCombo,
        reachedStation: setup.stations.findLast((s) => s.km <= km + 0.01)!.name,
      });
    });
  });
}
