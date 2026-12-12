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
