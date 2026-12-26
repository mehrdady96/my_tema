// All vehicle models. They stand on y = 0, are centred on x and z, and drive towards -z like the player.
// Sizes match VEHICLES in shared/types.ts, so what you see is what you hit.
import * as THREE from "three";
import { VEHICLES, type VehicleKind } from "../shared/types.ts";
import { Kit, flatMaterial, textBoard } from "./kit.ts";

const GLASS = "#25324a";
const DARK = "#23242e";
const LIGHT_REAR = "#ff3b30";
const LIGHT_FRONT = "#fff3c4";

const PAINT: Record<VehicleKind, string[]> = {
  car: ["#f4f1ea", "#c0392f", "#2f6db5", "#8d95a3", "#2d8a6b", "#3a3d4d", "#e07b39"],
  taxi: ["#ffc61a", "#ffc61a", "#2fb5b0"],
  dolmus: ["#7fc4e8", "#f2f2ee", "#ffd23f"],
  truck: ["#d9dde3", "#3f7fbf", "#d8662f", "#4c9a5b"],
  cityBus: ["#f3b91f", "#2aa7a0", "#f3b91f"],
};

const cache = new Map<string, THREE.BufferGeometry>();

/** Returns a vehicle ready to place on the road. The same variant always looks the same. */
export function createVehicle(kind: VehicleKind, variant = 0): THREE.Mesh {
  const paint = PAINT[kind][Math.abs(Math.floor(variant)) % PAINT[kind].length];
  const key = `${kind} ${paint}`;
  let geometry = cache.get(key);
  if (!geometry) cache.set(key, (geometry = build[kind](new Kit(), paint).geometry()));
  return new THREE.Mesh(geometry, flatMaterial);
}

function rearAndFront(k: Kit, w: number, l: number, y: number, size: number): Kit {
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - size * 0.75);
    k.box(size, size * 0.6, 0.08, x, y, l / 2, LIGHT_REAR);
    k.box(size, size * 0.6, 0.08, x, y, -l / 2, LIGHT_FRONT);
  }
  return k.box(0.62, 0.17, 0.09, 0, y - 0.12, l / 2, "#f7f7f7"); // number plate
}

function carBody(k: Kit, paint: string): Kit {
  const { width: w, height: h, length: l } = VEHICLES.car;
  k.box(w, 0.58, l - 0.1, 0, 0.3, 0, paint);
  k.box(w + 0.02, 0.16, l, 0, 0.24, 0, DARK);
  k.box(w - 0.26, h - 0.95, 3.1, 0, 0.88, 0.3, GLASS);
  k.box(w - 0.2, 0.09, 3.2, 0, h - 0.09, 0.3, paint);
  for (const x of [-(w / 2 - 0.14), w / 2 - 0.14]) for (const z of [-1.22, 0.35, 1.82]) k.box(0.1, 0.5, 0.12, x, 0.85, z, paint);
  k.wheels(0.33, w / 2 - 0.1, [-1.4, 1.4]);
  return rearAndFront(k, w, l, 0.62, 0.36);
}

