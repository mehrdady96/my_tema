// The whole route from Beylikdüzü to Söğütlüçeşme. It never changes, so it is built once and reused.
// d is the distance along the road in metres (z = -d). Real kilometres come from the station list.
import * as THREE from "three";
import { BUS_LANE_X, LANES_X, TRACK_LENGTH, type Station } from "../shared/types.ts";
import { Kit, flatMaterial, seededRandom, textBoard } from "./kit.ts";

const CHUNK = 60; // scenery is merged in pieces this long
const START = -30;
const END = TRACK_LENGTH + 330;

/** Cross-section of the road, from left to right. */
const X = {
  oncomingLeft: -30,
  oncomingRight: -18.6,
  oncomingBus: -16,
  platform: -11.9,
  busLeft: -10,
  busRight: -5.9,
  roadLeft: -5.2,
  roadRight: 6.4,
};

type Rng = () => number;
const pick = <T>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

class CityBuilder {
  readonly group = new THREE.Group();
  private flat = new Map<number, Kit>();
  private windows = new Map<number, Kit>();
  private glass = new Map<number, Kit>();
  readonly rng = seededRandom(34);

  private kit(map: Map<number, Kit>, d: number): Kit {
    const i = Math.floor(d / CHUNK);
    let kit = map.get(i);
    if (!kit) map.set(i, (kit = new Kit()));
    return kit;
  }

  at(d: number): Kit {
    return this.kit(this.flat, d);
  }

  /** A block with windows. Whole windows only, and different ones lit on each building. */
  block(w: number, h: number, l: number, x: number, y: number, d: number, color: string, glass = false): void {
    const geometry = new THREE.BoxGeometry(w, h, l);
    const uv = geometry.attributes.uv;
    const cell = glass ? 4 : 3;
    const shiftU = Math.floor(this.rng() * 4) / 4;
    const shiftV = Math.floor(this.rng() * 4) / 4;
    for (let face = 0; face < 6; face++) {
      const faceWidth = face < 2 ? l : w;
      for (let i = face * 4; i < face * 4 + 4; i++) {
        if (face === 2 || face === 3) uv.setXY(i, 0.005, 0.005);
        else uv.setXY(i, (uv.getX(i) * Math.max(1, Math.round(faceWidth / cell))) / 4 + shiftU, (uv.getY(i) * Math.max(1, Math.round(h / cell))) / 4 + shiftV);
      }
    }
    this.kit(glass ? this.glass : this.windows, d).add(geometry, color, x, y + h / 2, -d);
  }

  place(object: THREE.Object3D, x: number, y: number, d: number): void {
    object.position.set(x, y, -d);
    this.group.add(object);
  }

  finish(): THREE.Group {
    const add = (map: Map<number, Kit>, material: THREE.Material) => {
      for (const kit of map.values()) if (!kit.empty) this.group.add(new THREE.Mesh(kit.geometry(), material));
    };
    add(this.flat, flatMaterial);
    add(this.windows, windowMaterial(false));
    add(this.glass, windowMaterial(true));
    this.group.traverse((o) => {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    });
    return this.group;
  }
}

/** One small texture of 4 by 4 windows, tinted by each building's own colour. */
function windowMaterial(glass: boolean): THREE.Material {
  const draw = (lights: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d")!;
    const rng = seededRandom(glass ? 7 : 3);
    c.fillStyle = lights ? "#000" : "#fff";
    c.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const lit = rng() < (glass ? 0.2 : 0.3);
        const x = col * 64, y = row * 64;
        if (glass) {
          c.fillStyle = lights ? (lit ? "#c98a3c" : "#000") : lit ? "#ffe2a8" : "#93a9c4";
          c.fillRect(x + 3, y + 5, 58, 52);
        } else {
          c.fillStyle = lights ? (lit ? "#ffb347" : "#000") : lit ? "#ffd98a" : "#56617c";
          c.fillRect(x + 17, y + 14, 30, 34);
          if (!lights) {
            c.fillStyle = "#e4dfd6";
            c.fillRect(x + 31, y + 14, 2, 34);
            c.fillStyle = "#c9c2b8";
            c.fillRect(x + 12, y + 49, 40, 5);
          }
        }
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
  };
  return new THREE.MeshLambertMaterial({
    vertexColors: true,
    map: draw(false),
    emissive: "#ffffff",
    emissiveMap: draw(true),
    emissiveIntensity: 0.55,
  });
}

