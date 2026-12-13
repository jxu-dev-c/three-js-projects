import * as THREE from "three";
import { attitudeControl, maneuvers } from "./attitude";
import { createDrive, drivePower, satelliteDrives } from "../shaders/drive";
import { flightHardware } from "./flightHardware";
import { navigationLights } from "./navigationLights";
import { terrain } from "./terrain";
import { transitSpeed } from "../shaders/transit";

test.each(["PRX-01", "STN-01", "STN-03", "LNA-01", "LNA-02A", "JOV-02"])(
  "%s batches the additional fittings with valid indices and normals", id => {
    const fittings = flightHardware(id)!;
    const geometry = fittings.geometry;
    const { position, normal, color, uv } = geometry.attributes;
    expect(uv.count).toBe(position.count);
    expect(uv.array.every(value => value >= 0 && value <= 1)).toBe(true);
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

test.each([[15, 4.032], [3, 1.428]])("debris follows the sphere at radius %s", (radius, span) => {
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

test.each(["PRX-01", "STN-01", "LNA-01", "JOV-02"])("%s jets fire in balanced pairs with a counter-pulse", id => {
  const ports = flightHardware(id)!.userData.ports;
  const choices = maneuvers(ports);
  expect(choices.length).toBeGreaterThan(0);
  for (const { pair, reverse } of choices) {
    const force = new THREE.Vector3(...pair.first.axis).add(new THREE.Vector3(...pair.second.axis));
    expect(force.length()).toBe(0);
    expect(pair.torque.dot(reverse.torque)).toBeCloseTo(-1, 4);
  }
});

test("an attitude correction pulses twice and returns to trim", () => {
  const rcs = attitudeControl(flightHardware("PRX-01")!.userData.ports)!;
  const pulses: number[] = [];
  let maxTurn = 0;
  for (let frame = 0; frame < 240; frame++) {
    const visible = rcs.jets.visible;
    rcs.update(1 / 60);
    if (!visible && rcs.jets.visible) pulses.push(frame);
    maxTurn = Math.max(maxTurn, rcs.rotation.angleTo(new THREE.Quaternion()));
    if (pulses.length === 2 && rcs.rotation.w === 1) break;
  }
  expect(pulses).toHaveLength(2);
  expect(maxTurn).toBeGreaterThan(0);
  expect(maxTurn).toBeLessThan(0.021);
  expect(rcs.jets.visible).toBe(false);
  expect(rcs.rotation.w).toBeCloseTo(1, 5);
});

test("the drive brightens in place and stays confined to the bell", () => {
  const drive = createDrive();
  expect(drivePower(0.1)).toBe(0);
  expect(drivePower(1)).toBeGreaterThan(0);
  expect(drivePower(1)).toBeLessThan(1);
  expect(drivePower(3)).toBeGreaterThan(0.95);
  expect(drive.scale.x).toBeLessThan(75);
  expect(drive.material.depthWrite).toBe(false);
  expect(drive.castShadow).toBe(false);
});

test.each([["LNA-01", 6], ["JOV-02", 2]] as const)(
  "%s keeps its drive glow aligned to the nozzle lips and separate from RCS", (id, count) => {
    const { drives, ports } = flightHardware(id)!.userData;
    const glow = satelliteDrives(drives);
    expect(glow.count).toBe(count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < glow.count; i++) {
      glow.getMatrixAt(i, matrix);
      const at = new THREE.Vector3().setFromMatrixPosition(matrix);
      const axis = new THREE.Vector3(0, 1, 0).transformDirection(matrix);
      expect(at.distanceTo(new THREE.Vector3(...drives[i].lip))).toBeLessThan(1e-5);
      expect(axis.dot(new THREE.Vector3(...drives[i].axis))).toBeCloseTo(1, 5);
      expect(ports).not.toContainEqual(drives[i]);
    }
  }
);
