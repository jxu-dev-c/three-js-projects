import * as THREE from "three";
import { loadAssembly } from "./fleet";
import { COLOR } from "./palette";
import { flightHardware } from "../model/flightHardware";
import { attitudeControl } from "../model/attitude";
import { createDrive, drivePower, satelliteDrives } from "../shaders/drive";
import { navigationLights } from "../model/navigationLights";
import { terrain } from "../model/terrain";
import { yardArc } from "../model/yardArc";
import { lightHull } from "../shaders/fleetLight";
import type { Surface } from "./stations";

// These are map symbols. Preserve the authored footprint in scene units while
// keeping every part of an assembly at the same metres-to-map scale.
const spans: Record<string, number> = {
  "PRX-01": 17, "STN-01": 9.4, "STN-02": 7, "STN-03": 10,
  "LNA-01": 4.2, "LNA-02": 8, "LNA-03": 3.6, "JOV-01": 3.4, "JOV-02": 4.6,
};

export type Detail = "near" | "far" | "point";

// Projected diameter in CSS pixels. Separate entry/exit thresholds keep a
// moving object from alternating levels at a boundary.
export function detailFor(diameter: number, previous: Detail): Detail {
  if (diameter >= (previous === "near" ? 128 : 160)) return "near";
  if (diameter >= (previous === "point" ? 26 : 20)) return "far";
  return "point";
}

// A single small radial falloff shared by all the navigation lights.
function beaconTexture() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size + 0.5) / size - 0.5;
    const y = (Math.floor(i / size) + 0.5) / size - 0.5;
    const d = x * x + y * y;
    const alpha = Math.min(1, Math.exp(-d * 24) * 0.45 + Math.exp(-d * 180) * 1.6);
    data.set([255, 255, 255, Math.round(255 * alpha)], i * 4);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const falloff = beaconTexture();

function beacon(surface: boolean) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: falloff,
    color: (surface ? COLOR.accent : COLOR.ice).clone().multiplyScalar(3),
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sprite.name = "point";
  return sprite;
}

// The bases are authored on a tangent plane at y=0. Extend their lower
// supports by the drop to the sphere, fading to zero below the main deck.
function fitSupports(group: THREE.Group, radius: number, center: THREE.Vector3, height: number) {
  const p = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const inverse = mesh.matrixWorld.clone().invert();
    const source = mesh.geometry.getAttribute("position");
    // Fleet clones share quantized geometry. Extended feet can fall outside
    // the original [-1, 1] range, so give this instance floating-point positions.
    const positions = new THREE.BufferAttribute(new Float32Array(source.count * 3), 3);
    for (let i = 0; i < source.count; i++) {
      p.fromBufferAttribute(source, i).applyMatrix4(mesh.matrixWorld);
      const x = p.x - center.x;
      const z = p.z - center.z;
      const drop = radius - Math.sqrt(Math.max(0, radius * radius - x * x - z * z));
      p.y -= drop * (1 - THREE.MathUtils.smoothstep(p.y, 0, height * 0.25));
      p.applyMatrix4(inverse);
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    mesh.geometry = mesh.geometry.clone().setAttribute("position", positions);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  });
}

