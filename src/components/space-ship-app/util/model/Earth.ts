import * as THREE from "three";
import PlanetBase from "../../../../asset/earth/Earth_baseColor.jpeg";
import PlanetMetalic from "../../../../asset/earth/Earth_metallicRoughness.jpeg";
import Normal from "../../../../asset/earth/Earth_normal.jpeg";
import Emissive from "../../../../asset/earth/Earth_emissive.jpeg";
import PlanetCloudBase from "../../../../asset/earth/Clouds.jpeg";

import { loadTexture } from "../texture/loadTexture";
import { createTerrestrial } from "../shaders/terrestrial";
import { createCorona } from "../shaders/globe";
import { rigPlanet } from "../tactical/planet";
import { StationData } from "../tactical/stations";

const RADIUS = 25;

export const Earth = async (
  { Px = 0, Py = 0, Pz = 0 },
  stations: StationData[] = []
): Promise<THREE.Group> => {
  const group = new THREE.Group();
  const [base, roughnessMap, normalMap, emissive, clouds] = await Promise.all(
    [PlanetBase, PlanetMetalic, Normal, Emissive, PlanetCloudBase].map((url) =>
      loadTexture(url)
    )
  );
  const surface = createTerrestrial(RADIUS, {
    base, relief: normalMap, weather: clouds, earth: { coast: roughnessMap, cities: emissive },
  });
  surface.rotation.y = 0.82;
  const air = createCorona(RADIUS, new THREE.Color(0.07, 0.42, 1.4), new THREE.Color(2.9, 2.5, 1.9));
  group.add(surface, air);
  group.position.set(Px, Py, Pz);

  return rigPlanet({
    group,
    surface,
    time: surface.material.uniforms.uTime,
    stations,
    radius: RADIUS,
  });
};
