import * as THREE from "three";

// All three layers use the scene's directional light in view space.
export const lighting = /* glsl */ `
  #include <common>
  #include <lights_pars_begin>
  vec3 sunDirection() {
    #if NUM_DIR_LIGHTS > 0
      return directionalLights[0].direction;
    #else
      return vec3(0.0, 1.0, 0.0);
    #endif
  }
`;

export const sphereVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vTangent;
  varying vec3 vPole;
  void main() {
    vUv = uv;
    vNormal = normalMatrix * normal;
    float lon = uv.x * 6.2831853;
    vTangent = normalMatrix * vec3(sin(lon), 0.0, cos(lon));
    vPole = normalMatrix[1];
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vEye = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

export const output = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

export function createCorona(radius: number, air: THREE.Color, glare: THREE.Color) {
  const scale = 1.24;
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      airColor: { value: air },
      glareColor: { value: glare },
    },
    defines: { SCALE: scale },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: sphereVertex,
    fragmentShader: /* glsl */ `
      ${lighting}
      uniform vec3 airColor;
      uniform vec3 glareColor;
      varying vec3 vNormal;
      varying vec3 vEye;
      void main() {
        // Only the annulus outside the opaque globe survives depth testing.
        vec3 eye = normalize(vEye);
        vec3 n = normalize(vNormal);
        vec3 tangent = n - eye * dot(n, eye);
        float altitude = max(length(tangent) * SCALE - 1.0, 0.0);
        float mu = dot(normalize(tangent), sunDirection());
        float sunward = pow(saturate(mu), 38.0);
        float day = smoothstep(-0.25, 0.72, mu);
        vec3 air = airColor * (0.018 + day);
        vec3 gold = glareColor * sunward;
        vec3 color = (air + gold) * exp(-altitude * 156.0)
                   + (0.047 * air + 0.12 * gold) * exp(-altitude * 19.0);
        gl_FragColor = vec4(color, 1.0 - smoothstep(0.12, SCALE - 1.0, altitude));
        ${output}
      }
    `,
  });
  const corona = new THREE.Mesh(new THREE.SphereGeometry(radius * scale, 96, 48), material);
  corona.name = "atmosphere";
  return corona;
}
