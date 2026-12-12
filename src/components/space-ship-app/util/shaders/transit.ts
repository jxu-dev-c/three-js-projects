import * as THREE from "three";

// The derivative of the camera's cubic easing, normalized to one at midflight.
export function transitSpeed(progress: number) {
  return Math.max(0, 1 - Math.abs(2 * progress - 1)) ** 2;
}

// Short exposure trails on a sparse field of nearby particles. Clip-space
// projection keeps their vanishing point on the flight axis at every FOV.
export function createTrails() {
  const count = 280;
  const vertices = new Float32Array(count * 6);
  const ends = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const phi = i * 2.399963;
    const seed = (i * 0.754878) % 1;
    for (let j = 0; j < 2; j++) {
      vertices.set([Math.cos(phi), Math.sin(phi), seed], 6 * i + 3 * j);
      ends[2 * i + j] = j;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute("head", new THREE.BufferAttribute(ends, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { progress: { value: 0 }, speed: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float head;
      uniform float progress;
      uniform float speed;
      varying float intensity;
      void main() {
        float z = fract(position.z + progress * (1.6 + 1.2 * position.z));
        float r = 0.1 + 1.4 * z * z;
        float aspect = projectionMatrix[0][0] / projectionMatrix[1][1];
        vec2 xy = position.xy * vec2(aspect, 1.0) * r;
        gl_Position = vec4(xy * (1.0 + head * speed * 0.125), 0.99996, 1.0);
        intensity = head * speed * z * (1.0 - smoothstep(0.89, 1.0, z));
      }
    `,
    fragmentShader: /* glsl */ `
      varying float intensity;
      void main() { gl_FragColor = vec4(vec3(0.25, 0.38, 0.53) * intensity, 1.0); }
    `,
  });
  const trails = new THREE.LineSegments(geometry, material);
  trails.frustumCulled = false;
  trails.visible = false;
  trails.name = "transit-trails";
  return trails;
}