const WALLS = ["#f3dcc0", "#eebf9b", "#e8a98c", "#f0e2cf", "#c9d6c3", "#e6c98f", "#d9b3a6", "#cfd4dc"];
const KADIKOY = ["#f2a65a", "#e56b5d", "#f5d77a", "#7fb7a8", "#e9dcc6", "#c97b9a", "#86a8cf"];

/** Fills one side of the road with rows of buildings between two distances. */
function buildings(city: CityBuilder, from: number, to: number, side: 1 | -1, o: { near: number; floors: [number, number]; colors: string[]; gap?: number }): void {
  const { rng } = city;
  for (const row of [0, 1]) {
    const edge = o.near + row * 21;
    for (let d = from; d < to - 8; ) {
      const l = 10 + Math.floor(rng() * 4) * 3;
      const w = 12 + Math.floor(rng() * 3) * 3;
      const h = (o.floors[0] + Math.floor(rng() * (o.floors[1] - o.floors[0] + 1)) + row * 3) * 3;
      const x = side * (edge + w / 2 + rng() * 2);
      const mid = d + l / 2;
      const color = pick(o.colors, rng);
      city.block(w, h, l, x, 0, mid, color);
      const k = city.at(mid);
      if (row === 0) {
        k.box(w + 0.1, 2.6, l + 0.1, x, 0, -mid, pick(["#6d4a45", "#3f5a6b", "#7a6a4f"], rng));
        k.box(0.9, 0.18, l * 0.9, x - side * (w / 2 + 0.45), 2.7, -mid, pick(["#d9483b", "#2f7fbf", "#f2c037", "#3b9a6b"], rng));
      }
      if (rng() < 0.55) k.add(new THREE.ConeGeometry(Math.hypot(w, l) / 2, 2.4, 4).rotateY(Math.PI / 4).scale(w / Math.hypot(w, l) * Math.SQRT2, 1, l / Math.hypot(w, l) * Math.SQRT2), "#b4553c", x, h + 1.2, -mid);
      else {
        k.box(w + 0.4, 0.5, l + 0.4, x, h, -mid, "#cdbfae");
        k.cylinder(0.8, 0.8, 1.6, x + w / 5, h + 0.5, -mid, "#dfe3e8", 8);
        k.box(1.8, 1.4, 1.8, x - w / 5, h + 0.5, -mid + 2, "#a99a8a");
      }
      d += l + (o.gap ?? 1.5) + rng() * 4;
    }
  }
}

function tree(k: Kit, x: number, z: number, size: number, cypress = false): void {
  k.cylinder(0.16 * size, 0.2 * size, 1.4 * size, x, 0, z, "#6b4a3a", 6);
  if (cypress) k.cylinder(0.05, 0.85 * size, 6 * size, x, 1 * size, z, "#2f5a49", 7);
  else {
    k.ball(1.5 * size, x, 1.1 * size, z, "#5f8f4e");
    k.ball(1.1 * size, x + 0.8 * size, 1.8 * size, z + 0.5, "#74a259");
  }
}

function mosque(k: Kit, x: number, z: number, s: number, y = 0): void {
  const stone = "#e9e0d2", lead = "#8595a6";
  k.box(18 * s, 7 * s, 18 * s, x, y, z, stone);
  k.box(13 * s, 3 * s, 13 * s, x, y + 7 * s, z, stone);
  k.dome(6.6 * s, x, y + 9.8 * s, z, lead);
  k.cylinder(0.1 * s, 0.2 * s, 2 * s, x, y + 16.2 * s, z, "#e8b84a", 5);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    k.dome(2.8 * s, x + dx * 6.4 * s, y + 7 * s, z + dz * 6.4 * s, lead);
    const mx = x + dx * 10.5 * s, mz = z + dz * 10.5 * s;
    k.cylinder(0.75 * s, 0.95 * s, 24 * s, mx, y, mz, stone, 8);
    k.cylinder(1.35 * s, 1 * s, 0.9 * s, mx, y + 17 * s, mz, "#d6cbb9", 8);
    k.cylinder(0.04, 1 * s, 5 * s, mx, y + 24 * s, mz, lead, 8);
  }
}

