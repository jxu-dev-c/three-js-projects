import * as THREE from "three";
import { CameraRig } from "./cameraRig";

test("fits the off-centre view, magnifies without crossing the hull and resets on exit", () => {
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 20000);
  const rig = new CameraRig(camera, new THREE.Vector3(0, 0, -95), new THREE.Vector3());
  const object = new THREE.Group();
  object.name = "PRX-01";
  object.position.z = 38;
  const halfSize = new THREE.Vector3(7, 1.8, 1.8);
  const radius = halfSize.length();
  const insets = { left: 20, right: 420, top: 100, bottom: 80 };
  rig.planetRadius = 25;
  rig.setInsets({ overview: { ...insets, right: 20 }, focus: insets });
  const clock = jest.spyOn(THREE.Clock.prototype, "getDelta").mockReturnValue(1 / 120);
  const settle = () => {
    for (let i = 0; i < 300; i++) {
      rig.update();
      expect(camera.position.length()).toBeGreaterThan(25);
    }
    camera.updateMatrixWorld();
  };
  try {
    rig.setFocus({ object, halfSize, radius, surface: false });
    settle();
    expect(rig.orbitalTarget).toBe(object);
    const center = object.position.clone().project(camera);
    expect(center.x).toBeCloseTo((insets.left - insets.right) / innerWidth, 3);
    expect(center.y).toBeCloseTo((insets.bottom - insets.top) / innerHeight, 3);
    const initial = camera.zoom;
    const original = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(-0.38, 0.54, 0, "YXZ"));
    const direction = () => camera.position.clone().sub(object.position).normalize();
    expect(direction().distanceTo(original)).toBeLessThan(0.001);
    rig.overviewZoom = 1.25;
    rig.zoomBy(10);
    settle();
    expect(camera.zoom).toBeCloseTo(initial * 5);
    expect(camera.position.distanceTo(object.position)).toBeGreaterThan(radius);
    rig.orbit(350, 40);
    rig.panBy(80, 32);
    settle();
    rig.resetView();
    settle();
    expect(camera.zoom).toBeCloseTo(initial);
    expect(direction().distanceTo(original)).toBeLessThan(0.001);
    rig.setFocus({ object, halfSize, radius, surface: true });
    expect(rig.orbitalTarget).toBeNull();
    rig.setFocus(null);
    expect(rig.orbitalTarget).toBeNull();
    settle();
    expect(camera.zoom).toBeCloseTo(1.25);
    rig.overviewZoom = 1;
    settle();
    expect(camera.zoom).toBeCloseTo(1);
  } finally {
    clock.mockRestore();
  }
});
