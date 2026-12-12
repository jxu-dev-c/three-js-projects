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

// One short strip per catalog star, curled about a common celestial pole.
// Project the tangent as well as the star so the penumbra is a constant
// width in CSS pixels, even on the short arcs close to the pole.
export function createTrails(stars: THREE.Points, pole: THREE.Vector3, exposure: THREE.IUniform<number>) {
  const strip = new THREE.PlaneGeometry(1, 2, 6, 1).translate(0.5, 0, 0);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setIndex(strip.index);
  geometry.setAttribute("position", strip.attributes.position);
  const { position, aMag, aSeed } = stars.geometry.attributes;
  geometry.setAttribute("direction", new THREE.InstancedBufferAttribute(position.array, 3));
  geometry.setAttribute("aMag", new THREE.InstancedBufferAttribute(aMag.array, 1));
  geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed.array, 1));
  geometry.instanceCount = position.count;
  const material = new THREE.ShaderMaterial({
    uniforms: { exposure, pole: { value: pole }, height: { value: window.innerHeight } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    vertexShader: /* glsl */ `
      uniform float height, exposure;
      uniform vec3 pole;
      attribute vec3 direction;
      attribute float aMag, aSeed;
      varying vec2 vStrip;
      varying vec3 color;
      ${starSpectrum}
      void main() {
        vec3 head = mat3(modelViewMatrix) * direction;
        float a = -0.24 * exposure * position.x;
        vec3 p = head * cos(a) + cross(pole, head) * sin(a) + pole * dot(pole, head) * (1.0 - cos(a));
        vec3 tangent = cross(pole, p);
        vec2 projected = p.xy * tangent.z - tangent.xy * p.z;
        vec2 normal2D = vec2(-projected.y, projected.x) / max(length(projected), 0.001);
        vec4 clip = projectionMatrix * vec4(p, 1.0);
        float width = 1.25 + 0.24 * aMag;
        vec2 ratio = vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0);
        clip.xy += normal2D * ratio * (2.0 * width * position.y * clip.w / height);
        gl_Position = clip;
        vStrip = position.xy;
        float flux = aMag > 2.5 ? 0.49 : aMag > 1.5 ? 0.21 : aMag > 0.5 ? 0.092 : 0.024;
        color = spectrum(aSeed) * flux * exposure;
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
