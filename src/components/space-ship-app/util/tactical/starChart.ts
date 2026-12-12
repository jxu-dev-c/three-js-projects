import * as THREE from "three";
import { createTrails, starMotion, starSpectrum, transitSpeed } from "../shaders/transit";
import { ecliptic } from "./systemMap";

// The star tracker and the galactic dust share the same ecliptic frame.
const DEG = Math.PI / 180;
// Keep the catalog and dust fixed in world space, beyond all planetary
// orbits and within the far plane even when viewed from Proxima.
const RADIUS = 9000;
export const STAR_COUNT = 12500;
// share of stars drawn toward the galactic plane rather than uniformly
const DISK_SHARE = 0.4;
const DISK_SIGMA = 12 * DEG;
// Galactic frame in scene (ecliptic) coordinates: x to the galactic centre,
// z to the north galactic pole. The scene's axes are a mirror of the true
// ecliptic frame, so y comes from x × z instead of z × x.
const galacticPole = ecliptic(1, 180.02, 29.81).normalize();
const galacticCentre = ecliptic(1, 266.84, -5.54);
galacticCentre.addScaledVector(galacticPole, -galacticCentre.dot(galacticPole)).normalize();
const galacticY = galacticCentre.clone().cross(galacticPole).normalize();

export const GALACTIC_BASIS = { x: galacticCentre, y: galacticY, z: galacticPole };

// rows are the galactic axes, so eclToGal * dir gives galactic coordinates
export const eclToGal = new THREE.Matrix3().set(
  galacticCentre.x, galacticCentre.y, galacticCentre.z,
  galacticY.x, galacticY.y, galacticY.z,
  galacticPole.x, galacticPole.y, galacticPole.z
);

export const galacticLatitude = (dir: THREE.Vector3) =>
  Math.asin(THREE.MathUtils.clamp(dir.clone().normalize().dot(galacticPole), -1, 1));

// mulberry32: small seeded PRNG so the sky is identical on every load
const prng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function generateStars(count = STAR_COUNT, seed = 1977) {
  const rand = prng(seed);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const positions = new Float32Array(count * 3);
  const magnitudes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const dir = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    if (rand() < DISK_SHARE) {
      // half the disk stars crowd toward the galactic centre
      const l = rand() < 0.5 ? rand() * Math.PI * 2 : gauss() * 60 * DEG;
      const b = gauss() * DISK_SIGMA;
      dir
        .set(0, 0, 0)
        .addScaledVector(galacticCentre, Math.cos(b) * Math.cos(l))
        .addScaledVector(galacticY, Math.cos(b) * Math.sin(l))
        .addScaledVector(galacticPole, Math.sin(b));
    } else {
      const z = rand() * 2 - 1;
      const phi = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      dir.set(r * Math.cos(phi), z, r * Math.sin(phi));
    }
    dir.toArray(positions, i * 3);
    // magnitude classes 0 (faint) .. 3 (tracker reference star)
    const m = rand();
    magnitudes[i] = m < 0.003 ? 3 : m < 0.018 ? 2 : m < 0.11 ? 1 : 0;
    seeds[i] = rand();
  }
  return { positions, magnitudes, seeds };
}

