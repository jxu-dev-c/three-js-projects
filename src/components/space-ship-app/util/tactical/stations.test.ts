import * as THREE from 'three';
import { JupiterPlanet } from '../model/Jupiter';
import { Moon } from '../model/Moon';
import { buildStations, pickStation, pickStationInstance, StationData } from './stations';

import { detailFor } from './stationModel';

jest.mock('../texture/loadTexture', () => ({
  loadTexture: async () => new (require('three').Texture)(),
}));
jest.mock('./fleet', () => ({
  loadAssembly: async () => {
    const THREE = require('three');
    const hull = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 2),
      new THREE.MeshStandardMaterial({ map: new THREE.Texture() }));
    hull.position.y = 1.5; // Feet at y=0 in the assembly's coordinates.
    return new THREE.Group().add(hull);
  },
}));
jest.mock('three/examples/jsm/renderers/CSS2DRenderer.js', () => {
  const THREE = require('three');
  return { CSS2DObject: class extends THREE.Object3D {
    center = new THREE.Vector2();
    element: HTMLElement;
    constructor(element: HTMLElement) { super(); this.element = element; }
  } };
});

const data = ['a', 'b'].map(id => ({
  id, name: id, type: 'relaySat', kind: 'orbit', readout: { alt: 'orbit', status: 'online' },
})) as StationData[];

test.each([
  { build: Moon, radius: 15, id: 'LNA-03', on: 'planet', scale: 1.12 },
  { build: JupiterPlanet, radius: 3, id: 'JOV-01', on: 'europa', scale: 0.42 },
])('$id fits both model levels to an unchanged sphere', async ({ build, radius, id, on, scale }) => {
  const site = { ...data[0], id, on, scale, kind: 'surface', lat: 20, lon: 31 };
  const planet = await build({}, [site]);
  const target: THREE.Object3D = planet.userData.stations.get(id).target;
  const surface = target.parent as THREE.Mesh;
  expect(surface.receiveShadow).toBe(true);
  const position = surface.geometry.getAttribute('position');
  const p = new THREE.Vector3();
  let error = 0;
  for (let i = 0; i < position.count; i++) {
    error = Math.max(error, Math.abs(p.fromBufferAttribute(position, i).length() - radius));
  }
  expect(error).toBeLessThan(1e-5);

  const center = surface.getWorldPosition(new THREE.Vector3());
  for (const level of ['near', 'far']) {
    const hull = target.getObjectByName(level)!.children[0] as THREE.Mesh;
    const bounds = hull.geometry.boundingBox!;
    expect(bounds.max.y).toBeCloseTo(1.5);
    const feet = hull.localToWorld(bounds.min.clone());
    expect(feet.distanceTo(center)).toBeCloseTo(radius, 5);
  }
});

test('hover transfers between sites without clearing the selected highlight or a newer hover', async () => {
  const planet = new THREE.Group();
  const { registry, setFocus } = await buildStations(planet, { planet: { mesh: planet, radius: 25 } }, data);
  const a = registry.get('a')!;
  const b = registry.get('b')!;
  setFocus('a');
  b.hover(true);
  a.hover(false);
  expect(a.pin.element.classList.contains('is-active')).toBe(true);
  expect(b.pin.element.classList.contains('is-active')).toBe(true);
  b.hover(false);
  expect(a.pin.element.classList.contains('is-active')).toBe(true);
  expect(b.pin.element.classList.contains('is-active')).toBe(false);
  setFocus(null);
  a.pin.element.dispatchEvent(new Event('mouseenter'));
  expect(a.pin.element.classList.contains('is-active')).toBe(true);
  b.hover(true);
  a.pin.element.dispatchEvent(new Event('mouseleave'));
  expect(b.pin.element.classList.contains('is-active')).toBe(true);
  expect(a.pin.element.classList.contains('is-active')).toBe(false);
});

test('picking ignores hidden sites and sites behind the camera', async () => {
  const planet = new THREE.Group();
  const { registry } = await buildStations(planet, { planet: { mesh: planet, radius: 25 } }, data.slice(0, 1));
  const entry = registry.get('a')!;
  const object = entry.objects[0];
  object.removeFromParent();
  object.position.set(0, 0, -10);
  object.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.5, 100);
  expect(pickStation(registry, camera, innerWidth / 2, innerHeight / 2)).toBe('a');
  entry.pin.label.visible = false;
  expect(pickStation(registry, camera, innerWidth / 2, innerHeight / 2)).toBeNull();
  entry.pin.label.visible = true;
  object.position.z = 10;
  object.updateMatrixWorld(true);
  expect(pickStation(registry, camera, innerWidth / 2, innerHeight / 2)).toBeNull();
});