function ferry(k: Kit, x: number, y: number, z: number): void {
  k.box(6, 2, 24, x, y, z, "#f5f3ec");
  k.box(6.1, 0.6, 24.1, x, y + 1, z, "#2d3b55");
  k.box(5, 2.4, 18, x, y + 2, z, "#f5f3ec");
  k.box(5.1, 0.9, 17, x, y + 2.8, z, "#3b4d6b");
  k.box(3.6, 1.8, 9, x, y + 4.4, z - 2, "#f5f3ec");
  k.cylinder(0.9, 1, 3.4, x, y + 5.4, z + 2, "#f2c037", 10);
  k.cylinder(0.92, 0.94, 0.8, x, y + 7.8, z + 2, "#23242e", 10);
}

function galataTower(k: Kit, x: number, z: number): void {
  k.cylinder(5.2, 6, 30, x, 0, z, "#cdbb9d", 14);
  k.cylinder(5.8, 5.3, 1.4, x, 30, z, "#e0d2b8", 14);
  k.cylinder(4.6, 4.6, 5, x, 31.4, z, "#bfae92", 14);
  k.cylinder(0.1, 5.2, 11, x, 36.4, z, "#5f6f80", 14);
}

function maidensTower(k: Kit, x: number, y: number, z: number): void {
  k.cylinder(11, 13, 2.5, x, y, z, "#9c8f80", 12);
  k.box(13, 5, 9, x, y + 2.5, z, "#f0e6d6");
  k.box(13.6, 0.8, 9.6, x, y + 7.5, z, "#b4553c");
  k.box(5, 13, 5, x + 2, y + 2.5, z, "#f7efe2");
  k.cylinder(2.4, 3, 3, x + 2, y + 15.5, z, "#e4d9c6", 8);
  k.dome(2.5, x + 2, y + 18.5, z, "#5f6f80");
  k.cylinder(0.08, 0.15, 6, x + 2, y + 20.5, z, "#d9302c", 5);
}

/** The old land walls of Topkapı: striped stone and brick, with square towers. */
function cityWalls(city: CityBuilder, from: number, to: number, x: number): void {
  const stone = "#c9b391", brick = "#a8644a";
  for (let d = from; d < to; d += 12) {
    const k = city.at(d);
    const ruined = city.rng() < 0.22;
    const h = ruined ? 4 + city.rng() * 2 : 8;
    k.box(3, h, 12, x, 0, -d - 6, stone);
    for (let y = 1.5; y < h - 0.5; y += 2.2) k.box(3.06, 0.4, 12, x, y, -d - 6, brick);
    if (!ruined) for (let i = 0; i < 5; i++) k.box(3, 1.1, 1.3, x, h, -d - 1.2 - i * 2.4, stone);
    if (Math.round((d - from) / 12) % 4 === 0) {
      const top = 12 + city.rng() * 3;
      k.box(7.5, top, 7.5, x, 0, -d - 6, stone);
      for (let y = 2; y < top - 1; y += 2.6) k.box(7.56, 0.45, 7.56, x, y, -d - 6, brick);
      for (const dx of [-3, 0, 3]) for (const dz of [-3, 0, 3]) if (dx || dz) k.box(1.4, 1.2, 1.4, x + dx, top, -d - 6 + dz, stone);
      k.box(0.1, 1.8, 0.9, x - 3.78, top * 0.6, -d - 6, "#3a3038");
    }
    if (city.rng() < 0.7) tree(k, x - 5 + city.rng() * 1.5, -d - 3, 0.8 + city.rng() * 0.4, city.rng() < 0.5);
  }
}

