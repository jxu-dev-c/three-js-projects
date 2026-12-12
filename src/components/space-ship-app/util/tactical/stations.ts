import * as THREE from "three";
import { animateModel, stationPrototype } from "./stationModel";
import { createPin, createOrbitPath, createLinkLines, latLonToVec3, Pin } from "./markers";

const DEG = Math.PI / 180;

export interface StationData {
  id: string;
  name: string;
  type: string;
  kind: string;
  pinHeight?: number;
  on?: string;
  lat?: number;
  lon?: number;
  scale?: number;
  count?: number;
  links?: boolean;
  orbit?: {
    radius: number;
    inclination?: number;
    roll?: number;
    phase?: number;
    speed?: number;
    planeSpread?: number;
  };
  description?: string;
  readout: { alt: string; status: string; [key: string]: string | number };
}

export interface StationEntry {
  data: StationData;
  objects: THREE.Object3D[];
  target: THREE.Object3D;
  pin: Pin;
  // bounding radius of the primary model in world units, used to frame the camera
  radius: number;
  halfSize: THREE.Vector3;
  highlight: (on: boolean) => void;
  hover: (on: boolean) => void;
}

export type StationRegistry = Map<string, StationEntry>;

export interface Surface {
  mesh: THREE.Object3D;
  radius: number;
}

export const STATION_HOVER_EVENT = "station-hover";
export const STATION_SELECT_EVENT = "station-select";

const UP = new THREE.Vector3(0, 1, 0);

