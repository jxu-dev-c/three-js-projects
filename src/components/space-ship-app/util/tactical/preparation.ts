import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export function fleetLighting(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment(renderer);
  const reflections = pmrem.fromScene(room, 0.036).texture;
  room.dispose();
  pmrem.dispose();
  return (group: THREE.Object3D) => {
    group.traverse(object => {
      if (object instanceof THREE.Mesh && object.material.name === "Cosmodyn") {
        object.castShadow = object.receiveShadow = true;
        object.material.envMap = reflections;
        object.material.envMapIntensity = 0.64;
      }
    });
  };
}

// Resume after a paint, rather than running every queued job before that paint.
export const yieldToFrame = () => new Promise<void>((resolve) => {
  requestAnimationFrame(() => window.setTimeout(resolve, 0));
});

export async function preparePlanet(
  group: THREE.Group,
  renderer: THREE.WebGLRenderer,
  camera: THREE.Camera,
  scene: THREE.Scene
) {
  const textures = new Set<THREE.Texture>();
  group.traverse((object) => {
    const material = (object as THREE.Mesh).material;
    if (!material) return;
    (Array.isArray(material) ? material : [material]).forEach((entry) => {
      Object.values(entry).forEach((value) => {
        if (value instanceof THREE.Texture && !value.isRenderTargetTexture) textures.add(value);
      });
    });
  });
  for (const texture of Array.from(textures)) {
    await yieldToFrame();
    renderer.initTexture(texture);
  }
  await yieldToFrame();
  // Compile with the actual scene lights while the destination is still detached.
  await renderer.compileAsync(group, camera, scene);
}

// Exercise hidden LODs and off-screen planets before the first flight. A shader
// compile alone doesn't upload geometry or initialise the driver's draw state.
export async function warmScene(scene: THREE.Scene, camera: THREE.Camera, renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const hidden: THREE.Object3D[] = [];
  const culled: THREE.Object3D[] = [];
  scene.traverse(object => {
    if (!object.visible) hidden.push(object);
    if (object.frustumCulled) culled.push(object);
    object.visible = true;
    object.frustumCulled = false;
  });
  try {
    renderer.setRenderTarget(target);
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(null);
    target.dispose();
    hidden.forEach(o => (o.visible = false));
    culled.forEach(o => (o.frustumCulled = true));
  }
}
