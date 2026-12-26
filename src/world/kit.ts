// Builds 3D models from simple coloured shapes and merges them, so each model is drawn in one go.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const flatMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });

export class Kit {
  private parts: THREE.BufferGeometry[] = [];

  /** Adds any shape with one colour. x, y, z is where the shape's own origin goes. */
  add(geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number): this {
    const { r, g, b } = new THREE.Color(color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.parts.push(geometry.translate(x, y, z));
    return this;
  }

  /** For all shapes below, y is the bottom. */
  box(w: number, h: number, l: number, x: number, y: number, z: number, color: string): this {
    return this.add(new THREE.BoxGeometry(w, h, l), color, x, y + h / 2, z);
  }

  cylinder(top: number, bottom: number, h: number, x: number, y: number, z: number, color: string, sides = 10): this {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y + h / 2, z);
  }

  dome(r: number, x: number, y: number, z: number, color: string): this {
    return this.add(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z);
  }

  ball(r: number, x: number, y: number, z: number, color: string): this {
    return this.add(new THREE.SphereGeometry(r, 7, 5), color, x, y + r, z);
  }

  wheels(r: number, halfWidth: number, zs: number[]): this {
    for (const z of zs) {
      for (const x of [-halfWidth, halfWidth]) {
        this.add(new THREE.CylinderGeometry(r, r, 0.26, 10).rotateZ(Math.PI / 2), "#1b1b22", x, r, z);
        this.add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.29, 8).rotateZ(Math.PI / 2), "#b9bcc6", x, r, z);
      }
    }
    return this;
  }

  get empty(): boolean {
    return this.parts.length === 0;
  }

  geometry(): THREE.BufferGeometry {
    return mergeGeometries(this.parts);
  }
}

/** The same "random" numbers every time, so the city never changes between races. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SignStyle {
  background: string;
  color?: string;
  border?: boolean;
  align?: "left" | "center";
}

/** A flat board with text that faces the player. */
export function textBoard(lines: string[], width: number, height: number, style: SignStyle): THREE.Mesh {
  const canvas = document.createElement("canvas");
  const scale = Math.min(64, 640 / width);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const c = canvas.getContext("2d")!;
  c.fillStyle = style.background;
  c.fillRect(0, 0, canvas.width, canvas.height);
  if (style.border) {
    c.strokeStyle = "#ffffff";
    c.lineWidth = canvas.height * 0.03;
    const inset = canvas.height * 0.05;
    c.strokeRect(inset, inset, canvas.width - inset * 2, canvas.height - inset * 2);
  }
  const lineHeight = (canvas.height * 0.86) / lines.length;
  const pad = canvas.width * 0.06;
  c.fillStyle = style.color ?? "#ffffff";
  c.textBaseline = "middle";
  c.textAlign = style.align ?? "center";
  lines.forEach((line, i) => {
    let size = lineHeight * 0.72;
    c.font = `800 ${size}px "Overpass Variable", sans-serif`;
    size *= Math.min(1, (canvas.width - pad * 2) / c.measureText(line).width);
    c.font = `800 ${size}px "Overpass Variable", sans-serif`;
    c.fillText(line, style.align === "left" ? pad : canvas.width / 2, canvas.height * 0.07 + lineHeight * (i + 0.54));
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map }));
}