const build: Record<VehicleKind, (k: Kit, paint: string) => Kit> = {
  car: carBody,

  taxi(k, paint) {
    const { width: w } = VEHICLES.taxi;
    carBody(k, paint);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) k.box(0.04, 0.12, 0.2, side * (w / 2 + 0.01), i % 2 ? 0.58 : 0.7, -0.8 + i * 0.2, DARK);
    }
    return k.box(0.9, 0.2, 0.05, 0, 0.93, 1.88, "#ffffff");
  },

  dolmus(k, paint) {
    const { width: w, height: h, length: l } = VEHICLES.dolmus;
    k.box(w, h - 0.35, 4.8, 0, 0.35, 0.4, paint);
    k.box(w - 0.1, 0.75, 0.8, 0, 0.35, -2.4, paint);
    k.box(w + 0.04, 0.55, 4.1, 0, 1.3, 0.35, GLASS);
    k.box(w - 0.3, 0.6, 0.06, 0, 1.25, l / 2 - 0.01, GLASS);
    k.box(w - 0.3, 0.62, 0.06, 0, 1.25, -2.02, GLASS);
    k.box(w + 0.05, 0.16, 4.8, 0, 0.8, 0.4, "#ffffff");
    k.wheels(0.36, w / 2 - 0.1, [-1.8, 1.7]);
    return rearAndFront(k, w, l, 0.62, 0.32);
  },

  truck(k, paint) {
    const { width: w, height: h, length: l } = VEHICLES.truck;
    k.box(w - 0.1, 2.2, 2, 0, 0.5, -3.45, paint);
    k.box(w - 0.3, 0.8, 0.06, 0, 1.6, -4.46, GLASS);
    k.box(w - 0.06, 0.7, 0.9, 0, 1.65, -3.7, GLASS);
    k.box(w - 0.3, 0.3, l - 0.3, 0, 0.45, 0, DARK);
    k.box(w, h - 0.75, 6.8, 0, 0.75, 1.1, "#eef0f2");
    k.box(w + 0.03, 0.5, 6.8, 0, 1.6, 1.1, paint);
    k.box(0.06, h - 1, 0.05, 0, 0.85, l / 2, "#9aa0ab");
    k.wheels(0.48, w / 2 - 0.12, [-3.3, 1.9, 3.1]);
    return rearAndFront(k, w, l, 0.5, 0.36);
  },

  cityBus(k, paint) {
    const { width: w, height: h, length: l } = VEHICLES.cityBus;
    k.box(w, h - 0.4, l - 0.1, 0, 0.4, 0, paint);
    k.box(w + 0.04, 1, l - 1, 0, 1.55, 0, GLASS);
    k.box(w - 0.3, 1, 0.1, 0, 1.6, l / 2 - 0.03, GLASS);
    k.box(w - 0.2, 1.3, 0.1, 0, 1.3, -l / 2 + 0.03, GLASS);
    k.box(w + 0.05, 0.22, l - 0.05, 0, 0.62, 0, "#ffffff");
    for (const z of [-3, 0, 3]) k.box(w + 0.06, 1.1, 0.12, 0, 1.5, z, paint);
    k.wheels(0.5, w / 2 - 0.12, [-3.8, 3.4]);
    return rearAndFront(k, w, l, 0.95, 0.36);
  },
};

export const METROBUS = { height: 3.2, width: 2.55, length: 18 };
let metrobusGeometry: THREE.BufferGeometry | undefined;

/** The rival: a long articulated Metrobüs with its destination on the front and back. */
export function createMetrobus(destination = "SÖĞÜTLÜÇEŞME"): THREE.Group {
  const { width: w, height: h, length: l } = METROBUS;
  if (!metrobusGeometry) {
    const k = new Kit();
    const red = "#d9302c";
    for (const [z, len] of [[-4.2, 9.5], [5.2, 7.5]]) {
      k.box(w, h - 0.4, len, 0, 0.4, z, "#f1f1ee");
      k.box(w + 0.04, 1.05, len - 0.5, 0, 1.55, z, GLASS);
      k.box(w + 0.05, 0.55, len, 0, 0.45, z, red);
      k.box(w + 0.02, 0.16, len, 0, h - 0.17, z, red);
      for (let d = -len / 2 + 1.7; d < len / 2; d += 2.6) k.box(w + 0.07, 1.6, 0.14, 0, 1, z + d, "#f1f1ee");
    }
    for (let i = 0; i < 5; i++) k.box(w - (i % 2 ? 0.1 : 0.25), h - 0.6, 0.22, 0, 0.45, 0.64 + i * 0.2, DARK);
    k.box(w - 0.3, 1, 0.1, 0, 1.45, l / 2 - 0.05, GLASS);
    k.box(w - 0.2, 1.4, 0.1, 0, 1.1, -l / 2 + 0.05, GLASS);
    k.wheels(0.5, w / 2 - 0.12, [-6.4, -1.2, 6]);
    metrobusGeometry = rearAndFront(k, w, l, 0.95, 0.4).geometry();
  }
  const group = new THREE.Group();
  group.add(new THREE.Mesh(metrobusGeometry, flatMaterial));
  for (const end of [1, -1]) {
    const sign = textBoard([`34G ${destination}`], 2.2, 0.36, { background: "#14151c", color: "#ffb21a" });
    sign.position.set(0, h - 0.44, end * (l / 2 + 0.02));
    if (end < 0) sign.rotation.y = Math.PI;
    group.add(sign);
  }
  return group;
}
