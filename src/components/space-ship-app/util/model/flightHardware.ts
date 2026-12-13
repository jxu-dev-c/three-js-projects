import * as THREE from "three";

type Point = [number, number, number];
export type Port = { lip: Point; axis: Point; radius: number };
const steel = 0x919396;
const carbon = 0x34383c;
const bronze = 0xad8355;
const up = new THREE.Vector3(0, 1, 0);

// Work in the glTFs' metre coordinates, before map scaling. Batch all the
// stationary parts of an assembly into one indexed, vertex-coloured draw.
class Fittings {
  private ports: Port[] = [];
  readonly drives: Port[] = [];
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];

  private add(geometry: THREE.BufferGeometry, color: number) {
    const { position, normal, uv } = geometry.attributes;
    // Reuse the corresponding PBR tile. The vertex tint supplies pigment,
    // so even the moving nozzle assemblies share the ship's two data maps.
    const tile = color === bronze ? 7 : color === steel ? 2 : 1;
    const offset = this.positions.length / 3;
    const tint = new THREE.Color(color);
    for (let i = 0; i < position.count; i++) {
      this.positions.push(position.getX(i), position.getY(i), position.getZ(i));
      this.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      this.colors.push(tint.r, tint.g, tint.b);
      this.uv.push((tile % 4 + .06 + .88 * uv.getX(i)) / 4,
        (Math.floor(tile / 4) + .06 + .88 * uv.getY(i)) / 4);
    }
    const indices = geometry.index!;
    for (let i = 0; i < indices.count; i++) this.indices.push(offset + indices.getX(i));
  }

  box(at: Point, size: Point, color = carbon) {
    this.add(new THREE.BoxGeometry(...size).translate(...at), color);
  }

  tube(a: Point, b: Point, r: number, color = steel, end = r, open = false) {
    const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const geo = new THREE.CylinderGeometry(end, r, axis.length(), open ? 16 : 10, 1, open);
    const center = new THREE.Vector3(...a).addScaledVector(axis, 0.5);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    this.add(geo.translate(center.x, center.y, center.z), color);
  }

  // Recessed dark throat, flared bell and a machined lip.
  nozzle(at: Point, direction: Point, scale: number) {
    const p = (t: number): Point => [
      at[0] + direction[0] * t * scale,
      at[1] + direction[1] * t * scale,
      at[2] + direction[2] * t * scale,
    ];
    const port = { lip: p(1.63), axis: direction, radius: scale };
    if (!direction[0]) this.ports.push(port);
    this.tube(p(0), p(0.38), 0.63 * scale, bronze);
    this.tube(p(0.38), p(1.52), 0.44 * scale, carbon, scale, true);
    this.tube(p(1.49), p(1.63), 1.04 * scale, steel, 1.04 * scale, true);
    this.tube(p(1.61), p(0.46), 0.91 * scale, 0x16191e, 0.38 * scale);
    return port;
  }

  finish(hull?: THREE.MeshStandardMaterial) {
    if (!this.indices.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: hull?.normalMap ?? null,
      metalnessMap: hull?.metalnessMap ?? null,
      roughnessMap: hull?.roughnessMap ?? null,
      metalness: hull?.metalnessMap ? 1 : 0.72,
      roughness: hull?.roughnessMap ? 0.89 : 0.36,
    }));
    mesh.userData.ports = this.ports;
    mesh.userData.drives = this.drives;
    mesh.name = "flight-hardware";
    return mesh;
  }
}

