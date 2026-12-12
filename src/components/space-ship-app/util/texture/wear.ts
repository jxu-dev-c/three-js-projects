import * as THREE from "three";

// One small linear-data tile shared by all hulls. R is milling grain, G is
// streaked residue, B is chipped coating and A is the edge of a service panel.
function makeWearMap() {
  const n = 256;
  const pixels = new Uint8Array(n * n * 4);
  let seed = 8491;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const rows = Float32Array.from({ length: n }, random);
  const columns = Float32Array.from({ length: n }, random);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const d = Math.min(x % 128, 127 - x % 128, y % 64, 63 - y % 64);
      const joint = d < 1 || (x % 128 === 5 && y % 16 === 6);
      const chip = d < 5 && random() > 0.8 + 0.04 * d;
      pixels[i] = 255 * (rows[y] * 0.38 + random() * 0.62);
      pixels[i + 1] = 255 * (columns[x] * 0.46 + columns[x >> 3] * 0.54);
      pixels[i + 2] = chip ? 255 : 0;
      pixels[i + 3] = joint ? 255 : d < 3 ? 66 : 0;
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
