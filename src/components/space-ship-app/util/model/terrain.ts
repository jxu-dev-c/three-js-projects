import * as THREE from "three";

// Scatter a sparse field of small, partially buried rocks beyond the
// footprint. These follow the sphere exactly, even on the much smaller Europa.
export function terrain(radius: number, center: THREE.Vector3, span: number, ice: boolean) {
  const count = 340;
  const geometry = new THREE.DodecahedronGeometry(1);
  const material = new THREE.MeshStandardMaterial({
    color: ice ? 0xb7c3cc : 0x79797a,
    roughness: ice ? 0.57 : 0.93,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(geometry, material, count);
  const pose = new THREE.Object3D();
  let state = 102;
  const rand = () => (state = state * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const reach = span * (0.29 + rand() * 0.95);
    const x = Math.cos(angle) * reach;
    const z = Math.sin(angle) * reach;
    const r = span * (0.0014 + 0.013 * rand() ** 4);
    pose.position.set(x, Math.sqrt(Math.max(0, radius * radius - reach * reach)) - radius, z);
    pose.position.x += center.x;
    pose.position.z += center.z;
    pose.rotation.set(rand() * 2, rand() * 6, rand() * 2);
    pose.scale.set(r, r * (0.32 + rand() * 0.54), r * (0.55 + rand()));
    pose.updateMatrix();
    rocks.setMatrixAt(i, pose.matrix);
    rocks.setColorAt(i, new THREE.Color().setScalar(0.38 + 0.62 * rand()));
  }
  rocks.name = "surface-debris";
  rocks.castShadow = rocks.receiveShadow = true;
  return rocks;
}
