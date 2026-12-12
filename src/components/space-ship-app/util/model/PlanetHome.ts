import * as THREE from "three";
import PlanetBase from "../../../../asset/continental/Planet_continental_baseColor.jpeg";
import PlanetNormal from "../../../../asset/continental/Planet_continental_normal.jpeg";
import Weather from "../../../../asset/earth/Clouds.jpeg";
import { loadTexture } from "../texture/loadTexture";
import { createProximaSurface, createCorona, createRings } from "../shaders/proxima";
import { rigPlanet } from "../tactical/planet";
import { StationData } from "../tactical/stations";

const RADIUS = 25;

export const HomePlanet = async (
  { Px = 0, Py = 0, Pz = 0 },
  stations: StationData[] = []
): Promise<THREE.Group> => {
  const [base, relief, weather] = await Promise.all(
    [PlanetBase, PlanetNormal, Weather].map((url) => loadTexture(url))
  );
  base.colorSpace = THREE.SRGBColorSpace;
  weather.wrapS = THREE.RepeatWrapping;

  const group = new THREE.Group();
  const axis = new THREE.Group();
  // The equatorial rings follow the axial tilt, independently of the ship's orbit.
  axis.rotation.set(-0.31, 0, -0.76, "ZXY");
  const surface = createProximaSurface(RADIUS, base, relief, weather);
  surface.rotation.y = 3.54;
  axis.add(surface, createCorona(RADIUS), createRings(RADIUS));
  group.add(axis);
  group.position.set(Px, Py, Pz);

  return rigPlanet({
    group,
    surface,
    surfaceSpeed: 0.025,
    uniforms: [surface.material.uniforms],
    stations,
    radius: RADIUS,
  });
};
