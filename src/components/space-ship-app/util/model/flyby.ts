import * as THREE from "three";
import type { CameraRig } from "../camera/cameraRig";

// A short train of tumbling fragments. Freeze the launch frame in world
// space so panning the camera cannot drag the fragments around with it.
export function createFlyby(rig: Pick<CameraRig, "orbitalTarget" | "focusPosition">, random = Math.random) {
  const group = new THREE.Group();
  group.name = "orbital-fragments";
  const material = new THREE.MeshStandardMaterial({
    flatShading: true, roughness: 0.43, metalness: 0.34, emissive: 0x131820,
  });
  const geometry = new THREE.IcosahedronGeometry(1);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    vertices.setXYZ(i, x + y * 0.31, y * (1 + 0.52 * z), z + x * y * 0.48);
  }
  geometry.computeVertexNormals();
  const colors = [0x85888c, 0x514c46, 0xa0a4a4, 0x676d73];
  const fragments = new THREE.InstancedMesh(geometry, material, colors.length);
  colors.forEach((color, i) => fragments.setColorAt(i, new THREE.Color(color)));
  fragments.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fragments.visible = false;
  fragments.frustumCulled = false;
  group.add(fragments);
  const pieces = Array.from({ length: fragments.count }, () => ({
    start: new THREE.Vector3(), velocity: new THREE.Vector3(),
    spin: new THREE.Vector3(), pose: new THREE.Object3D(),
  }));
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const site = new THREE.Vector3();
  let target: THREE.Object3D | null = null;
  let time = 0, duration = 0;

  function launch(camera: THREE.PerspectiveCamera, range: number) {
    const p = camera.projectionMatrix.elements;
    const direction = random() < 0.5 ? 1 : -1;
    const height = (random() < 0.5 ? -1 : 1) * (0.28 + random() * 0.42);
    const slope = (random() - 0.5) * 0.52;
    const depth = Math.max(1.9 * camera.near, range * (0.16 + random() * 0.12));
    const crossing = 0.42 + random() * 0.31;
    group.position.copy(camera.position);
    group.quaternion.copy(camera.quaternion);
    fragments.count = 2 + Math.floor(random() * 3);
    for (let i = 0; i < fragments.count; i++) {
      const { start, velocity, spin, pose } = pieces[i];
      const z = depth * (1 + 0.21 * i);
      const y = height + (random() - 0.5) * 0.18;
      const x = -(1.25 + i * 0.095) * direction;
      // Invert the shifted projection at the starting depth. All pieces
      // share a drift velocity, so nearby ones pass the lens first.
      start.set((x + p[8]) * z / p[0], (y + p[9]) * z / p[5], -z);
      velocity.set(2.5 * direction / p[0], slope / p[5], 0.17).multiplyScalar(depth / crossing);
      spin.set(4 + random() * 6, 3 + random() * 4, (random() - 0.5) * 9);
      const size = (i ? 0.008 + random() * 0.016 : 0.042 + random() * 0.035) * depth / p[5];
      pose.scale.set(size, size * (0.28 + random() * 0.55), size * (0.14 + random() * 0.35));
    }
    fragments.visible = true;
    duration = crossing * 2.1;
  }

  group.userData.update = (dt: number, _elapsed: number, camera: THREE.PerspectiveCamera) => {
    const next = reduced?.matches ? null : rig.orbitalTarget;
    if (target !== next) {
      target = next;
      fragments.visible = false;
      time = -1.65 - random() * 0.85;
    }
    if (!target || !rig.focusPosition) return;
    time += dt;
    if (time < 0) return;
    if (!fragments.visible) {
      const range = -site.copy(rig.focusPosition).applyMatrix4(camera.matrixWorldInverse).z;
      if (range < camera.near * 3) return;
      launch(camera, range);
      time = 0;
    }
    if (time > duration) {
      fragments.visible = false;
      time = -6 - random() * 9;
      return;
    }
    for (let i = 0; i < fragments.count; i++) {
      const { start, velocity, spin, pose } = pieces[i];
      pose.position.copy(start).addScaledVector(velocity, time);
      pose.rotation.set(spin.x * time, spin.y * time, spin.z * time + i);
      pose.updateMatrix();
      fragments.setMatrixAt(i, pose.matrix);
    }
    fragments.instanceMatrix.needsUpdate = true;
  };
  return group;
}