export function flightHardware(id: string, hull?: THREE.MeshStandardMaterial) {
  const parts = new Fittings();
  for (const side of [-1, 1]) {
    if (id === "PRX-01") {
      // Two opposed attitude-control pods on each side of the bow and stern.
      for (const [x, z] of [[-352, 111], [309, 65]]) {
        parts.box([x, 0, side * z], [24, 24, 14]);
        for (const sign of [-1, 1]) {
          parts.nozzle([x, sign * 11, side * z], [0, sign, 0], 5.6);
          parts.nozzle([x + 5.8 * sign, 0, side * (z + 6)], [0, 0, side], 5.1);
        }
      }
      // Coolant lines, retaining clips and cross-braces between radiator decks.
      for (const y of [-48, 48]) {
        for (const z of [69, 76, 103]) parts.tube([-363, y, side * z], [-99, y, side * z], 1.45);
        for (let x = -357; x < -90; x += 38) parts.box([x, y, side * 86], [3, 5, 42], bronze);
      }
      for (let i = 0; i < 7; i++) {
        const x = -357 + i * 37;
        const y = i % 2 ? -42 : 42;
        parts.tube([x, y, side * 108], [x + 37, -y, side * 108], 1.25);
      }
    }
    if (id === "STN-01") {
      // External service runs along both laboratory modules.
      for (const z of [6.88, 7.35, 7.82]) {
        parts.tube([-11, 4.36, side * z], [24.5, 4.36, side * z], 0.105, z === 7.35 ? bronze : steel);
      }
      for (let x = -9; x < 26; x += 4.8) parts.box([x, 4.22, 7.35 * side], [0.28, 0.59, 1.62]);
      for (const x of [-8.7, 24.4]) {
        parts.box([x, 0.85, side * 11.54], [1.83, 1.34, 0.52]);
        for (const dx of [-0.41, 0.41]) parts.nozzle([x + dx, 0.85, side * 11.72], [0, 0, side], 0.34);
      }
    }
    if (id === "STN-03") {
      // Light gantries sit outboard of the moving manipulator arms.
      for (const x of [-95, -31.65, 31.65, 95]) {
        for (const dx of [-3, 3]) parts.tube([x + dx, -33, side * 42], [x + dx, 32, side * 42], 0.52);
        for (let y = -31; y < 29; y += 6) parts.box([x, y, side * 42], [7.6, 0.46, 1.5], bronze);
      }
    }
    if (id === "LNA-01") {
      // Outside the bus, below the reflector and clear of both solar wings.
      for (const x of [-0.69, 0.69]) {
        parts.box([x, -0.82, side * 1.09], [0.43, 0.35, 0.24]);
        parts.nozzle([x, -0.82, side * 1.19], [0, 0, side], 0.125);
      }
    }
    if (id === "LNA-02A") {
      for (const x of [-7.3, 6.1]) {
        parts.box([x, 1.1, side * 4.75], [1.64, 1.29, 0.6]);
        for (const dx of [-0.38, 0.38]) parts.nozzle([x + dx, 1.1, side * 5], [0, 0, side], 0.32);
      }
    }
    if (id === "JOV-02") {
      // Outboard of the aft radiators. The downward-facing tube is an instrument.
      parts.box([-4.77, -0.24, side * 0.98], [0.53, 0.51, 0.51]);
      parts.drives.push(parts.nozzle([-5, -0.24, side * 0.98], [-1, 0, 0], 0.21));
      parts.box([-3.2, -0.3, side * 1.68], [0.97, 0.81, 0.28]);
      for (const dx of [-0.21, 0.21]) parts.nozzle([-3.2 + dx, -0.3, side * 1.8], [0, 0, side], 0.17);
    }
  }
  if (id === "PRX-01") {
    // Ribbed liner inside the existing main engine bell.
    for (let i = 0; i < 32; i++) {
      const a = i * Math.PI / 16;
      const inner = (x: number, r: number): Point => [x, r * Math.sin(a), r * Math.cos(a)];
      parts.tube(inner(-419, 29), inner(-491, 71), 1.26, i % 4 ? steel : bronze);
    }
    // A ring of verniers around the existing main engine bell.
    for (let i = 0; i < 8; i++) {
      const angle = (i + 0.5) * Math.PI / 4;
      const at = (r: number): Point => [-463, r * Math.sin(angle), r * Math.cos(angle)];
      parts.tube(at(71), at(94), 7.4, carbon);
      parts.nozzle(at(92), [-1, 0, 0], 10.5);
    }
  }
  if (id === "LNA-01") {
    // Six small bells already authored on the underside of the relay.
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      parts.drives.push({
        lip: [0.88 * Math.cos(a), -1.39, 0.88 * Math.sin(a)], axis: [0, -1, 0], radius: 0.098,
      });
    }
  }
  return parts.finish(hull);
}
