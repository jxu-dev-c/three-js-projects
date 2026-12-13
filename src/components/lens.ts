import * as THREE from "three";

export interface Focus {
  readonly focusPosition: THREE.Vector3 | null;
  readonly focusRadius: number;
}

// Reuse the opaque scene depth and the existing, occlusion-tested bloom
// pyramid. This is the final output pass, so labels stay at full sharpness.
export function createLens(
  depth: THREE.DepthTexture, bloom: THREE.Texture,
  highlights: THREE.Texture, haze: THREE.Texture, camera: THREE.PerspectiveCamera
) {
  const focus = new THREE.Vector3();
  const axis = new THREE.Vector2();
  const point = new THREE.Vector3();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: depth },
      tBloom: { value: bloom }, tHighlights: { value: highlights }, tHaze: { value: haze },
      focus: { value: focus }, axis: { value: axis },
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
      uniform sampler2D tDiffuse, tDepth, tBloom, tHighlights, tHaze;
      uniform vec3 focus;
      uniform vec2 axis, invClip;
      varying vec2 vUv;

      float inverseDepth(vec2 uv) {
        return mix(invClip.x, invClip.y, texture2D(tDepth, uv).r);
      }

      vec3 defocus(vec3 sharp, vec2 pixel) {
        if (focus.z < 0.01) return sharp;
        // The circle of confusion grows with the difference in reciprocal
        // distance. Keep a sharp interval around the whole inspected hull.
        float z = inverseDepth(vUv);
        float error = focus.x * z - 1.0;
        float radius = min(5.0, max(0.0, abs(error) - focus.y * z) * focus.z);
        if (radius < 0.34) return sharp;
        vec3 sum = sharp;
        float weight = 1.0;
        vec2 tap = vec2(1.0, 0.0);
        for (int i = 0; i < 7; i++) {
          vec2 uv = vUv + tap * pixel * radius * sqrt((float(i) + 1.0) / 7.0);
          // Avoid pulling a sharp foreground silhouette into a distant planet.
          float gap = (inverseDepth(uv) - z) * focus.x;
          float w = 1.0 - smoothstep(0.14, 0.46, gap);
          sum += texture2D(tDiffuse, uv).rgb * w;
          weight += w;
          tap = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * tap;
        }
        return mix(sharp, sum / weight, smoothstep(0.34, 1.2, radius));
      }

      vec3 flare() {
        // Faint internal reflections on the line through the optical axis.
        // Sampling only visible highlights makes these disappear in eclipse.
        vec2 offset = axis - vUv;
        vec2 ghost = axis + 1.58 * offset;
        vec2 bounds = min(ghost, 1.0 - ghost);
        float fade = smoothstep(0.0, 0.09, min(bounds.x, bounds.y))
                   * smoothstep(0.025, 0.15, length(offset));
        vec3 peak = texture2D(tHighlights, ghost).rgb;
        vec3 wide = texture2D(tHaze, ghost).rgb;
        vec3 reflection = max(peak - wide * 0.55, vec3(0.0));
        vec3 veil = texture2D(tHaze, vUv).rgb;
        return min(veil, vec3(1.0)) * vec3(0.016, 0.020, 0.027)
             + min(reflection, vec3(1.0)) * fade * vec3(0.013, 0.026, 0.032);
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
        // Scatter light after focus filtering so small lamps retain bright
        // cores without blurring the lens halo twice.
        hdr = defocus(hdr, pixel) + texture2D(tBloom, vUv).rgb + flare();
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

  const update = (dt: number, subject?: Focus) => {
    const projection = camera.projectionMatrix.elements;
    axis.set(0.5 - projection[8] / 2, 0.5 - projection[9] / 2);
    let aperture = 0;
    if (subject?.focusPosition) {
      const range = -point.copy(subject.focusPosition).applyMatrix4(camera.matrixWorldInverse).z;
      if (range > camera.near) {
        focus.x = range;
        focus.y = subject.focusRadius * 0.9;
        // Scale the blur in sensor pixels and ease into focus on approach.
        aperture = Math.min(2.8, (0.8 + 0.35 * camera.zoom) * Math.min(window.devicePixelRatio, 2));
      }
    }
    focus.z = THREE.MathUtils.damp(focus.z, aperture, 8, dt);
  };
  return { material, update };
}
