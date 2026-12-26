// Dust, sparks and rings for jumping, landing and crashing. Only for looks: nothing here changes the race.
import * as THREE from "three";

const PIECES = 90;
const RINGS = 6;

export type Burst = "jump" | "roof" | "ground" | "crash";

const STYLE: Record<Burst, { color: string; pieces: number; spread: number; up: number; ring: number }> = {
  jump: { color: "#ffffff", pieces: 10, spread: 3, up: 2, ring: 1.3 },
  roof: { color: "#ffd23f", pieces: 14, spread: 4.5, up: 3.5, ring: 2 },
  ground: { color: "#cbb79c", pieces: 10, spread: 4, up: 1.8, ring: 1.4 },
  crash: { color: "#ff5a3c", pieces: 26, spread: 7, up: 7, ring: 3 },
};

export function createEffects(scene: THREE.Scene) {
  const pieces = Array.from({ length: PIECES }, () => ({ at: new THREE.Vector3(), move: new THREE.Vector3(), life: 0, size: 0 }));
  const cloud = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), PIECES);
  cloud.frustumCulled = false;
  const color = new THREE.Color();
  for (let i = 0; i < PIECES; i++) cloud.setColorAt(i, color.set("#ffffff"));
  scene.add(cloud);

  const rings = Array.from({ length: RINGS }, () => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1, 32),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0, size: 1, speed: 0 };
  });

  let nextPiece = 0;
  let nextRing = 0;
  const matrix = new THREE.Matrix4();

  return {
    /** speed is how fast the player runs, so the dust stays in view instead of vanishing behind. */
    burst(kind: Burst, x: number, y: number, z: number, speed: number) {
      const style = STYLE[kind];
      for (let i = 0; i < style.pieces; i++) {
        const index = nextPiece++ % PIECES;
        const piece = pieces[index];
        const angle = Math.random() * Math.PI * 2;
        const force = style.spread * (0.4 + Math.random() * 0.6);
        piece.at.set(x, y + 0.1, z);
        piece.move.set(Math.cos(angle) * force, style.up * (0.4 + Math.random() * 0.6), Math.sin(angle) * force - speed * 0.7);
        piece.life = 1;
        piece.size = 0.12 + Math.random() * 0.14;
        cloud.setColorAt(index, color.set(style.color));
      }
      cloud.instanceColor!.needsUpdate = true;

      const ring = rings[nextRing++ % RINGS];
      ring.life = 1;
      ring.size = style.ring;
      ring.speed = speed * 0.85;
      ring.mesh.position.set(x, y + 0.06, z);
      (ring.mesh.material as THREE.MeshBasicMaterial).color.set(style.color);
    },

    update(dt: number) {
      pieces.forEach((piece, i) => {
        piece.life = Math.max(0, piece.life - dt * 2);
        piece.move.y -= 12 * dt;
        piece.at.addScaledVector(piece.move, dt);
        const size = piece.size * piece.life;
        matrix.makeScale(size, size, size).setPosition(piece.at);
        cloud.setMatrixAt(i, matrix);
      });
      cloud.instanceMatrix.needsUpdate = true;
      for (const ring of rings) {
        ring.life = Math.max(0, ring.life - dt * 3);
        ring.mesh.visible = ring.life > 0;
        ring.mesh.position.z -= ring.speed * dt;
        ring.mesh.scale.setScalar(ring.size * (1.2 - ring.life * 0.8));
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = ring.life * 0.8;
      }
    },
  };
}
