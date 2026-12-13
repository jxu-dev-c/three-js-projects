import * as THREE from "three";
import { lensGlass } from "./lensGlass";

export interface Focus {
  readonly focusPosition: THREE.Vector3 | null;
  readonly focusRadius: number;
}

// Circle of confusion in CSS pixels, with a sharp band through the hull.
const circleOfConfusion = /* glsl */ `
  float blurRadius() {
    float z = mix(invClip.x, invClip.y, texture2D(tDepth, vUv).r);
    float error = abs(focus.x * z - 1.0) - focus.y * z;
    return clamp(error * focus.z, 0.0, 10.0);
  }
`;

// Reuse the opaque scene depth and the existing, occlusion-tested bloom
// pyramid. This is the final output pass, so labels stay at full sharpness.
export function createLens(
  depth: THREE.DepthTexture, highlights: THREE.Texture, haze: THREE.Texture, camera: THREE.PerspectiveCamera
) {
  const focus = new THREE.Vector3();
  const axis = new THREE.Vector2();
  const point = new THREE.Vector3();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: depth },
      tHighlights: { value: highlights }, tHaze: { value: haze },
      focus: { value: focus }, axis: { value: axis },
      sensor: { value: new THREE.Vector2() },
      tBlur: { value: null }, tGlints: { value: null }, tGlass: { value: lensGlass },
      invClip: { value: new THREE.Vector2(1 / camera.near, 1 / camera.far) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse, tDepth, tHighlights, tHaze;
      uniform vec3 focus;
      uniform vec2 axis, invClip;
      varying vec2 vUv;

      uniform sampler2D tBlur, tGlints, tGlass;
      uniform vec2 sensor;
      ${circleOfConfusion}

      vec3 defocus(vec3 sharp, vec2 pixel) {
        if (focus.z < 0.01) return sharp;
        float radius = blurRadius();
        if (radius < 0.34) return sharp;
        // Each tap covers a patch of the aperture, so tiny stars resolve
        // into soft discs instead of noisy clusters of individual samples.
        vec2 footprint = max(pixel * 0.5, radius / sensor);
        float level = max(0.0, log2(0.65 * footprint.x * float(textureSize(tBlur, 0).x)));
        vec4 sum = textureLod(tBlur, vUv, level);
        vec2 tap = vec2(1.0, 0.0);
        for (int i = 0; i < 8; i++) {
          vec2 uv = vUv + tap * footprint * sqrt((float(i) + 1.0) / 8.0);
          sum += textureLod(tBlur, uv, level);
          tap = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * tap;
        }
        return mix(sharp, sum.rgb / max(sum.a, 0.001), smoothstep(0.34, 1.2, radius));
      }

      vec3 ghost(vec2 uv) {
        vec2 bounds = min(uv, 1.0 - uv);
        float fade = smoothstep(0.0, 0.09, min(bounds.x, bounds.y));
        vec3 peak = texture2D(tHighlights, uv).rgb;
        vec3 wide = texture2D(tHaze, uv).rgb;
        return clamp(peak - wide * 0.55, 0.0, 1.0) * fade;
      }

      vec3 flare() {
        // Reflections follow the shifted optical axis. All light sources
        // come from visible HDR highlights, including the short streaks.
        vec2 offset = axis - vUv;
        float fade = smoothstep(0.025, 0.15, length(offset));
        vec3 reflection = ghost(axis + 1.58 * offset) * fade;
        vec3 veil = min(texture2D(tHaze, vUv).rgb, vec3(1.0));
        vec3 base = veil * vec3(0.016, 0.020, 0.027) + reflection * vec3(0.013, 0.026, 0.032);
        if (focus.z < 0.01) return base;
        vec3 ghosts = reflection * vec3(0.065, 0.18, 0.23)
                    + ghost(axis + 0.74 * offset) * fade * vec3(0.11, 0.055, 0.028);
        vec2 stepUV = vec2(10.0 / sensor.x, 0.0);
        vec3 streak = texture2D(tGlints, vUv).rgb;
        for (int i = 1; i <= 3; i++) {
          vec2 d = stepUV * float(i);
          streak += (texture2D(tGlints, vUv - d).rgb + texture2D(tGlints, vUv + d).rgb)
                  * (1.0 - float(i) * 0.24);
        }
        streak *= vec3(0.048, 0.068, 0.092);

        // Crop a square of glass to the sensor. Marks stay put while the
        // light illuminating them moves with the scene.
        vec2 lensUV = 0.5 + (vUv - 0.5) * sensor / max(sensor.x, sensor.y);
        vec3 marks = texture2D(tGlass, lensUV).rgb;
        vec3 light = sqrt(veil + ghosts + streak);
        vec3 scatter = (vec3(0.014, 0.016, 0.020) + 0.62 * light)
                     * (marks.r + 0.58 * marks.g + marks.b * vec3(0.95, 0.83, 0.68));
        return base + smoothstep(0.0, 3.0, focus.z) * (ghosts + streak + scatter + 0.07 * veil);
      }

      void main() {
        // Filter along the edge, keeping flat areas and thin details sharp.
        vec3 hdr = texture2D(tDiffuse, vUv).rgb;
        float luma = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
        vec2 slope = vec2(dFdx(luma), dFdy(luma));
        vec2 tangent = vec2(-slope.y, slope.x) / (length(slope) + 0.001);
        vec2 pixel = fwidth(vUv);
        vec2 delta = tangent * pixel * 0.65;
        vec3 edges = texture2D(tDiffuse, vUv - delta).rgb + texture2D(tDiffuse, vUv + delta).rgb;
        hdr = mix(hdr, 0.5 * edges, 0.37 * smoothstep(0.05, 0.43, length(slope)));
        hdr = defocus(hdr, pixel) + flare();
        luma = dot(hdr, vec3(0.2126, 0.7152, 0.0722));
        vec3 balance = mix(vec3(0.96, 1.0, 1.06), vec3(1.02, 1.0, 0.99), smoothstep(0.0, 0.62, luma));
        gl_FragColor = vec4(mix(hdr, vec3(luma), 0.045) * balance, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  // Exclude sharp pixels before filtering. Premultiplying coverage keeps
  // bright rails and antennas out of the sky even at coarse mip levels.
  const { tDepth, invClip } = material.uniforms;
  const prefilter = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tDepth, invClip, focus: { value: focus } },
    vertexShader: material.vertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse, tDepth;
      uniform vec3 focus;
      uniform vec2 invClip;
      varying vec2 vUv;
      ${circleOfConfusion}
      void main() {
        float coverage = smoothstep(0.2, 1.8, blurRadius());
        gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb, 1.0) * coverage;
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const update = (dt: number, subject?: Focus) => {
    material.uniforms.sensor.value.set(window.innerWidth, window.innerHeight);
    const projection = camera.projectionMatrix.elements;
    axis.set(0.5 - projection[8] / 2, 0.5 - projection[9] / 2);
    let aperture = 0;
    if (subject?.focusPosition) {
      const range = -point.copy(subject.focusPosition).applyMatrix4(camera.matrixWorldInverse).z;
      if (range > camera.near) {
        // Pull focus in reciprocal distance as the camera closes in. Never
        // refocus on a piece of debris crossing the centre of the frame.
        focus.x = focus.z < 0.01 ? range : 1 / THREE.MathUtils.damp(1 / focus.x, 1 / range, 7, dt);
        focus.y = subject.focusRadius * 0.25;
        aperture = Math.min(7, 3.4 + 1.25 * camera.zoom);
      }
    }
    focus.z = THREE.MathUtils.damp(focus.z, aperture, 8, dt);
  };
  return { prefilter, material, update, get active() { return focus.z >= 0.01; } };
}
