import * as THREE from "three";
import { createLens } from "./lens";

test("lens tracks view-space distance, the shifted optical axis and release of focus", () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 20000);
  camera.setViewOffset(1000, 1000, 100, 0, 1000, 1000);
  camera.position.set(0, 0, 20);
  camera.updateMatrixWorld();
  const depth = new THREE.DepthTexture(64, 64);
  const bloom = new THREE.Texture();
  const lens = createLens(depth, bloom, new THREE.Texture(), new THREE.Texture(), camera);
  const { tDepth, focus, axis } = lens.material.uniforms;
  const subject = { focusPosition: new THREE.Vector3(5, 1, 2), focusRadius: 3 };
  lens.update(0.1);
  expect(lens.material.uniforms.tBloom.value).toBe(bloom);
  expect(tDepth.value).toBe(depth);
  expect(focus.value.z).toBe(0);
  expect(axis.value.x).toBeCloseTo(0.4);
  lens.update(0.1, subject);
  expect(focus.value.x).toBeCloseTo(18);
  expect(focus.value.y).toBeCloseTo(2.7);
  const aperture = focus.value.z;
  expect(aperture).toBeGreaterThan(0);
  lens.update(0.1);
  expect(focus.value.z).toBeLessThan(aperture);
  lens.update(1);
  expect(focus.value.z).toBeLessThan(0.01);
});
