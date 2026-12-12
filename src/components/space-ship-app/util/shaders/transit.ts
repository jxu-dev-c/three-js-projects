import * as THREE from "three";

// The derivative of the camera's cubic easing, normalized to one at midflight.
export function transitSpeed(progress: number) {
  return Math.max(0, 1 - Math.abs(2 * progress - 1)) ** 2;
}

export const starSpectrum = /* glsl */ `
  vec3 spectrum(float seed) {
    return mix(vec3(1.0, 0.68, 0.42), vec3(0.52, 0.74, 1.0), seed);
  }
`;

// Screen-space displacement from the current star back toward its previous
// projection. The same shutter controls the point and its fading trail.
export const starMotion = /* glsl */ `
  uniform mat4 previousClip;
  uniform vec2 viewport;
  uniform float shutter;
  uniform float exposure;

  vec2 trailPixels(vec3 at, vec4 head) {
    if (exposure <= 0.0 || head.w <= 0.0) return vec2(0.0);
    vec4 previous = previousClip * vec4(at, 1.0);
    if (previous.w <= 0.0) return vec2(0.0);
    vec2 motion = (previous.xy / previous.w - head.xy / head.w) * viewport * 0.5;
    // Limit long streaks on sharp turns without changing their direction.
    float limit = min(viewport.x, viewport.y) * 0.11;
    return motion * min(shutter, limit / max(length(motion), 0.001));
  }

  float trailStrength(vec2 pixels) {
    return exposure * smoothstep(0.8, 8.0, length(pixels));
  }
`;

export function createTrails(stars: THREE.Points, uniforms: Record<string, THREE.IUniform>) {
  const strip = new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  const { position, aMag, aSeed } = stars.geometry.attributes;
  geometry.setAttribute("starPosition", new THREE.InstancedBufferAttribute(position.array, 3));
  geometry.setAttribute("aMag", new THREE.InstancedBufferAttribute(aMag.array, 1));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed.array, 1));
  geometry.instanceCount = position.count;
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: /* glsl */ `
      attribute vec3 starPosition;
      attribute float aMag, aSeed;
      varying vec2 vStrip;
      varying vec3 color;
      ${starSpectrum}
      ${starMotion}
      void main() {
        vec4 head = projectionMatrix * modelViewMatrix * vec4(starPosition, 1.0);
        vec2 trail = trailPixels(starPosition, head);
        vec2 normal2D = vec2(-trail.y, trail.x) / max(length(trail), 0.001);
        float width = 1.25 + 0.24 * aMag;
        vec2 offset = trail * position.x + normal2D * width * position.y;
        gl_Position = head;
        gl_Position.xy += offset * (2.0 * head.w / viewport);
        vStrip = position.xy;
        float flux = aMag > 2.5 ? 0.49 : aMag > 1.5 ? 0.21 : aMag > 0.5 ? 0.092 : 0.024;
        color = spectrum(aSeed) * flux * trailStrength(trail);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vStrip;
      varying vec3 color;
      void main() {
        float shutter = 1.0 - smoothstep(0.06, 1.0, vStrip.x);
        float spread = exp(-8.4 * vStrip.y * vStrip.y);
        gl_FragColor = vec4(color * shutter * spread, 1.0);
      }
    `,
  });
  const trails = new THREE.Mesh(geometry, material);
  trails.frustumCulled = false;
  trails.visible = false;
  trails.renderOrder = -1;
  trails.name = "stellar-exposure";
  return trails;
}
