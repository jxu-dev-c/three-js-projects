import * as THREE from "three";
import { CameraRig } from "../camera/cameraRig";
import { updateSunlight } from "./sunlight";

test("both solar panels and their shadows near the lunar limb stay in the map during focus", () => {
  const center = new THREE.Vector3(620, 25, 180);
  const star = center.clone().add(new THREE.Vector3(0, 0, 700));
  const rig = new CameraRig(new THREE.PerspectiveCamera(), new THREE.Vector3(620, 25, 85), center);
  rig.planetRadius = 15;
  const light = new THREE.DirectionalLight();
  const object = new THREE.Group();
  const halfSize = new THREE.Vector3(1.89, 0.56, 0.64);
  const x = 13;
  const z = Math.sqrt(22 ** 2 - x ** 2);
  object.position.copy(center).add(new THREE.Vector3(x, 0, z));

  function checkCoverage() {
    rig.update();
    updateSunlight(light, star, rig);
    light.updateMatrixWorld();
    light.target.updateMatrixWorld();
    light.shadow.updateMatrices(light);
    const frustum = light.shadow.getFrustum();
    for (const px of [x - halfSize.x, x + halfSize.x]) {
      const ground = Math.sqrt(rig.planetRadius ** 2 - px ** 2);
      const panel = center.clone().add(new THREE.Vector3(px, 0, z));
      const shadow = center.clone().add(new THREE.Vector3(px, 0, ground));
      expect(frustum.containsPoint(panel)).toBe(true);
      expect(frustum.containsPoint(shadow)).toBe(true);
      expect(panel.project(light.shadow.camera).x).toBeCloseTo(shadow.project(light.shadow.camera).x);
    }
  }

  checkCoverage();
  const overviewWidth = light.shadow.camera.right;
  rig.setFocus({ object, radius: halfSize.length(), halfSize, surface: false });
  checkCoverage();
  expect(light.shadow.camera.right).toBeLessThan(overviewWidth);
  rig.setFocus(null);
  checkCoverage();
});