/** The first Bosphorus bridge: two steel towers, main cables and hangers on both sides. */
function bosphorusBridge(city: CityBuilder, from: number, to: number): void {
  const steel = "#aeb9c9", cable = "#dfe5ee";
  const left = X.oncomingLeft - 2.2, right = X.roadRight + 2.4;
  const towerA = from + 34, towerB = to - 34, top = 58, deckTop = 5;
  for (const d of [towerA, towerB]) {
    const k = city.at(d);
    for (const x of [left, right]) {
      k.box(3, top + 31, 4, x, -31, -d, steel);
      k.box(3.3, 1, 4.3, x, top, -d, "#8f9bad");
      k.ball(0.7, x, top + 1, -d, "#ff4b3e");
    }
    for (const y of [26, 53]) k.box(right - left, 3, 3, (left + right) / 2, y, -d, steel);
  }
  const height = (d: number) => {
    if (d < towerA) return THREE.MathUtils.lerp(top, 2, (towerA - d) / (towerA - from + 20));
    if (d > towerB) return THREE.MathUtils.lerp(top, 2, (d - towerB) / (to + 20 - towerB));
    const t = (d - towerA) / (towerB - towerA) - 0.5;
    return deckTop + (top - deckTop) * 4 * t * t;
  };
  for (const x of [left, right]) {
    const points: THREE.Vector3[] = [];
    for (let d = from - 20; d <= to + 20; d += 6) points.push(new THREE.Vector3(x, height(d), -d));
    city.at(towerA).add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 90, 0.42, 6), cable, 0, 0, 0);
    for (let d = towerA + 7; d < towerB - 4; d += 7) city.at(d).box(0.13, height(d), 0.13, x, 0, -d, cable);
  }
}

/** Houses and trees stepping down a steep shore to the water. */
function shore(city: CityBuilder, edge: number, intoWater: 1 | -1, waterY: number): void {
  const { rng } = city;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 46; i++) {
      const x = side > 0 ? 16 + rng() * 150 : -42 - rng() * 150;
      const depth = rng();
      const y = waterY * (0.12 + depth * 0.88);
      const d = edge + intoWater * (2 + depth * 20);
      const k = city.at(d);
      if (rng() < 0.4) k.ball(2.6 + rng() * 2, x, y - 2, -d, pick(["#5f8f4e", "#4d7a4b", "#74a259"], rng));
      else {
        const w = 5 + rng() * 5, h = 5 + rng() * 5;
        k.box(w, h + 8, 7, x, y - 8, -d, pick([...WALLS, "#b5524a", "#f4efe6"], rng));
        k.box(w + 0.8, 0.8, 7.8, x, y + h, -d, "#b4553c");
      }
    }
    for (let i = 0; i < 4; i++) {
      const d = edge + intoWater * (i * 6 + 3);
      const top = waterY * (0.1 + i * 0.26);
      city.at(d).box(170, top - waterY + 3, 6.2, side > 0 ? 95 : -122, waterY - 3, -d, "#7d8f5c");
    }
  }
}

function station(city: CityBuilder, s: Station, d: number): void {
  const k = city.at(d);
  const { rng } = city;
  const length = 22;
  k.box(3.4, 0.9, length, X.platform, 0, -d, "#c3c0ba");
  for (const side of [-1, 1]) k.box(0.25, 0.06, length, X.platform + side * 1.5, 0.9, -d, "#ffd23f");
  for (const dz of [-8, 0, 8]) k.box(0.28, 3.3, 0.28, X.platform, 0.9, -d + dz, "#6f7a8a");
  k.box(4.8, 0.24, length, X.platform, 4.2, -d, "#eef1f4");
  k.box(4.9, 0.3, length + 0.1, X.platform, 4.02, -d, "#d9302c");
  for (let i = 0; i < 9; i++) {
    const x = X.platform + (rng() - 0.5) * 2.2, z = -d + (rng() - 0.5) * (length - 3);
    k.box(0.42, 0.75, 0.3, x, 0.95, z, "#3a3d4d");
    k.box(0.5, 0.65, 0.34, x, 1.65, z, pick(["#d9483b", "#2f7fbf", "#f2c037", "#6b4e8f", "#e8e3da", "#3b9a6b"], rng));
    k.ball(0.17, x, 2.32, z, pick(["#e8b893", "#c98d68", "#f0c9a6"], rng));
  }
  const name = textBoard([s.name.split(" - ")[0].trim()], 7.4, 1.3, { background: "#d9302c", border: true });
  city.place(name, X.platform, 5.2, d - length / 2 - 0.1);
}

