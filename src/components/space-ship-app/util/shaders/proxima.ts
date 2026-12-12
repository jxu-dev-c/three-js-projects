import * as THREE from "three";
import { lighting, output } from "./globe";

// Use the same density profile for the rings and the shadow they cast.
export const ringBands = /* glsl */ `
  float band(float r, float center, float width) {
    return 1.0 - smoothstep(0.0, width, abs(r - center));
  }

  float bands(float r) {
    float inner = smoothstep(1.17, 1.32, r) * (1.0 - smoothstep(1.36, 1.37, r));
    float outer = smoothstep(1.372, 1.38, r) * (1.0 - smoothstep(1.42, 1.47, r));
    return 0.24 * inner + 0.19 * outer
         + 0.53 * band(r, 1.341, 0.012)
         + 0.25 * band(r, 1.310, 0.016)
         + 0.23 * band(r, 1.433, 0.012);
  }
`;

export function createRings(radius: number) {
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vRadius;
      void main() {
        vRadius = mat3(modelViewMatrix) * position / length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${lighting}
      ${ringBands}
      varying vec3 vRadius;
      void main() {
        float r = length(vRadius);
        vec3 sun = sunDirection();
        // Distance from the planet's centre to the ray toward the star.
        float towardSun = dot(vRadius, sun);
        float d = max(-towardSun, 0.0);
        float lit = smoothstep(0.94, 1.03, length(vRadius + d * sun));
        float density = bands(r);
        float grain = sin(r * 513.0) * sin(r * 223.0) + 0.5 * sin(r * 850.0);
        density *= 0.78 + 0.38 * grain * (1.0 - smoothstep(0.001, 0.006, fwidth(r)));
        vec3 ice = mix(vec3(0.28, 0.38, 0.49), vec3(1.0, 0.78, 0.55), smoothstep(1.18, 1.36, r));
        vec3 light = mix(vec3(0.33, 0.56, 0.92), vec3(1.4, 1.14, 0.95), smoothstep(-0.7, 1.05, towardSun));
        gl_FragColor = vec4(ice * light * mix(0.065, 0.9, lit), density * 0.84);
        ${output}
      }
    `,
  });
  material.forceSinglePass = true;
  const geometry = new THREE.RingGeometry(1.17, 1.47, 320).rotateX(-Math.PI / 2);
  const rings = new THREE.Mesh(geometry, material);
  rings.scale.setScalar(radius);
  rings.name = "rings";
  return rings;
}
