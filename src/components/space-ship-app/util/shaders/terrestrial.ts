import * as THREE from "three";
import { lighting, output, sphereVertex } from "./globe";
import { ringBands } from "./proxima";

interface Maps {
  base: THREE.Texture;
  relief: THREE.Texture;
  weather: THREE.Texture;
  earth?: { coast: THREE.Texture; cities: THREE.Texture };
}

// Both worlds use the same water, terrain and weather model. Compile out the
// ring intersection on Terra and the city-light texture reads on Proxima.
export function createTerrestrial(radius: number, { base, relief, weather, earth }: Maps) {
  weather.wrapS = THREE.RepeatWrapping;
  weather.wrapT = THREE.MirroredRepeatWrapping;
  base.colorSpace = THREE.SRGBColorSpace;
  if (earth) earth.cities.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    lights: true,
    defines: earth ? { TERRA: 1 } : {},
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uBase: { value: base },
      uRelief: { value: relief },
      uWeather: { value: weather },
      uTime: { value: 0 },
      ...(earth && { uCoast: { value: earth.coast }, uCities: { value: earth.cities } }),
    },
    vertexShader: sphereVertex,
    fragmentShader: /* glsl */ `
      ${lighting}
      uniform sampler2D uBase;
      uniform sampler2D uRelief;
      uniform sampler2D uWeather;
      uniform float uTime;
      #ifdef TERRA
        uniform sampler2D uCoast;
        uniform sampler2D uCities;
      #else
        ${ringBands}
      #endif
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec3 vTangent;
      varying vec3 vPole;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 eye = normalize(vEye);
        vec3 sun = sunDirection();
        float mu = dot(n, sun);
        float facing = saturate(dot(n, eye));
        float day = smoothstep(-0.09, 0.18, mu);
        vec3 east = normalize(vTangent);
        vec3 north = cross(n, east);
        vec2 light = vec2(dot(east, sun), dot(north, sun));
        vec2 view = vec2(dot(east, eye), dot(north, eye));
        vec3 base = texture2D(uBase, vUv).rgb;
        vec2 slope = texture2D(uRelief, vUv).xy * 2.0 - 1.0;

        #ifdef TERRA
          float depth = texture2D(uCoast, vUv).g;
          float sea = 1.0 - smoothstep(0.68, 0.82, depth);
          vec3 ocean = mix(vec3(0.002, 0.015, 0.052), vec3(0.006, 0.097, 0.16), depth * depth);
          vec3 albedo = mix(base * vec3(0.78, 0.9, 0.92), ocean, sea);
          vec3 air = vec3(0.055, 0.3, 0.92);
          vec2 drift = vec2(-uTime * 0.00054, 0.0);
        #else
          float sea = smoothstep(0.002, 0.031, base.b - base.r) * (1.0 - smoothstep(0.10, 0.32, base.r));
          float shoal = smoothstep(0.032, 0.085, base.g - 0.61 * base.r);
          vec3 ocean = mix(vec3(0.002, 0.023, 0.064), vec3(0.011, 0.27, 0.24), shoal);
          vec3 albedo = mix(base * vec3(1.05, 0.77, 0.56), ocean, sea);
          vec3 air = vec3(0.042, 0.27, 0.47);
          vec2 drift = vec2(0.141 - uTime * 0.0008, 0.0);
        #endif

        // Intersect the elevated cloud layer twice, along view and sun rays.
        // The separation gives parallax at the limb and long shadows at dusk.
        vec2 uv = vUv + drift;
        vec2 height = vec2(0.00064, 0.00128);
        vec2 cloudUv = uv + height * view / max(0.18, facing);
        float cloud = texture2D(uWeather, cloudUv).r;
        float shadow = texture2D(uWeather, uv + height * light / max(0.16, mu), 0.5).r;
        float cirrus = texture2D(uWeather, cloudUv * vec2(3.0, 1.0) + drift).r;
        float cover = smoothstep(0.04, 0.98, cloud * (1.09 + 0.38 * cirrus));
        float diffuse = max(0.0, mu + dot(light, slope) * 0.57 * (1.0 - sea));
        vec3 sunlight = mix(vec3(1.55, 0.53, 0.18), vec3(1.5, 1.42, 1.31), smoothstep(0.0, 0.38, mu));
        vec3 color = albedo * (vec3(0.008, 0.016, 0.032) + sunlight * (diffuse + 0.046) * day);

        float spec = saturate(dot(normalize(sun + eye), n));
        float ripple = texture2D(uWeather, vUv * 9.0, 0.7).r;
        float glint = 0.094 * pow(spec, 40.0) + (0.27 + 0.44 * ripple) * pow(spec, 310.0);
        color += vec3(1.0, 0.83, 0.58) * sea * glint * day;
        color *= 1.0 - day * shadow * 0.78;
        float cloudLight = smoothstep(-0.14, 0.24, mu) *
          max(0.0, 0.12 + 0.83 * max(0.0, mu) + 0.34 * (cloud - shadow));
        vec3 vapor = vec3(0.002, 0.005, 0.012) + sunlight * cloudLight;
        color = mix(color, vapor, cover);

        #ifdef TERRA
          // A wide mip of the existing radiance map scatters light into cloud.
          vec3 lamps = texture2D(uCities, vUv).rgb * (1.0 - 0.89 * cover);
          lamps += texture2D(uCities, vUv, 2.4).rgb * (0.55 + cover);
          color += lamps * vec3(4.5, 3.1, 1.85) * (1.0 - smoothstep(-0.23, 0.04, mu));
        #else
          float glow = sea * shoal * shoal * (1.0 - day) * facing * (1.0 - cover);
          color += vec3(0.001, 0.075, 0.095) * glow * cirrus;

          // Trace the solar ray through the same equatorial bands as the mesh.
          float elevation = dot(vPole, sun);
          float t = -dot(vPole, n) / max(abs(elevation), 0.001) * sign(elevation);
          color *= 1.0 - 0.78 * bands(length(n + sun * t)) * step(0.0, t) * day;
        #endif

        // Optical depth grows rapidly along a grazing path. Extinguish detail
        // behind the haze before adding the light scattered back to the lens.
        float limb = 1.0 - facing;
        float path = limb * limb * (0.28 + 0.72 * limb * limb);
        float dusk = smoothstep(-0.24, 0.38, mu);
        color *= 1.0 - 0.73 * path;
        color += air * (0.033 + 1.4 * path) * (0.032 + dusk);
        color += vec3(2.6, 1.28, 0.48) * path * pow(saturate(mu), 42.0);
        gl_FragColor = vec4(color, 1.0);
        ${output}
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 96), material);
}
