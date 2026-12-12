import * as THREE from 'three';
import { createStarChart, eclToGal, galacticLatitude, generateStars, GALACTIC_BASIS, STAR_COUNT } from './starChart';
import { buildSystemLayout, ecliptic } from './systemMap';

// systemMap only needs the label class for markers, not for the layout used here
jest.mock('three/examples/jsm/renderers/CSS2DRenderer.js', () => ({ CSS2DObject: class {} }));

const DEG = Math.PI / 180;

test('generates the same unit-length catalog on every load', () => {
  const a = generateStars();
  const b = generateStars();
  expect(a.positions.length).toBe(STAR_COUNT * 3);
  expect(Array.from(a.positions.slice(0, 30))).toEqual(Array.from(b.positions.slice(0, 30)));
  for (let i = 0; i < STAR_COUNT; i += 97) {
    expect(new THREE.Vector3().fromArray(a.positions, i * 3).length()).toBeCloseTo(1, 5);
  }
  const brightStars = Array.from(a.magnitudes).filter((m) => m === 3).length;
  expect(brightStars).toBeGreaterThan(20);
  expect(brightStars).toBeLessThan(70);
});

test('crowds stars toward the galactic plane', () => {
  const { positions } = generateStars();
  let disk = 0;
  for (let i = 0; i < STAR_COUNT; i++) {
    if (Math.abs(galacticLatitude(new THREE.Vector3().fromArray(positions, i * 3))) < 15 * DEG) disk++;
  }
  // a uniform sky would put ~26% of stars within ±15°
  expect(disk / STAR_COUNT).toBeGreaterThan(0.45);
});

test('orients the chart on the real galactic frame', () => {
  const { x, y, z } = GALACTIC_BASIS;
  expect(x.dot(z)).toBeCloseTo(0, 6);
  expect(y.dot(z)).toBeCloseTo(0, 6);
  const centre = ecliptic(1, 266.84, -5.54).normalize().applyMatrix3(eclToGal);
  expect(centre.x).toBeGreaterThan(0.999);
  // Proxima Centauri sits at galactic latitude -1.9°, right on the plotted equator
  const proxima = buildSystemLayout()[0].au;
  expect(Math.abs(galacticLatitude(proxima)) / DEG).toBeLessThan(3);
});

test('star trails use the previous camera projection and never rotate the sky', () => {
  const media = { matches: false };
  const original = window.matchMedia;
  window.matchMedia = () => media as MediaQueryList;
  try {
    const chart = createStarChart();
    const stars = chart.getObjectByName('star-chart-stars') as THREE.Points;
    const trails = chart.getObjectByName('stellar-exposure') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    expect(trails.geometry.attributes.starPosition.array).toBe(stars.geometry.attributes.position.array);
    const { previousClip, shutter } = trails.material.uniforms;
    const camera = new THREE.PerspectiveCamera(50, 1.6, 0.5, 20000);
    const frame = (progress: number, dt = 1 / 60) => {
      camera.updateMatrixWorld();
      chart.userData.setProgress(progress);
      chart.userData.update(dt, 2, camera);
      expect(chart.quaternion.equals(new THREE.Quaternion())).toBe(true);
      expect(chart.position.length()).toBe(0);
      return trails.visible;
    };
    const point = new THREE.Vector3(450, 120, -8800);
    const delta = () => point.clone().applyMatrix4(previousClip.value).sub(point.clone().project(camera));
    expect(frame(0)).toBe(false);
    expect(frame(0.38)).toBe(false); // stationary, even during a transfer
    camera.position.x += 20;
    expect(frame(0.45)).toBe(true);
    expect(delta().x).toBeGreaterThan(0);
    expect(delta().y).toBeCloseTo(0);
    camera.position.x -= 20;
    expect(frame(0.5)).toBe(true);
    expect(delta().x).toBeLessThan(0);
    const prior = point.clone().project(camera);
    camera.rotation.x = 0.15;
    camera.fov = 58;
    camera.updateProjectionMatrix();
    expect(frame(0.52)).toBe(true);
    expect(point.clone().applyMatrix4(previousClip.value).distanceTo(prior)).toBeLessThan(1e-6);
    expect(Math.abs(delta().y)).toBeGreaterThan(0.1);

    camera.position.z += 100;
    expect(frame(0.4)).toBe(false); // interrupted travel
    camera.position.z += 100;
    expect(frame(0.5, 0.1)).toBe(false); // suspended tab
    camera.position.z += 100;
    expect(frame(0.55)).toBe(true);
    expect(delta().x).toBeGreaterThan(0);
    media.matches = true;
    camera.position.z += 100;
    expect(frame(0.56)).toBe(false);
    expect(shutter.value).toBe(0);
    media.matches = false;
    expect(frame(0.57)).toBe(false);
    camera.position.z += 100;
    expect(frame(1)).toBe(false);
  } finally {
    window.matchMedia = original;
  }
});