export async function stationPrototype(id: string, body: Surface, landed: boolean, scale = 1) {
  const [near, far]: THREE.Group[] = await Promise.all([loadAssembly(id, false), loadAssembly(id, true)]);
  near.name = "near";
  far.name = "far";
  const bounds = new THREE.Box3().setFromObject(near);
  const size = bounds.getSize(new THREE.Vector3());
  const units = (spans[id] ?? 5) * scale / size.x;
  if (landed) {
    const center = bounds.getCenter(new THREE.Vector3());
    for (const group of [near, far]) fitSupports(group, body.radius / units, center, size.y);
    bounds.setFromObject(near).getSize(size);
  }
  // Detail is attached after the framing and support calculations. Keep the
  // existing inspection bounds and the streamed low models unchanged.
  const equip = (model: THREE.Object3D, key: string) => {
    const hull = model.getObjectByProperty("isMesh", true) as THREE.Mesh | undefined;
    const hardware = flightHardware(key, hull?.material as THREE.MeshStandardMaterial | undefined);
    const lights = navigationLights(key, model.userData.openBerths);
    if (hardware) model.add(hardware);
    if (lights) model.add(lights);
  };
  equip(near, id);
  if (id === "LNA-02") {
    const shuttle = near.children.find(child => child.userData.id === "LNA-02A");
    if (shuttle) equip(shuttle, "LNA-02A");
  }
  const drive = id === "PRX-01" ? createDrive() : undefined;
  const arc = id === "STN-03" ? yardArc() : undefined;
  const offset = bounds.getCenter(new THREE.Vector3()).multiplyScalar(-units);
  const lift = landed ? -offset.y : 0;
  for (const group of [near, far]) {
    group.position.copy(offset);
    group.scale.setScalar(units);
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = object.receiveShadow = true;
        lightHull(object.material, body, id, drive && {
          frame: group.matrixWorld, power: drive.material.uniforms.power,
        }, arc && group === near ? { frame: near.matrixWorld, source: arc.source } : undefined);
      }
    });
  }
  if (arc) {
    near.add(arc.sparks);
    near.userData.updateArc = arc.update;
  }
  if (landed) {
    near.add(terrain(body.radius / units, bounds.getCenter(new THREE.Vector3()), size.x, id === "JOV-01"));
  }
  const root = new THREE.Group();
  root.name = id;
  const point = beacon(landed);
  root.add(near, far, point);
  if (drive) {
    // The same glow follows both LODs. Keep it outside the bounds used
    // for selection, camera distance and the directional shadow map.
    const mount = new THREE.Group();
    mount.position.copy(offset);
    mount.scale.setScalar(units);
    mount.add(drive);
    root.add(mount);
  }
  near.visible = point.visible = false;
  const halfSize = size.multiplyScalar(units / 2);
  return { root, lift, halfSize };
}

export function animateModel(root: THREE.Group, radius: number) {
  const [near, far, point] = root.children;
  const drive = root.getObjectByName("main-drive") as ReturnType<typeof createDrive> | undefined;
  // The shuttle in the hub is docked. Only free-flying vessels pulse.
  const hardware = near.children.find(node => node.name === "flight-hardware")?.userData;
  if (hardware?.drives.length) near.add(satelliteDrives(hardware.drives));
  const ports = hardware?.ports;
  const rcs = ports?.length ? attitudeControl(ports) : undefined;
  if (rcs) near.add(rcs.jets);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const clocks: THREE.IUniform<number>[] = [];
  const rotors: { node: THREE.Object3D; axis: "x" | "y"; speed: number }[] = [];
  root.traverse(node => {
    if (node instanceof THREE.Points && node.name === "navigation-lights") {
      clocks.push(node.material.uniforms.seconds);
    }
    if (node.name === "Habitat") rotors.push({ node, axis: "y", speed: 0.12 });
    if (node.name === "Habitat_A") rotors.push({ node, axis: "x", speed: 0.18 });
    if (node.name === "Habitat_B") rotors.push({ node, axis: "x", speed: -0.18 });
  });
  let burnTime = 0;
  let detail: Detail = "far";
  return (dt: number, pixelsPerUnit: number) => {
    const diameter = 2 * radius * pixelsPerUnit;
    detail = detailFor(diameter, detail);
    near.visible = detail === "near";
    far.visible = detail === "far";
    point.visible = detail === "point";
    if (rcs && near.visible) {
      if (reduced?.matches) {
        rcs.jets.visible = false;
        near.quaternion.identity();
      } else {
        rcs.update(dt);
        near.quaternion.copy(rcs.rotation);
      }
    }
    near.userData.updateArc?.(dt, near.visible && !reduced?.matches);
    if (drive) {
      drive.visible = !point.visible;
      burnTime += dt;
      drive.material.uniforms.power.value = reduced?.matches ? 1 : drivePower(burnTime);
      drive.parent!.quaternion.copy(near.visible ? near.quaternion : far.quaternion);
    }
    // At interplanetary distances the system beacon takes over.
    if (point.visible) point.scale.setScalar(17 * THREE.MathUtils.smoothstep(diameter, 0, 5) / pixelsPerUnit);
    if (reduced?.matches) return;
    for (const clock of clocks) clock.value += dt;
    for (const rotor of rotors) rotor.node.rotation[rotor.axis] += dt * rotor.speed;
  };
}