/** Blue road signs above the lanes, high enough for a player jumping on a truck roof. */
function gantry(city: CityBuilder, d: number, lines: string[]): void {
  const k = city.at(d);
  for (const x of [X.roadLeft - 0.2, X.roadRight + 0.5]) k.box(0.35, 12.8, 0.35, x, 0, -d, "#8f96a3");
  k.box(X.roadRight - X.roadLeft + 1, 0.35, 0.35, 0.6, 9, -d, "#8f96a3");
  k.box(X.roadRight - X.roadLeft + 1, 0.35, 0.35, 0.6, 12.4, -d, "#8f96a3");
  city.place(textBoard(lines, 9.4, 3.3, { background: "#0b4ea2", border: true, align: "left" }), 0.6, 10.8, d - 0.25);
}

const BILLBOARDS = [
  ["Geç mi kaldın?", "Çatıdan git!"],
  ["Çay var.", "Acele yok."],
  ["Satılık sabır", "az kullanılmış"],
  ["Simit molası", "kaybettirir"],
  ["Köprü açık", "(şaşırdık)"],
  ["Az kaldı!", "(kalmadı)"],
];

function billboard(city: CityBuilder, d: number, index: number): void {
  const x = 10.4;
  const k = city.at(d);
  for (const dx of [-2, 2]) k.cylinder(0.18, 0.22, 6, x + dx, 0, -d, "#7a808c", 8);
  k.box(6.6, 3.5, 0.4, x, 5.9, -d, "#2b2d3a");
  const [background, color] = [["#ffd23f", "#23242e"], ["#d9302c", "#ffffff"], ["#0c7a6b", "#ffffff"]][index % 3];
  city.place(textBoard(BILLBOARDS[index], 6.2, 3.1, { background, color }), x, 7.65, d - 0.24);
}

