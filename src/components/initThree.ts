import * as THREE from "three";
import { createLens, Focus } from "./lens";
import Stats from "three/examples/jsm/libs/stats.module.js";
import { ArcballControls } from "three/examples/jsm/controls/ArcballControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import TWEEN from "@tweenjs/tween.js";

export const initThree = async ({
  camera,
  scene,
  canvas,
  width,
  height,
  mesh,
  prepare,
  showPerformance = false,
  RotateControls = false,
  animation,
  axisHelper = false,
  bloom = false,
  lens,
  labels = false,
}: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: any;
  width: number;
  height: number;
  mesh: THREE.Object3D[];
  axisHelper?: boolean;
  prepare?: (renderer: THREE.WebGLRenderer) => Promise<void>;
  showPerformance?: boolean;
  RotateControls?: boolean;
  animation?: () => void;
  bloom?: boolean;
  lens?: Focus;
  labels?: boolean;
}) => {
  const renderer = new THREE.WebGLRenderer({ antialias: !bloom, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  mesh.forEach((mesh) => scene.add(mesh));
  if (axisHelper) {
    scene.add(new THREE.AxesHelper(15));
  }
  const stats = new Stats();
  stats.showPanel(0); // 0: fps, 1: ms, 2: mb, 3+: custom
  await prepare?.(renderer);
  canvas.appendChild(renderer.domElement);

  let composer: EffectComposer | null = null;
  let glow: UnrealBloomPass | undefined;
  let prefilter: ShaderPass | undefined;
  let optics: ReturnType<typeof createLens> | undefined;
  if (bloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    glow = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.36, 1.25);
    composer.addPass(glow);
    // Keep the sharp image at native resolution. Bloom only needs CSS resolution.
    glow.setSize(width, height);
    // Neither RenderPass nor UnrealBloomPass swaps buffers. Keep the
    // native depth attachment on this one target when presenting as well.
    const buffer = composer.readBuffer;
    buffer.depthTexture = new THREE.DepthTexture(buffer.width, buffer.height);
    optics = createLens(buffer.depthTexture, glow.renderTargetsVertical[2].texture,
      glow.renderTargetsVertical[3].texture, camera);
    const output = new ShaderPass(optics.material);
    output.needsSwap = false;

    // The scene and bloom never swap buffers. Reuse the spare HDR target
    // for defocus without replacing the original scene or its depth.
    const blur = composer.writeBuffer;
    blur.depthBuffer = false;
    blur.texture.generateMipmaps = true;
    blur.texture.minFilter = THREE.LinearMipmapLinearFilter;
    output.uniforms.tBlur.value = blur.texture;
    output.uniforms.tGlints.value = glow.renderTargetsVertical[1].texture;
    prefilter = new ShaderPass(optics.prefilter);
    prefilter.needsSwap = false;
    composer.addPass(prefilter);
    composer.addPass(output);
  }

  let labelRenderer: CSS2DRenderer | null = null;
  if (labels) {
    labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(width, height);
    labelRenderer.domElement.className = "label-layer";
    canvas.appendChild(labelRenderer.domElement);
  }

  let controls: ArcballControls | null = null;
  if (RotateControls) {
    controls = new ArcballControls(camera, renderer.domElement, scene);
  }

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.elapsedTime;
    TWEEN.update();
    animation?.();
    camera.updateMatrixWorld();
    // per-object hooks (planet spin, station orbits, shader clocks)
    mesh.forEach((object) => {
      if (object.visible) object.userData.update?.(dt, elapsed, camera);
    });
    if (showPerformance) stats.update();
    if (RotateControls && controls) {
      controls.update();
    }
    if (composer) {
      optics?.update(dt, lens);
      // Compile and allocate once on the first frame, before a user clicks.
      if (prefilter && optics) prefilter.enabled = elapsed === 0 || optics.active;
      composer.render(dt);
    } else {
      renderer.render(scene, camera);
    }
    labelRenderer?.render(scene, camera);
  }
  if (showPerformance) {
    canvas.appendChild(stats.dom);
  }

  let resizeTimer: number;
  const resize = (w: number, h: number) => {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    labelRenderer?.setSize(w, h);
    // Follow the window immediately, but reallocate the HDR buffers only
    // once at the end of a continuous resize.
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      glow?.setSize(w, h);
    }, 120);
  };

  animate();
  return { renderer, scene, camera, controls, stats, mesh, resize };
};
