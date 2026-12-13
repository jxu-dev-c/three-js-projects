import * as THREE from "three";
import type { CameraRig } from "../camera/cameraRig";

export function updateSunlight(light: THREE.DirectionalLight, star: THREE.Vector3, rig: CameraRig) {
  // Keep the direction stable across parallax, zoom and site selection.
  const origin = rig.progress < 1 ? rig.lookTarget : rig.baseTarget;
  const center = rig.focusPosition ?? origin;
  // The overview includes orbits out to two planet radii. During inspection
  // only the selected assembly casts, so give it the full map resolution.
  const r = (rig.inspecting ? rig.focusRadius : 2 * rig.planetRadius) * 1.15;
  const distance = 3 * r;
  light.target.position.copy(center);
  light.position.subVectors(star, origin).setLength(distance).add(center);

  // A narrow orthographic map still needs to reach the surface below orbit.
  const reach = rig.inspecting ? center.distanceTo(rig.baseTarget) + rig.planetRadius : 0;
  const far = distance + Math.max(distance, reach);
  const camera = light.shadow.camera;
  if (camera.right === r && camera.far === far) return;
  camera.left = camera.bottom = -r;
  camera.right = camera.top = r;
  camera.far = far;
  // Bias is normalized depth. Keep its world-space offset tied to texel size.
  light.shadow.normalBias = 0.0015 * r;
  light.shadow.bias = -light.shadow.normalBias / (far - camera.near);
  camera.updateProjectionMatrix();
}

// Three calls scene.onBeforeRender after updating world matrices and before
// drawing the shadow map. Orbiting the camera does not move the sun or the
// inspected structure. Cache only rigid casters (the debris instances are
// placed once), invalidating on a moving part, a hidden part or an LOD swap.
export function inspectionShadows(scene: THREE.Scene, light: THREE.DirectionalLight, rig: Pick<CameraRig, "inspecting">) {
  const casters: { object: THREE.Object3D; transform: THREE.Matrix4 }[] = [];
  const source = new THREE.Matrix4();
  const target = new THREE.Matrix4();
  const projection = new THREE.Matrix4();
  let previousCount = -1;
  let count = 0;
  let changed = false;

  const check = (object: THREE.Object3D) => {
    if (!object.castShadow) return;
    const last = casters[count++];
    if (!last) {
      casters.push({ object, transform: object.matrixWorld.clone() });
    } else if (last.object !== object || !last.transform.equals(object.matrixWorld)) {
      last.object = object;
      last.transform.copy(object.matrixWorld);
      changed = true;
    }
  };

  return () => {
    const shadow = light.shadow;
    if (!rig.inspecting) {
      previousCount = -1;
      shadow.autoUpdate = true;
      return;
    }
    count = 0;
    changed = false;
    scene.traverseVisible(check);
    shadow.autoUpdate = changed || previousCount !== count || !shadow.map ||
      !source.equals(light.matrixWorld) || !target.equals(light.target.matrixWorld) ||
      !projection.equals(shadow.camera.projectionMatrix);
    if (shadow.autoUpdate) {
      source.copy(light.matrixWorld);
      target.copy(light.target.matrixWorld);
      projection.copy(shadow.camera.projectionMatrix);
      previousCount = count;
    }
  };
}
