import * as THREE from "three";
import MoonColor from "../../../../asset/moon/moon_baseColor.jpeg";
import MoonNormal from "../../../../asset/moon/moon_normal.jpeg";
import { loadTexture } from "../texture/loadTexture";
import { moonMaterial } from "../shaders/moons";
import { rigPlanet } from "../tactical/planet";
import { StationData } from "../tactical/stations";

const RADIUS = 15;

export const Moon = async (
  { Px = 0, Py = 0, Pz = 0 },
  stations: StationData[] = []
): Promise<THREE.Group> => {
  const group = new THREE.Group();
  const [moonColor, moonNormal] = await Promise.all(
    [MoonColor, MoonNormal].map((url) => loadTexture(url))
  );
  const material = moonMaterial(moonColor, moonNormal);
  const surface = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 192, 128), material);
  surface.receiveShadow = true;
  surface.rotation.y = 1.24;

  group.add(surface);
  group.position.set(Px, Py, Pz);

  return rigPlanet({
    group,
    surface,
    surfaceSpeed: 0.04,
    stations,
    radius: RADIUS,
  });
};