export async function buildStations(
  planet: THREE.Group,
  surfaces: Record<string, Surface>,
  data: StationData[]
) {
  const registry: StationRegistry = new Map();
  const models: { object: THREE.Object3D; animate: ReturnType<typeof animateModel> }[] = [];

  const carriers: { obj: THREE.Object3D; speed: number; id: string }[] = [];
  let detailed = true;
  let focusedId: string | null = null;
  let hoveredId: string | null = null;
  const linkUpdates: (() => void)[] = [];
  const stationsRoot = new THREE.Group();
  stationsRoot.name = "stations";
  planet.add(stationsRoot);

  for (const station of data) {
    const surface = station.kind === "surface" ? surfaces[station.on ?? "planet"] : undefined;
    const objects: THREE.Group[] = [];
    const paths: THREE.Object3D[] = [];
    const { root, lift, halfSize } = await stationPrototype(
      station.id, surface ?? surfaces.planet, !!surface, station.scale
    );
    const radius = halfSize.length();
    const make = () => {
      const object = objects.length ? root.clone() : root;
      objects.push(object);
      return object;
    };

    if (surface) {
      const obj = make();
      obj.position.copy(latLonToVec3(station.lat ?? 0, station.lon ?? 0, surface.radius + lift));
      const normal = obj.position.clone().normalize();
      obj.quaternion.setFromUnitVectors(UP, normal);
      surface.mesh.add(obj);
    } else {
      const orbit = station.orbit ?? { radius: 35 };
      const count = station.count ?? 1;
      for (let i = 0; i < count; i++) {
        const roll = new THREE.Group();
        roll.rotation.z = (orbit.roll ?? 0) * DEG;
        const incl = new THREE.Group();
        // planeSpread fans a fleet across separate orbital planes
        incl.rotation.x = ((orbit.inclination ?? 0) + i * (orbit.planeSpread ?? 0)) * DEG;
        roll.add(incl);
        if (i === 0 || orbit.planeSpread) {
          const path = createOrbitPath(orbit.radius);
          paths.push(path);
          incl.add(path);
        }
        const carrier = new THREE.Group();
        carrier.rotation.y = ((orbit.phase ?? 0) + (orbit.planeSpread ? i * 40 : (i * 360) / count)) * DEG;
        incl.add(carrier);
        const obj = make();
        obj.position.x = orbit.radius;
        // face along the direction of travel
        obj.rotation.y = Math.PI / 2;
        carrier.add(obj);
        carriers.push({ obj: carrier, speed: (orbit.speed ?? 0.05) * (1 + i * 0.03), id: station.id });
        stationsRoot.add(roll);
      }
      if (station.links && objects.length > 1) {
        const link = createLinkLines(stationsRoot, objects);
        paths.push(link.lines);
        stationsRoot.add(link.lines);
        linkUpdates.push(() => { if (link.lines.visible) link.update(); });
      }
    }

    // Create individual animation state only after the fleet has been cloned.
    for (const object of objects) models.push({ object, animate: animateModel(object, radius) });

    const pin = createPin({
      id: station.id,
      name: station.name,
      sub: `${station.id} · ${station.readout.alt} · ${station.readout.status}`,
      height: station.pinHeight ?? (surface ? 5 : 4),
      accent: !!surface,
    });
    stationsRoot.add(pin.group);

    // the focused site stays lit while hovers come and go
    const highlight = (on: boolean) => {
      const lit = on || hoveredId === station.id || focusedId === station.id;
      pin.setActive(lit);
      paths.forEach(path => { path.visible = detailed && !focusedId && lit; });
    };
    const hover = (on: boolean) => {
      if (on) setHover(station.id);
      else if (hoveredId === station.id) setHover(null);
    };
    highlight(false);
    pin.element.addEventListener("mouseenter", () => hover(true));
    pin.element.addEventListener("mouseleave", () => hover(false));
    pin.element.addEventListener("click", (event) => {
      event.stopPropagation();
      window.dispatchEvent(new CustomEvent(STATION_SELECT_EVENT, { detail: { id: station.id } }));
    });

    registry.set(station.id, { data: station, objects, target: objects[0], pin, radius, halfSize, highlight, hover });
  }

  function setHover(id: string | null) {
    if (hoveredId === id) return;
    const previous = hoveredId;
    hoveredId = id;
    if (previous) {
      registry.get(previous)?.highlight(false);
      window.dispatchEvent(new CustomEvent(STATION_HOVER_EVENT, { detail: { id: previous, on: false } }));
    }
    if (id) {
      registry.get(id)?.highlight(true);
      window.dispatchEvent(new CustomEvent(STATION_HOVER_EVENT, { detail: { id, on: true } }));
    }
  }

  const world = new THREE.Vector3();
  const center = new THREE.Vector3();
  const toTarget = new THREE.Vector3();
  const closest = new THREE.Vector3();
  const planetQuat = new THREE.Quaternion();
  const mainRadius = surfaces.planet?.radius ?? 25;

  const update = (dt: number, camera: THREE.Camera) => {
    if (!detailed) return;
    // Keep the selected site still so the user can examine a single part.
    carriers.forEach((c) => {
      if (c.id !== focusedId) c.obj.rotation.y += c.speed * dt;
    });
    const focal = window.innerHeight * camera.projectionMatrix.elements[5] * 0.5;
    const selected = focusedId && registry.get(focusedId)?.target;
    planet.getWorldPosition(center);
    for (const { object, animate } of models) {
      object.getWorldPosition(world);
      if (!selected) {
        // Each satellite can be occluded independently of the fleet's label.
        toTarget.copy(world).sub(camera.position);
        const dist = toTarget.length();
        toTarget.divideScalar(Math.max(dist, 1e-6));
        const t = closest.copy(center).sub(camera.position).dot(toTarget);
        closest.copy(camera.position).addScaledVector(toTarget, t);
        object.userData.occluded = t > 0 && t < dist && closest.distanceTo(center) < mainRadius * 0.98;
      }
      world.applyMatrix4(camera.matrixWorldInverse);
      object.visible = world.z < 0 && (!selected || object === selected);
      if (object.visible) animate(dt, focal / -world.z);
    }
    if (focusedId) return;
    linkUpdates.forEach((fn) => fn());
    planet.getWorldQuaternion(planetQuat);

    registry.forEach(entry => {
      const { objects, pin, data } = entry;
      // Keep the label on the first visible unit. Selecting another unit
      // directly overrides this target for the duration of inspection.
      const target = objects.find(o => o.visible && !o.userData.occluded);
      pin.group.visible = pin.label.visible = !!target;
      if (!target) return;
      entry.target = target;
      target.getWorldPosition(world);
      // pins stand upright in world space regardless of planet spin
      stationsRoot.worldToLocal(pin.group.position.copy(world));
      if (data.kind !== "surface") pin.group.position.y += 1.5;
      pin.group.quaternion.copy(planetQuat).invert();
      // Hang the name below high orbits to avoid the navigation bar. Test
      // the unflipped position so the label cannot oscillate between sides.
      pin.group.scale.y = 1;
      pin.label.getWorldPosition(world).project(camera);
      const narrow = window.innerWidth < 576;
      const below = (1 - world.y) * window.innerHeight / 2 < (narrow ? 155 : 128);
      if (below) pin.group.scale.y = -1;
      let anchor = world.x > 0.44 ? 1 : 0;
      if (narrow) {
        // Compact ID labels are 18vw wide. Keep a gutter even when the orbit
        // extends past the screen, without a synchronous DOM measurement.
        const x = (world.x + 1) / 2;
        anchor = 0.5 + (x - THREE.MathUtils.clamp(x, 0.13, 0.87)) / 0.18;
      }
      pin.label.center.set(anchor, below ? 0 : 1);
    });
  };

  const showGuides = () => {
    const visible = detailed && !focusedId;
    registry.forEach(entry => {
      entry.pin.group.visible = visible;
      entry.highlight(false);
    });
  };

  const setFocus = (id: string | null) => {
    setHover(null);
    focusedId = id;
    const selected = id && registry.get(id);
    if (selected) {
      selected.target.userData.occluded = false;
      selected.pin.label.visible = true;
    }
    showGuides();
  };

  const setDetail = (on: boolean) => {
    detailed = on;
    if (!on) setHover(null);
    // At system-map scale only the planetary beacon should be visible.
    models.forEach(({ object }) => { object.visible = on; });
    showGuides();
  };

  return { registry, update, setFocus, setDetail };
}

// Nearest visible site to a screen point, for clicking the models themselves
export function pickStationInstance(
  registry: StationRegistry,
  camera: THREE.Camera,
  clientX: number,
  clientY: number,
  maxDistance = 56
) {
  const point = new THREE.Vector3();
  let best: { entry: StationEntry; object: THREE.Object3D } | null = null;
  let nearest = Infinity;
  for (const entry of Array.from(registry.values())) {
    if (!entry.pin.label.visible) continue;
    for (const object of entry.objects) {
      if (!object.visible || object.userData.occluded) continue;
      object.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse);
      const reach = entry.radius * camera.projectionMatrix.elements[5] * innerHeight / (-2 * point.z);
      point.applyMatrix4(camera.projectionMatrix);
      if (point.z < -1 || point.z > 1) continue;
      const x = ((point.x + 1) / 2) * window.innerWidth;
      const y = ((1 - point.y) / 2) * window.innerHeight;
      const distance = Math.hypot(x - clientX, y - clientY);
      if (distance < Math.max(maxDistance, reach) && distance < nearest) {
        best = { entry, object };
        nearest = distance;
      }
    }
  }
  return best;
}

export function pickStation(...args: Parameters<typeof pickStationInstance>) {
  return pickStationInstance(...args)?.entry.data.id ?? null;
}