test('LOD thresholds are ordered and stable on both sides of each switch', () => {
  expect(detailFor(160, 'far')).toBe('near');
  expect(detailFor(140, 'near')).toBe('near');
  expect(detailFor(140, 'far')).toBe('far');
  expect(detailFor(127, 'near')).toBe('far');
  expect(detailFor(19, 'far')).toBe('point');
  expect(detailFor(23, 'point')).toBe('point');
  expect(detailFor(23, 'far')).toBe('far');
  expect(detailFor(26, 'point')).toBe('far');
});

test('a fleet shares geometry, resolves each LOD independently and isolates the selected model', async () => {
  const planet = new THREE.Group();
  const site = { ...data[0], id: 'LNA-01', count: 3, orbit: { radius: 0, speed: 0 } };
  const rig = await buildStations(planet, { planet: { mesh: planet, radius: 15 } }, [site]);
  const objects = rig.registry.get(site.id)!.objects;
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 20000);
  objects.forEach((o, i) => {
    o.parent!.rotation.y = 0;
    o.position.z = -[10, 65, 400][i];
  });
  const geometry = (o: THREE.Object3D) => (o.children[0].children[0] as THREE.Mesh).geometry;
  expect(geometry(objects[0])).toBe(geometry(objects[1]));
  const jets = objects.map(o => o.getObjectByName('rcs-jets') as THREE.InstancedMesh);
  expect(new Set(jets.map(jet => jet.material)).size).toBe(objects.length);
  for (const object of objects) {
    expect(object.getObjectsByProperty('name', 'satellite-drives')).toHaveLength(1);
    expect(object.getObjectByName('far')!.getObjectByName('satellite-drives')).toBeUndefined();
  }
  rig.update(0, camera);
  const visible = () => objects.map(o => o.children.filter(c => c.visible).map(c => c.name));
  expect(visible()).toEqual([['near'], ['far'], ['point']]);
  objects[1].position.x = 16;
  const point = objects[1].getWorldPosition(new THREE.Vector3()).project(camera);
  const hit = pickStationInstance(rig.registry, camera, innerWidth * (point.x + 1) / 2, innerHeight / 2)!;
  expect(hit.object).toBe(objects[1]);
  hit.entry.target = hit.object;
  rig.setFocus(site.id);
  rig.update(0, camera);
  expect(objects.map(o => o.visible)).toEqual([false, true, false]);
  rig.setFocus(null);
  rig.update(0, camera);
  expect(objects.every(o => o.visible)).toBe(true);
});

test("physical details stay on the near model and inactive sectors hide even point sprites", async () => {
  const planet = new THREE.Group();
  const site = { ...data[0], id: 'PRX-01', orbit: { radius: 0, speed: 0 } };
  const rig = await buildStations(planet, { planet: { mesh: planet, radius: 25 } }, [site]);
  const object = rig.registry.get(site.id)!.target;
  expect(object.getObjectByName('near')!.getObjectByName('flight-hardware')).toBeDefined();
  expect(object.getObjectByName('near')!.getObjectByName('navigation-lights')).toBeDefined();
  expect(object.getObjectByName('far')!.getObjectByName('flight-hardware')).toBeUndefined();
  expect(object.getObjectByName('near')!.getObjectByName('rcs-jets')).toBeDefined();
  expect(object.getObjectByName('far')!.getObjectByName('rcs-jets')).toBeUndefined();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
  object.position.z = -1000;
  rig.setDetail(false);
  rig.update(0, camera);
  expect(object.visible).toBe(false);
  rig.setDetail(true);
  rig.update(0, camera);
  expect(object.visible).toBe(true);
  expect(object.getObjectByName('point')!.visible).toBe(true);
  const drive = object.getObjectByName('main-drive')!;
  expect(drive.visible).toBe(false);
  for (const z of [-160, -10]) {
    object.position.z = z;
    rig.update(0.1, camera);
    expect(drive.visible).toBe(true);
    const model = object.getObjectByName(z === -160 ? 'far' : 'near')!;
    expect(model.visible).toBe(true);
    const lip = new THREE.Vector3(-500, 0, 0);
    expect(drive.getWorldPosition(new THREE.Vector3()).distanceTo(model.localToWorld(lip))).toBeLessThan(1e-5);
  }
});

test('the map reveals only the hovered orbit and clears it during inspection or travel', async () => {
  const planet = new THREE.Group();
  const rig = await buildStations(planet, { planet: { mesh: planet, radius: 25 } }, data);
  const paths = planet.getObjectsByProperty('name', 'orbit-path');
  const visiblePaths = () => paths.filter(path => path.visible);
  expect(paths).toHaveLength(2);
  expect(visiblePaths()).toHaveLength(0);
  rig.registry.get('a')!.hover(true);
  expect(visiblePaths()).toEqual([paths[0]]);
  rig.registry.get('b')!.hover(true);
  expect(visiblePaths()).toEqual([paths[1]]);
  rig.setFocus('a');
  expect(visiblePaths()).toHaveLength(0);
  rig.setFocus(null);
  rig.registry.get('a')!.hover(true);
  rig.setDetail(false);
  rig.setDetail(true);
  expect(visiblePaths()).toHaveLength(0);
});
