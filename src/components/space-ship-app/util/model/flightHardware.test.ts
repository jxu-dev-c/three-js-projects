import * as THREE from "three";
import { flightHardware } from "./flightHardware";
import { navigationLights } from "./navigationLights";
import { terrain } from "./terrain";
import { transitSpeed } from "../shaders/transit";

test.each(["PRX-01", "STN-01", "STN-03", "LNA-02A", "JOV-02"])(
  "%s batches the additional fittings with valid indices and normals", id => {
    const fittings = flightHardware(id)!;
    const geometry = fittings.geometry;
    const { position, normal, color } = geometry.attributes;
    expect(geometry.groups).toHaveLength(0);
    expect(position.count).toBe(normal.count);
    expect(position.count).toBe(color.count);
    expect(geometry.index!.count / 3).toBeLessThan(8000);
    expect(geometry.index!.array.every(index => index < position.count)).toBe(true);
    geometry.computeBoundingSphere();
    expect(geometry.boundingSphere!.radius).toBeGreaterThan(0);
    expect(navigationLights(id)!.material.depthWrite).toBe(false);
  }
);

test.each([[15, 5.04], [3, 1.87]])("debris follows the sphere at radius %s", (radius, span) => {
  const center = new THREE.Vector3(0.15, 0.3, -0.27);
  const rocks = terrain(radius, center, span, radius === 3);
  const matrix = new THREE.Matrix4();
  const origin = new THREE.Vector3(center.x, -radius, center.z);
  for (let i = 0; i < rocks.count; i += 7) {
    rocks.getMatrixAt(i, matrix);
    expect(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(origin)).toBeCloseTo(radius, 5);
  }
});

test("flight trails peak at midflight and vanish on approach and departure", () => {
  expect([0, 0.25, 0.5, 0.75, 1].map(transitSpeed)).toEqual([0, 0.25, 1, 0.25, 0]);
});
