import * as THREE from "three";
import { Body } from "./systemMap";
import { createSurfaceAtmosphere } from "./atmosphere";
import { StationRegistry } from "./stations";

// A body that renders as a cheap procedural stand-in (no textures, no
// network) until its full planet is requested. The wrapper exposes the same
// userData API as a full planet group, delegating once the real one arrives.

export const PLANET_LOADED_EVENT = "planet-loaded";

export interface LazyPlanetOptions {
  body: Body;
  tint: THREE.Color;
  load: () => Promise<THREE.Group>;
  prepare?: (group: THREE.Group) => Promise<void>;
}

const EMPTY_REGISTRY: StationRegistry = new Map();

// Keep the proxy silhouette quiet while maps stream in.
function createProxy(radius: number, tint: THREE.Color, terrestrial: boolean) {
  const group = new THREE.Group();
  group.name = "proxy";
  group.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 32),
      new THREE.MeshStandardMaterial({ color: tint, roughness: 1, metalness: 0 })
    )
  );

  if (terrestrial) group.add(createSurfaceAtmosphere(radius, { opacity: 0.4 }));
  return group;
}

export function createLazyPlanet({ body, tint, load, prepare }: LazyPlanetOptions) {
  const wrapper = new THREE.Group();
  wrapper.position.copy(body.position);
  wrapper.rotation.y = body.yaw;
  const proxy = createProxy(body.radius, tint, body.num === 0 || body.num === 1);
  wrapper.add(proxy);

  let full: THREE.Group | null = null;
  let pending: Promise<THREE.Group | null> | null = null;
  let staged: THREE.Group | null = null;
  let detail = false;

  const ensureLoaded = () => {
    if (!pending) {
      pending = Promise.resolve().then(async () => {
        const group = staged ?? await load();
        staged = group;
        await prepare?.(group);
        group.position.set(0, 0, 0);
        group.userData.setDetail(detail);
        wrapper.add(group);
        wrapper.remove(proxy);
        full = group;
        staged = null;
        window.dispatchEvent(new CustomEvent(PLANET_LOADED_EVENT, { detail: { num: body.num } }));
        return group;
      }).catch((error) => {
        // Keep the proxy usable; a later preview/selection can retry.
        pending = null;
        console.warn(`Unable to load sector ${body.num}`, error);
        return null;
      });
    }
    return pending;
  };

  wrapper.userData = {
    radius: body.radius,
    get stations(): StationRegistry {
      return full?.userData.stations ?? EMPTY_REGISTRY;
    },
    get isLoaded() {
      return full !== null;
    },
    ensureLoaded,
    update: (dt: number, elapsed: number, camera: THREE.Camera) => {
      if (full) full.userData.update(dt, elapsed, camera);
      else proxy.rotation.y += 0.03 * dt;
    },
    setDetail: (on: boolean) => {
      detail = on;
      full?.userData.setDetail(on);
    },
    setFocus: (id: string | null) => full?.userData.setFocus(id),
  };

  return wrapper;
}
