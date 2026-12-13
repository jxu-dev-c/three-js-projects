import * as THREE from "three";
import { createFlyby } from "./flyby";

test("a pass crosses the shifted frustum in world space and stops on focus change", () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 20000);
  camera.setViewOffset(1600, 1000, 220, 60, 1600, 1000);
  camera.position.z = 20;
  camera.updateMatrixWorld();
  const rig = { orbitalTarget: new THREE.Group(), focusPosition: new THREE.Vector3() };
  const group = createFlyby(rig, () => 0.25);
  const fragments = group.children[0] as THREE.InstancedMesh;
  const step = (dt: number) => group.userData.update(dt, 0, camera);
  const position = () => {
    const matrix = new THREE.Matrix4();
    fragments.getMatrixAt(0, matrix);
    return fragments.localToWorld(new THREE.Vector3().setFromMatrixPosition(matrix));
  };
  step(1);
  expect(fragments.visible).toBe(false);
  step(1);
  expect(fragments.visible).toBe(true);
  expect(position().project(camera).x).toBeLessThan(-1);
  step(0.25);
  const midway = position();
  expect(midway.z).toBeGreaterThan(0);
  expect(Math.abs(midway.clone().project(camera).x)).toBeLessThan(0.1);
  camera.position.x = 1;
  camera.updateMatrixWorld();
  step(0);
  expect(position().distanceTo(midway)).toBeLessThan(1e-6);
  step(0.4);
  expect(position().project(camera).x).toBeGreaterThan(1);
  rig.orbitalTarget = new THREE.Group();
  step(0.1);
  expect(fragments.visible).toBe(false);
});

test.each([0, 0.999])("even the trailing fragments cross the view before a short pause (%s)", seed => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 20000);
  camera.setViewOffset(1600, 1000, 1700, -800, 1600, 1000);
  const rig = { orbitalTarget: new THREE.Group(), focusPosition: new THREE.Vector3(0, 0, -15) };
  const group = createFlyby(rig, () => seed);
  const fragments = group.children[0] as THREE.InstancedMesh;
  const step = (dt: number) => group.userData.update(dt, 0, camera);
  step(1.75);
  expect(fragments.visible).toBe(true);
  expect(fragments.count).toBe(seed === 0 ? 5 : 9);
  const seen = new Set<number>();
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  for (let frame = 0; frame < 110 && fragments.visible; frame++) {
    for (let i = 0; i < fragments.count; i++) {
      fragments.getMatrixAt(i, matrix);
      position.setFromMatrixPosition(matrix).project(camera);
      if (Math.max(Math.abs(position.x), Math.abs(position.y), Math.abs(position.z)) < 1) seen.add(i);
    }
    step(1 / 60);
  }
  expect(seen.size).toBe(fragments.count);
  expect(fragments.visible).toBe(false);
  step(4);
  expect(fragments.visible).toBe(true);
});

test("reduced motion suppresses flybys and cancels an in-progress pass", () => {
  const media = { matches: true };
  const original = window.matchMedia;
  window.matchMedia = () => media as MediaQueryList;
  try {
    const camera = new THREE.PerspectiveCamera();
    const rig = { orbitalTarget: new THREE.Group(), focusPosition: new THREE.Vector3(0, 0, -15) };
    const group = createFlyby(rig, () => 0.1);
    const step = (dt: number) => group.userData.update(dt, 0, camera);
    step(3);
    expect(group.children[0].visible).toBe(false);
    media.matches = false;
    step(2);
    expect(group.children[0].visible).toBe(true);
    media.matches = true;
    step(0);
    expect(group.children[0].visible).toBe(false);
  } finally {
    window.matchMedia = original;
  }
});
