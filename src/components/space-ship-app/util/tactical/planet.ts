import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { buildStations, StationData, Surface } from "./stations";

// Shared wiring for every planet group: spin, shader clock, stations, and the
// per-frame userData.update hook that initThree calls while the group is visible.

export type PlanetUpdate = (dt: number, elapsed: number, camera: THREE.Camera) => void;

export interface PlanetRig {
  group: THREE.Group;
  surface: THREE.Mesh;
  surfaceSpeed?: number;
  time?: THREE.IUniform<number>;
  stations?: StationData[];
  extraSurfaces?: Record<string, Surface>;
  radius: number;
  extraUpdate?: PlanetUpdate;
}

export async function rigPlanet({
  group,
  surface,
  surfaceSpeed = 0.03,
  time,
  stations = [],
  extraSurfaces = {},
  radius,
  extraUpdate,
}: PlanetRig) {
  surface.name = "surface";
  const { registry, update: updateStations, setFocus, setDetail: showStations } = await buildStations(
    group,
    { planet: { mesh: surface, radius }, ...extraSurfaces },
    stations
  );

  let inspecting = false;
  let detailed = false;
  const update: PlanetUpdate = (dt, elapsed, camera) => {
    if (time) time.value = elapsed;
    if (detailed && !inspecting) {
      surface.rotation.y += surfaceSpeed * dt;
      extraUpdate?.(dt, elapsed, camera);
    }
    updateStations(dt, camera);
  };

  // The physical rings stay visible when hiding the tactical labels.
  const setDetail = (on: boolean) => {
    detailed = on;
    showStations(on);
    group.traverse((child) => {
      if (child instanceof CSS2DObject) child.visible = on;
    });
  };

  group.userData.update = update;
  group.userData.setDetail = setDetail;
  group.userData.stations = registry;
  group.userData.setFocus = (id: string | null) => {
    inspecting = !!id;
    setFocus(id);
  };
  group.userData.radius = radius;
  return group;
}