// A single seamless channel replaces the per-pixel 3D noise lattice.
function dustNoise() {
  const random = prng(42);
  const data = Uint8Array.from({ length: 256 * 256 }, () => random() * 256);
  const map = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function createDome(uniforms: Record<string, THREE.IUniform>) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      eclToGal: { value: eclToGal },
      dust: { value: dustNoise() },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform mat3 eclToGal;
      uniform float reveal;
      uniform sampler2D dust;
      varying vec3 vDir;

      void main() {
        vec3 g = eclToGal * normalize(vDir);
        float b = asin(clamp(g.z, -1.0, 1.0));
        float l = atan(g.y, g.x);
        // Longitude wraps by exactly one texture tile. The coarser octaves
        // sample along the unit circle so there is no cut at +/- pi.
        vec2 uv = vec2(l * 0.15915494, b * 0.19);
        float lane = texture2D(dust, g.xy * 0.024 + g.z * 0.05).r;
        float gas = texture2D(dust, g.xy * 0.092 + g.z * 0.14).r;
        gas += texture2D(dust, uv).r * 0.55 + texture2D(dust, uv * 5.0).r * 0.29;
        float dustBand = exp(-abs(b) * 7.5) * smoothstep(0.28, 1.43, gas);
        float rift = smoothstep(0.0, 0.11, abs(b + (lane - 0.5) * 0.17));
        vec3 glow = mix(vec3(0.008, 0.015, 0.026), vec3(0.028, 0.022, 0.018), lane);
        vec3 color = 2.1 * glow * dustBand * (0.31 + rift) * (1.0 + 0.67 * g.x);
        gl_FragColor = vec4(color * reveal, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 64, 32), material);
  dome.name = "galactic-dust";
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

function createStars(uniforms: Record<string, THREE.IUniform>) {
  const { positions, magnitudes, seeds } = generateStars();
  const geometry = new THREE.BufferGeometry();
  const scaled = positions.map((v) => v * RADIUS * 0.98);
  geometry.setAttribute("position", new THREE.BufferAttribute(scaled, 3));
  geometry.setAttribute("aMag", new THREE.BufferAttribute(magnitudes, 1));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float pixelRatio;
      ${starMotion}
      ${starSpectrum}
      attribute float aMag;
      attribute float aSeed;
      varying vec3 vRadiance;
      varying float vMag;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = pixelRatio * (aMag > 2.5 ? 16.0 : 2.4 + aMag * 1.5);
        vMag = aMag;
        float power = aMag > 2.5 ? 3.6 : aMag > 1.5 ? 0.92 : aMag > 0.5 ? 0.32 : 0.105;
        float smear = trailStrength(trailPixels(position, gl_Position));
        vRadiance = spectrum(aSeed) * power * (1.0 - 0.74 * smear);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float reveal;
      varying vec3 vRadiance;
      varying float vMag;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d2 = dot(p, p);
        float star = exp(-d2 * (vMag > 2.5 ? 214.0 : 26.0 + 8.0 * vMag));
        if (vMag > 1.5) star += 0.04 * exp(-d2 * 17.0);
        gl_FragColor = vec4(vRadiance * star * reveal, 1.0);
      }
    `,
  });
  const stars = new THREE.Points(geometry, material);
  stars.name = "star-chart-stars";
  stars.renderOrder = -1;
  stars.frustumCulled = false;
  return stars;
}

export function createStarChart() {
  const previousClip = new THREE.Matrix4();
  const currentClip = new THREE.Matrix4();
  const viewport = new THREE.Vector2(window.innerWidth, window.innerHeight);
  const uniforms = {
    reveal: { value: 0 },
    exposure: { value: 0 },
    shutter: { value: 0 },
    previousClip: { value: previousClip },
    viewport: { value: viewport },
    pixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
  };
  const group = new THREE.Group();
  group.name = "star-chart";
  const stars = createStars(uniforms);
  const trails = createTrails(stars, uniforms);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  group.add(createDome(uniforms), stars, trails);

  let progress = 1;
  let previousProgress = 1;
  group.userData.setProgress = (t: number) => { progress = t; };
  group.userData.update = (dt: number, elapsed: number, camera: THREE.Camera) => {
    uniforms.reveal.value = THREE.MathUtils.smoothstep(elapsed, 0, 0.85);
    const active = !reduced.matches && progress < 1;
    const continuous = active && previousProgress <= progress && dt > 0 && dt < 0.1
      && viewport.x === window.innerWidth && viewport.y === window.innerHeight;
    previousClip.copy(currentClip);
    currentClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    viewport.set(window.innerWidth, window.innerHeight);
    // Progress only fades the shutter in and out. The two camera poses
    // supply all motion, including the flight's changing field of view.
    const exposure = continuous && !previousClip.equals(currentClip)
      ? THREE.MathUtils.smoothstep(transitSpeed(progress), 0.04, 0.62) : 0;
    uniforms.exposure.value = exposure;
    uniforms.shutter.value = exposure > 0 ? 0.16 * exposure / dt : 0;
    trails.visible = exposure > 0;
    previousProgress = active ? progress : 1;
  };
  return group;
}
