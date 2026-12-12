import * as THREE from "three";
import { lighting, output, sphereVertex } from "./globe";

// The source map has south at the top. Keep the Red Spot in the southern
// hemisphere and shear the different latitudes without stretching it over time.
export function createJovian(radius: number, base: THREE.Texture, relief: THREE.Texture) {
  base.colorSpace = THREE.SRGBColorSpace;
  base.wrapS = relief.wrapS = THREE.RepeatWrapping;
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uBase: { value: base },
      uRelief: { value: relief },
      uTime: { value: 0 },
    },
    vertexShader: sphereVertex,
    fragmentShader: /* glsl */ `
      ${lighting}
      varying vec3 vEye;
      varying vec3 vNormal;
      varying vec3 vTangent;
      varying vec2 vUv;
      uniform sampler2D uBase;
      uniform sampler2D uRelief;
      uniform float uTime;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(vEye);
        vec3 sun = sunDirection();
        float mu = dot(n, sun);
        float limb = 1.0 - saturate(dot(n, eye));
        vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
        uv.x += 0.005 * sin(uTime * 0.14) * sin(uv.y * 54.0);
        vec3 base = texture2D(uBase, uv).rgb;
        vec2 slope = texture2D(uRelief, uv).xy * 2.0 - 1.0;
        vec3 east = normalize(vTangent);
        float turbulence = dot(slope, vec2(dot(sun, east), -dot(sun, cross(n, east))));
        float luma = dot(base, vec3(0.32, 0.58, 0.1));
        vec3 clouds = mix(vec3(luma), base, 0.46) * vec3(1.06, 0.9, 0.72);
        float day = smoothstep(-0.13, 0.24, mu);
        float diffuse = max(0.0, mu + turbulence * 0.65);
        vec3 scatter = mix(vec3(1.36, 0.64, 0.31), vec3(1.42, 1.4, 1.34), smoothstep(0.0, 0.48, mu));
        vec3 color = clouds * (vec3(0.014, 0.023, 0.037) + scatter * (0.095 + diffuse) * day);
        // Amber cloud tops disappear into a blue-grey high altitude haze.
        float path = limb * limb * limb;
        color = mix(color, vec3(0.48, 0.61, 0.74) * day, path * 0.72);
        gl_FragColor = vec4(color, 1.0);
        ${output}
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 96), material);
}
