import * as THREE from "three";

// Periodic tool marks in tangent space. RG encode slopes, B exposed substrate,
// A deposits next to the seams. Linear mipmaps average out sub-pixel scratches.
function makeWearMap() {
  const n = 512;
  const pixels = new Uint8Array(n * n * 4);
  const relief = new Float32Array(n * n);
  let seed = 8491;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sample = (x: number, y: number) => (x & (n - 1)) + n * (y & (n - 1));
  const rows = Float32Array.from({ length: n }, random);
  const streaks = Float32Array.from({ length: n }, random);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = sample(x, y);
      const d = Math.min(x % 256, 255 - x % 256, y % 128, 127 - y % 128);
      const edge = Math.max(0, 1 - d / 8);
      const chip = d > 0 && random() * edge > 0.61;
      const stain = 0.53 * streaks[x >> 3] + 0.47 * streaks[x];
      pixels[4 * i + 2] = chip ? 255 : 0;
      pixels[4 * i + 3] = 255 * (0.72 * edge * edge + 0.28 * stain);
      relief[i] = 0.17 * rows[y] + 0.13 * random() - (d === 0 ? 0.84 : chip ? 0.34 : 0);
    }
  }
  for (let i = 0; i < 670; i++) {
    const x = random() * n, y = random() * n;
    const slope = (random() - 0.5) * (i % 6 ? 0.34 : 2);
    const length = 3 + 57 * random() ** 3;
    for (let j = 0; j < length; j++) {
      const k = sample(x + j, y + slope * j);
      const weight = Math.sin(Math.PI * j / length);
      relief[k] -= 0.42 * weight;
      pixels[4 * k + 2] = Math.max(pixels[4 * k + 2], weight * 155);
    }
  }
  const encode = (v: number) => THREE.MathUtils.clamp(128 + 115 * v, 0, 255);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = 4 * sample(x, y);
      pixels[i] = encode(relief[sample(x - 1, y)] - relief[sample(x + 1, y)]);
      pixels[i + 1] = encode(relief[sample(x, y + 1)] - relief[sample(x, y - 1)]);
    }
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export const hullWear = makeWearMap();
