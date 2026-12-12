import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import Jupiter from "../../../../asset/jupiter/Planeta_baseColor.jpg";
import JupiterNormal from "../../../../asset/jupiter/Planeta_normal.jpg";
import Europa from "../../../../asset/jupiter/europa.jpg";

import { loadTexture } from "../texture/loadTexture";
import { createJovian } from "../shaders/jovian";
import { createCorona } from "../shaders/globe";
import { moonMaterial } from "../shaders/moons";
import { rigPlanet } from "../tactical/planet";
import { StationData } from "../tactical/stations";

const RADIUS = 25;
const EUROPA = { radius: 3, orbit: 42, inclination: -12, roll: 8, speed: 0.035 };
const DEG = Math.PI / 180;

export const JupiterPlanet = async (
  { Px = 0, Py = 0, Pz = 0 },
  stations: StationData[] = []
): Promise<THREE.Group> => {
  const group = new THREE.Group();
  const [planetColor, planetNormal, europaColor] = await Promise.all(
    [Jupiter, JupiterNormal, Europa].map((url) => loadTexture(url))
  );
  const surface = createJovian(RADIUS, planetColor, planetNormal);
  const air = createCorona(RADIUS, new THREE.Color(0.21, 0.31, 0.48), new THREE.Color(0.86, 0.66, 0.38));
  surface.rotation.y = 3.62;
  surface.scale.y = air.scale.y = 0.935;

  // Europa, carrying the Aristotle Expedition Base
  const europaMaterial = moonMaterial(europaColor);
  const europa = new THREE.Mesh(new THREE.SphereGeometry(EUROPA.radius, 128, 96), europaMaterial);
  europa.receiveShadow = true;
  europa.rotation.y = -0.68;
  const europaRoll = new THREE.Group();
  europaRoll.rotation.z = EUROPA.roll * DEG;
  const europaIncl = new THREE.Group();
  europaIncl.rotation.x = EUROPA.inclination * DEG;
  const europaCarrier = new THREE.Group();
  // start in front of the planet, right of centre in the overview
  europaCarrier.rotation.y = 124 * DEG;
  europa.position.x = EUROPA.orbit;
  europaCarrier.add(europa);
  europaIncl.add(europaCarrier);
  europaRoll.add(europaIncl);

  const tagEl = document.createElement("div");
  tagEl.className = "hud-bearing hud-bearing--tag";
  tagEl.textContent = "EUROPA · J-II";
  const tag = new CSS2DObject(tagEl);
  tag.name = "moon-tag";
  tag.center.set(0.5, -0.6);
  tag.position.y = -EUROPA.radius;
  europa.add(tag);

  group.add(surface, europaRoll, air);
  group.position.set(Px, Py, Pz);

  return rigPlanet({
    group,
    surface,
    surfaceSpeed: 0.034,
    time: surface.material.uniforms.uTime,
    stations,
    radius: RADIUS,
    extraSurfaces: { europa: { mesh: europa, radius: EUROPA.radius } },
    extraUpdate: (dt) => {
      europaCarrier.rotation.y += EUROPA.speed * dt;
      europa.rotation.y += 0.042 * dt;
    },
  });
};
