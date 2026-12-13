import * as THREE from "three";
import { lightHull } from "../shaders/fleetLight";
import { navigationLights } from "./navigationLights";
import { yardArc } from "./yardArc";

test("the arc and reflected light use the same tip and respect pauses", () => {
  const { source, sparks, update } = yardArc();
  const material = new THREE.MeshStandardMaterial();
  const frame = new THREE.Matrix4();
  lightHull(material, { mesh: new THREE.Group(), radius: 25 }, "STN-03", undefined, { frame, source });
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<THREE.Material["onBeforeCompile"]>[0];
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms.uYard.value).toBe(frame);
  expect(shader.uniforms.uArc.value).toBe(sparks.material.uniforms.source.value);
  update(0.51, true);
  expect(sparks.visible).toBe(true);
  const tip = source.x;
  expect(source.w).toBeGreaterThan(0);
  update(1, true);
  expect(sparks.visible).toBe(false);
  update(2.25, true);
  expect(source.x).not.toBe(tip);
  expect(sparks.visible).toBe(true);
  update(0, false);
  expect(sparks.visible).toBe(false);
  expect(source.w).toBe(0);
});

test("the hub batches the four lamps per available docking collar", () => {
  const berths = [[-31.8, 5.02, -18.015], [31.8, 5.02, -18.015], [31.8, 5.02, 18.015]];
  const lights = navigationLights("LNA-02", berths)!;
  const { position, lamp } = lights.geometry.attributes;
  expect(position.count).toBe(2 + 4 * berths.length);
  for (let i = 2; i < position.count; i++) {
    const [x, y, z] = berths[Math.floor((i - 2) / 4)];
    expect(lamp.getW(i)).toBe(2);
    expect(Math.hypot(x - position.getX(i), z - position.getZ(i))).toBeCloseTo(4.185);
    expect(position.getY(i)).toBeCloseTo(y + 0.015);
  }
  expect(navigationLights("LNA-02")!.geometry.attributes.position.count).toBe(2);
});

test("only the inspection atlas enables the parent sphere reflection and baked channels", () => {
  const map = new THREE.Texture();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(15), new THREE.MeshStandardMaterial({ map }));
  for (const channel of [0, 1]) {
    const aoMap = new THREE.Texture();
    aoMap.channel = channel;
    const mat = new THREE.MeshStandardMaterial({ aoMap, map: new THREE.Texture() });
    lightHull(mat, { mesh: planet, radius: 15 }, "LNA-01");
    const shader = { ...THREE.ShaderLib.standard, uniforms: {} } as Parameters<THREE.Material["onBeforeCompile"]>[0];
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(mat.defines?.INSPECTION).toBe(channel ? 1 : undefined);
    expect(mat.defines?.REFLECT_BODY).toBe(channel ? 1 : undefined);
    expect(shader.uniforms.uAlbedo?.value).toBe(channel ? map : undefined);
    expect(shader.uniforms.uBody.value).toBe(planet.matrixWorld);
  }
});
