import * as THREE from "three";

// A thin luminous volume at the mouth of the bell. Measure the minimum
// distance to the view ray in unit-sphere space for a soft edge, even
// when seen side-on. The metal liner receives light separately in lightHull.
export function createDrive() {
  const geometry = new THREE.SphereGeometry(1, 32, 16);
  const material = new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 surface, ray;
      void main() {
        surface = position;
        ray = position - inverse(modelViewMatrix)[3].xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float power;
      varying vec3 surface, ray;
      void main() {
        vec3 offset = cross(surface, normalize(ray));
        float r2 = dot(offset, offset);
        vec3 core = vec3(0.92, 1.72, 2.8) * exp(-r2 * 12.0);
        vec3 halo = vec3(0.06, 0.22, 0.64) * exp(-r2 * 5.2);
        gl_FragColor = vec4((core + halo) * power * (1.0 - smoothstep(0.6, 1.0, r2)), 1.0);
      }
    `,
  });
  const glow = new THREE.Mesh(geometry, material);
  glow.name = "main-drive";
  glow.position.x = -500;
  glow.scale.set(31, 114, 114);
  return glow;
}

export function drivePower(t: number) {
  const ignition = THREE.MathUtils.smoothstep(t, 0.57, 1.54);
  return ignition * (1 + 0.015 * Math.sin(8 * t) + 0.09 * Math.exp(-34 * (t - 1.4) ** 2));
}
