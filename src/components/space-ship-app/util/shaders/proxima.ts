import * as THREE from "three";

// All three layers use the scene's directional light in view space.
const lighting = /* glsl */ `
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

const sphereVertex = /* glsl */ `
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

const output = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// Use the same density profile for the rings and the shadow they cast.
const ringBands = /* glsl */ `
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

export function createProximaSurface(
  radius: number,
  base: THREE.Texture,
  relief: THREE.Texture,
  weather: THREE.Texture
) {
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      uBase: { value: base },
      uRelief: { value: relief },
      uWeather: { value: weather },
      uTime: { value: 0 },
      uHighlight: { value: 0 },
    },
    vertexShader: sphereVertex,
    fragmentShader: /* glsl */ `
      ${lighting}
      ${ringBands}
      uniform sampler2D uBase;
      uniform sampler2D uRelief;
      uniform sampler2D uWeather;
      uniform float uTime;
      uniform float uHighlight;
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
        float day = smoothstep(-0.12, 0.32, mu);
        float limb = 1.0 - saturate(dot(n, eye));
        vec3 east = normalize(vTangent);
        vec3 north = cross(n, east);
        vec2 light = vec2(dot(east, sun), dot(north, sun));

        // In the continental albedo the sea is blue-green, ice is neutral.
        vec3 base = texture2D(uBase, vUv).rgb;
        vec2 slope = texture2D(uRelief, vUv).xy * 2.0 - 1.0;
        float sea = smoothstep(0.002, 0.031, base.b - base.r) * (1.0 - smoothstep(0.10, 0.32, base.r));
        float shoal = smoothstep(0.032, 0.08, base.g - 0.61 * base.r);
        vec3 ocean = mix(vec3(0.002, 0.028, 0.125), vec3(0.005, 0.4, 0.37), shoal);
        vec3 land = base * vec3(0.93, 0.82, 0.86);
        vec3 albedo = mix(land, ocean, sea);
        float diffuse = max(0.0, mu + dot(light, slope) * 0.62);
        vec3 sunlight = mix(vec3(1.32, 0.6, 0.21), vec3(1.35, 1.22, 1.08), smoothstep(0.0, 0.52, mu));
        vec3 color = albedo * (vec3(0.029, 0.053, 0.11) + sunlight * (diffuse + 0.08) * day);

        // Broad, broken reflection on the ocean and phosphorescent shallows at night.
        float spec = saturate(dot(normalize(sun + eye), n));
        float glint = 0.08 * pow(spec, 22.0) + max(0.0, 0.39 + slope.x) * pow(spec, 190.0);
        color += vec3(1.0, 0.82, 0.54) * sea * day * glint;
        float plankton = texture2D(uWeather, vUv * vec2(2.0, 1.0)).r;
        float glow = sea * shoal * shoal * smoothstep(0.04, 0.55, plankton);
        color += vec3(0.004, 0.29, 0.36) * glow * (1.0 - day) * (1.0 - limb) * (1.0 + uHighlight);

        // Advect a high cloud deck over the terrain. A second sample toward the
        // light casts a longer shadow as the sun approaches the horizon.
        vec2 uv = vUv + vec2(0.141 - uTime * 0.0008, 0.0);
        vec2 height = vec2(0.00085, 0.0017);
        vec2 view = vec2(dot(east, eye), dot(north, eye));
        float cloud = texture2D(uWeather, uv + height * view / max(0.25, 1.0 - limb)).r;
        float shadow = texture2D(uWeather, uv + height * light / max(0.25, mu), 0.45).r;
        color *= 1.0 - day * shadow * 0.72;
        vec3 vapor = vec3(0.007, 0.015, 0.036) + sunlight * smoothstep(-0.21, 0.21, mu)
                    * (0.13 + max(0.0, mu) * 0.59 + 0.24 * (cloud - shadow));
        color = mix(color, vapor, saturate(cloud * 1.35));

        // Intersect the solar ray with the equatorial plane in planet radii.
        float elevation = dot(vPole, sun);
        float t = -dot(vPole, n) / max(abs(elevation), 0.001) * sign(elevation);
        float shade = bands(length(n + sun * t)) * step(0.0, t) * day;
        color *= 1.0 - 0.60 * shade * step(0.0, uHighlight);

        float rim = limb * limb;
        color += vec3(0.012, 0.143, 0.33) * (0.045 + rim * 1.25) * day;
        color += vec3(0.07, 0.19, 0.335) * rim * rim * (0.092 + day);
        color += vec3(4.6, 1.8, 0.38) * rim * rim * pow(saturate(mu), 38.0);
        gl_FragColor = vec4(color, 1.0);
        ${output}
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 96), material);
}

export function createCorona(radius: number) {
  const scale = 1.24;
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    defines: { SCALE: scale },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: sphereVertex,
    fragmentShader: /* glsl */ `
      ${lighting}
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
        vec3 air = vec3(0.054, 0.35, 0.63) * (0.1 + day);
        vec3 gold = vec3(7.5, 2.95, 0.55) * sunward;
        vec3 color = (air + gold) * exp(-altitude * 117.0)
                   + (0.08 * air + 0.19 * gold) * exp(-altitude * 19.0);
        gl_FragColor = vec4(color, 1.0 - smoothstep(0.12, SCALE - 1.0, altitude));
        ${output}
      }
    `,
  });
  const corona = new THREE.Mesh(new THREE.SphereGeometry(radius * scale, 96, 48), material);
  corona.name = "atmosphere";
  return corona;
}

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
        density *= 0.65 + 0.37 * grain * (1.0 - smoothstep(0.001, 0.006, fwidth(r)));
        vec3 ice = mix(vec3(0.28, 0.38, 0.49), vec3(1.0, 0.78, 0.55), smoothstep(1.18, 1.36, r));
        vec3 light = mix(vec3(0.33, 0.56, 0.92), vec3(1.4, 1.14, 0.95), smoothstep(-0.7, 1.05, towardSun));
        gl_FragColor = vec4(ice * light * mix(0.065, 0.9, lit), density * 0.77);
        ${output}
      }
    `,
  });
  material.forceSinglePass = true;
  const geometry = new THREE.RingGeometry(1.17, 1.47, 192).rotateX(-Math.PI / 2);
  const rings = new THREE.Mesh(geometry, material);
  rings.scale.setScalar(radius);
  rings.name = "orbital-plane";
  return rings;
}
