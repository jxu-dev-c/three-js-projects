import * as THREE from "three";
import { FrameBudget } from "./frameBudget";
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

  let composer: EffectComposer | null = null;
  let glow: UnrealBloomPass | undefined;
  let optics: ReturnType<typeof createLens> | undefined;
  const budget = new FrameBudget();
  const sizeScene = () => {
    if (!composer || !glow) return;
    const ratio = budget.density(width, height, renderer.getPixelRatio());
    composer.setSize(Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio)));
    // Keep the radius of stars, strobes and hot particles constant in CSS pixels.
    scene.traverse(node => {
      if (node instanceof THREE.Points && node.material.uniforms?.pixelRatio) {
        node.material.uniforms.pixelRatio.value = ratio;
      }
    });
    const glowScale = Math.min(1, ratio, Math.sqrt(1440 * 900 / (width * height)));
    glow.setSize(Math.round(width * glowScale), Math.round(height * glowScale));
  };
  if (bloom) {
    composer = new EffectComposer(renderer);
    // Supply exact integer drawing-buffer sizes even at fractional scales.
    composer.setPixelRatio(1);
    composer.addPass(new RenderPass(scene, camera));
    glow = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.36, 1.25);
    composer.addPass(glow);
    // Combine the bloom pyramid in the existing output shader. This avoids
    // reading and writing the entire HDR target a second time for blending.
    glow.blendMaterial.visible = false;
    sizeScene();
    // Neither RenderPass nor UnrealBloomPass swaps buffers. Keep the
    // depth attachment on this one target when presenting as well.
    const buffer = composer.readBuffer;
    buffer.depthTexture = new THREE.DepthTexture(buffer.width, buffer.height);
    optics = createLens(buffer.depthTexture, glow.renderTargetsHorizontal[0].texture,
      glow.renderTargetsVertical[2].texture,
      glow.renderTargetsVertical[3].texture, camera);
    const output = new ShaderPass(optics.material);
    output.needsSwap = false;
    composer.addPass(output);

    // The small LOD warm-up in prepare() doesn't allocate the full-size
    // attachments or compile the bloom and lens passes. Finish those jobs
    // under the loading screen before starting the interactive clock.
    composer.render(0);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const ready = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (ready) {
      gl.flush();
      while (gl.clientWaitSync(ready, 0, 0) === gl.TIMEOUT_EXPIRED) {
        await new Promise(requestAnimationFrame);
      }
      gl.deleteSync(ready);
    }
  }
  canvas.appendChild(renderer.domElement);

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
  function animate(timestamp = 0) {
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
      if (budget.sample(timestamp)) sizeScene();
      optics?.update(dt, lens);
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
      width = w;
      height = h;
      sizeScene();
    }, 120);
  };

  animate();
  return { renderer, scene, camera, controls, stats, mesh, resize };
};
