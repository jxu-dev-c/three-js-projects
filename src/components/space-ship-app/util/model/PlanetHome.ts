import * as THREE from "three";
import PlanetBase from "../../../../asset/continental/Planet_continental_baseColor.jpeg";
import PlanetNormal from "../../../../asset/continental/Planet_continental_normal.jpeg";
import Weather from "../../../../asset/earth/Clouds.jpeg";
import { loadTexture } from "../texture/loadTexture";
import { createTerrestrial } from "../shaders/terrestrial";
import { createCorona } from "../shaders/globe";
import { createRings } from "../shaders/proxima";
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

  const group = new THREE.Group();
  const axis = new THREE.Group();
  // The equatorial rings follow the axial tilt, independently of the ship's orbit.
  axis.rotation.set(-0.31, 0, -0.76, "ZXY");
  const surface = createTerrestrial(RADIUS, { base, relief, weather });
  surface.rotation.y = 3.54;
  const air = createCorona(RADIUS, new THREE.Color(0.07, 0.38, 0.66), new THREE.Color(6.8, 2.6, 0.62));
  axis.add(surface, air, createRings(RADIUS));
  group.add(axis);
  group.position.set(Px, Py, Pz);

  return rigPlanet({
    group,
    surface,
    surfaceSpeed: 0.025,
    time: surface.material.uniforms.uTime,
    stations,
    radius: RADIUS,
  });
};