export function buildCity(stations: Station[]): THREE.Group {
  const city = new CityBuilder();
  const totalKm = stations.at(-1)!.km;
  const metres = (km: number) => (km / totalKm) * TRACK_LENGTH;
  const { rng } = city;

  // Where the ground gives way to water.
  const lake = { from: metres(11.5), to: metres(13.3), y: -2.5 };
  const goldenHorn = { from: metres(30.5), to: metres(31.7), y: -14 };
  const strait = { from: metres(38.55), to: metres(41.75), y: -30 };
  const waters = [lake, goldenHorn, strait];

  // Road, lanes and barriers for the whole length.
  const strip = (x1: number, x2: number, y: number, color: string, from = START, to = END, h = 0.3) => {
    for (let d = from; d < to; d += CHUNK * 4) {
      const l = Math.min(CHUNK * 4, to - d);
      city.at(d).box(x2 - x1, h, l, (x1 + x2) / 2, y - h, -(d + l / 2), color);
    }
  };
  strip(X.roadLeft, X.roadRight, 0, "#43444f");
  strip(X.busRight, X.roadLeft, 0.75, "#cfc8bb", START, END, 1);
  strip(X.busLeft, X.busRight, 0, "#6a4a4e");
  strip(-13.9, X.busLeft, 0.3, "#8d8a88", START, END, 0.6);
  strip(-18, -13.9, 0, "#6a4a4e");
  strip(X.oncomingRight + 0.2, -18, 0.75, "#cfc8bb", START, END, 1);
  strip(X.oncomingLeft, X.oncomingRight + 0.2, 0, "#43444f");
  strip(X.oncomingLeft - 0.5, X.oncomingLeft, 0.7, "#cfc8bb", START, END, 1);
  strip(X.roadRight, X.roadRight + 0.4, 0.7, "#cfc8bb", START, END, 1);
  strip(X.roadRight - 0.6, X.roadRight - 0.4, 0.03, "#f4f1e8", START, END, 0.04);
  strip(X.roadLeft + 0.25, X.roadLeft + 0.45, 0.03, "#f4f1e8", START, END, 0.04);
  const between = [(LANES_X[0] + LANES_X[1]) / 2, (LANES_X[1] + LANES_X[2]) / 2, -22.4, -26.2];
  for (let d = START; d < END; d += 10) for (const x of between) city.at(d).box(0.16, 0.05, 3.2, x, 0, -d, "#f4f1e8");

  // Land beside the road, broken by water. The deck of each crossing gets visible sides.
  const land = (from: number, to: number) => {
    const color = "#8b8f63";
    strip(X.roadRight + 0.4, 190, -0.02, color, from, to, 40);
    strip(-220, X.oncomingLeft - 0.5, -0.02, color, from, to, 40);
  };
  let from = START;
  for (const w of waters) {
    land(from, w.from);
    strip(X.oncomingLeft - 1, X.roadRight + 1, -0.32, "#77808f", w.from, w.to, 1.6);
    from = w.to;
  }
  land(from, END);
  const waterMaterial = new THREE.MeshLambertMaterial({ color: "#4a7f9c", emissive: "#5a3a4c", emissiveIntensity: 0.5 });
  for (const w of waters) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(800, w.to - w.from + 4), waterMaterial);
    plane.rotation.x = -Math.PI / 2;
    city.place(plane, 0, w.y, (w.from + w.to) / 2);
  }

  // Districts.
  const suburb = { colors: WALLS, near: 15 };
  const both = (a: number, b: number, right: { near: number; floors: [number, number]; colors: string[]; gap?: number }) => {
    buildings(city, a, b, 1, right);
    buildings(city, a, b, -1, { ...right, near: 36 });
  };
  both(START, metres(9.4), { ...suburb, floors: [5, 11], gap: 5 });
  both(metres(9.5), lake.from - 6, { ...suburb, floors: [3, 6], gap: 7 });
  both(lake.to + 6, metres(20.6), { ...suburb, floors: [4, 8] });
  both(metres(20.7), metres(26.7), { ...suburb, floors: [6, 11], gap: 0.5 });
  cityWalls(city, metres(26.95), metres(30.15), 19);
  buildings(city, metres(26.9), metres(30.2), 1, { near: 34, floors: [3, 5], colors: WALLS });
  buildings(city, metres(26.9), metres(30.2), -1, { near: 36, floors: [3, 6], colors: WALLS });
  both(goldenHorn.to + 6, metres(35.3), { ...suburb, floors: [4, 8], gap: 0.5 });
  buildings(city, metres(35.4), metres(38.2), -1, { near: 36, floors: [6, 10], colors: WALLS });
  buildings(city, metres(42), metres(44.4), 1, { near: 17, floors: [2, 5], colors: WALLS, gap: 6 });
  buildings(city, metres(42), metres(44.4), -1, { near: 38, floors: [2, 5], colors: WALLS, gap: 6 });
  both(metres(44.5), END - 10, { near: 14, floors: [3, 6], colors: KADIKOY, gap: 0.3 });

  // Skyscrapers of Mecidiyeköy and Zincirlikuyu.
  for (let d = metres(35.5); d < metres(38.2); d += 24) {
    const w = 15 + Math.floor(rng() * 3) * 4;
    const h = 48 + Math.floor(rng() * 11) * 4;
    const x = 17 + w / 2 + rng() * 6;
    const color = pick(["#8fb4d6", "#a9c3cf", "#7f9cc7", "#c5b7a6"], rng);
    city.block(w, h, w, x, 0, d + 10, color, true);
    city.block(w * 0.6, 12, w * 0.6, x, h, d + 10, color, true);
    city.at(d).cylinder(0.1, 0.4, 14, x, h + 12, -d - 10, "#d5dae2", 6).box(w + 4, 5, w + 4, x, 0, -d - 10, "#5c6473");
    city.block(18, 40 + Math.floor(rng() * 12) * 4, 18, x + 32, 0, d + 14, pick(["#8fb4d6", "#b7a99a"], rng), true);
  }

  // Landmarks.
  mosque(city.at(metres(7)), 62, -metres(7), 1);
  mosque(city.at(metres(18)), 60, -metres(18), 1.1);
  mosque(city.at(metres(24.2)), -70, -metres(24.2), 1.1);
  mosque(city.at(metres(28.4)), 58, -metres(28.4), 1.5);
  galataTower(city.at(goldenHorn.to + 24), 40, -goldenHorn.to - 24);
  mosque(city.at(goldenHorn.to), 88, -goldenHorn.to - 34, 1.2);
  ferry(city.at(goldenHorn.from + 40), 34, goldenHorn.y, -goldenHorn.from - 44);
  bosphorusBridge(city, strait.from, strait.to);
  shore(city, strait.from, 1, strait.y);
  shore(city, strait.to, -1, strait.y);
  shore(city, goldenHorn.to, -1, goldenHorn.y);
  mosque(city.at(strait.from), 40, -strait.from + 14, 0.9);
  mosque(city.at(strait.to), 66, -strait.to - 26, 1.5);
  maidensTower(city.at(strait.to - 60), 66, strait.y, -strait.to + 74);
  ferry(city.at(strait.from + 90), 38, strait.y, -strait.from - 100);
  ferry(city.at(strait.from + 150), -72, strait.y, -strait.from - 150);
  ferry(city.at(strait.to - 40), 104, strait.y, -strait.to + 130);

  // Street lamps and trees.
  const dry = (d: number) => !waters.some((w) => d > w.from - 6 && d < w.to + 6);
  for (let d = 10; d < END; d += 34) {
    const k = city.at(d);
    k.cylinder(0.1, 0.16, 8.6, X.roadRight + 1.1, 0, -d, "#8f96a3", 6);
    k.box(2.6, 0.12, 0.16, X.roadRight - 0.1, 8.5, -d, "#8f96a3");
    k.box(0.9, 0.14, 0.32, X.roadRight - 1.2, 8.4, -d, "#ffe6a3");
    const walls = d > metres(26.8) && d < metres(30.2);
    if (dry(d) && dry(d + 17) && !walls) {
      tree(k, 10.4 + rng() * 1.4, -d - 8, 0.8 + rng() * 0.5);
      if (rng() < 0.7) tree(k, 10.2 + rng() * 1.6, -d - 19, 0.8 + rng() * 0.5, d > metres(42) && rng() < 0.5);
      tree(k, -33.4, -d - 12, 0.9 + rng() * 0.4);
    }
  }

  for (const s of stations) station(city, s, metres(s.km) + (s.km === 0 ? 14 : 0));

  const left = (km: number) => `SÖĞÜTLÜÇEŞME  ${Math.round(totalKm - km)} km`;
  const signs: [number, string][] = [
    [4.6, "AVCILAR"], [10.6, "KÜÇÜKÇEKMECE"], [15.6, "ŞİRİNEVLER"], [21.4, "CEVİZLİBAĞ"], [26.2, "TOPKAPI SURLARI"],
    [30, "HALİÇ"], [34.4, "MECİDİYEKÖY"], [38.2, "BOĞAZ KÖPRÜSÜ"], [43.2, "KADIKÖY"],
  ];
  for (const [km, name] of signs) gantry(city, metres(km), [name, left(km)]);
  [2.5, 8.9, 17.2, 23.9, 37.3, 45.7].forEach((km, i) => billboard(city, metres(km), i));

  // Finish line, with a crowd on both sides.
  const f = city.at(TRACK_LENGTH);
  for (const x of [X.roadLeft - 0.35, X.roadRight + 0.5]) f.box(0.9, 12, 0.9, x, 0, -TRACK_LENGTH, "#d9302c");
  city.place(textBoard(["SÖĞÜTLÜÇEŞME"], 12.4, 2.8, { background: "#d9302c", border: true }), 0.6, 10.6, TRACK_LENGTH - 0.5);
  for (let i = 0; i < 24; i++) f.box(0.48, 0.05, 1, X.roadLeft + 0.25 + i * 0.48, 0, -TRACK_LENGTH + (i % 2 ? 0.5 : -0.5), i % 2 ? "#ffffff" : "#1b1b22");
  for (let i = 0; i < 24; i++) f.box(0.48, 0.05, 1, X.roadLeft + 0.25 + i * 0.48, 0, -TRACK_LENGTH + (i % 2 ? -0.5 : 0.5), i % 2 ? "#1b1b22" : "#ffffff");
  for (let i = 0; i < 90; i++) {
    const x = 7.4 + rng() * 5, z = -TRACK_LENGTH + 34 - rng() * 60;
    f.box(0.42, 0.8, 0.3, x, 0, z, "#3a3d4d");
    f.box(0.52, 0.7, 0.34, x, 0.75, z, pick(KADIKOY, rng));
    f.ball(0.18, x, 1.48, z, pick(["#e8b893", "#c98d68", "#f0c9a6"], rng));
  }
  return city.finish();
}
