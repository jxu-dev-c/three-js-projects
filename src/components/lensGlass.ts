import * as THREE from "three";

// Fixed marks on the front element. Pack dust, scratches and oily wipe
// marks into separate linear channels so each can scatter light differently.
function makeGlass() {
  const size = 1024;
  const data = new Uint8Array(size * size * 4);
  let seed = 7183;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function dab(x: number, y: number, radius: number, channel: number, opacity: number) {
    for (let j = Math.max(0, Math.ceil(y - radius)); j <= Math.min(size - 1, y + radius); j++) {
      for (let i = Math.max(0, Math.ceil(x - radius)); i <= Math.min(size - 1, x + radius); i++) {
        const d = ((i - x) ** 2 + (j - y) ** 2) / (radius * radius);
        if (d >= 1) continue;
        const index = 4 * (j * size + i) + channel;
        const falloff = channel === 0 ? (1 - d) * (0.58 + 2.2 * d) : (1 - d) ** 2;
        data[index] = Math.min(255, data[index] + opacity * falloff);
      }
    }
  }

  for (let i = 0; i < 1700; i++) {
    const radius = 0.8 + 6.5 * random() ** 6;
    dab(random() * size, random() * size, radius, 0, (60 + 190 * random()) / Math.sqrt(radius));
  }

  // Short tapered cuts and wider, curved wipes with parallel fine ridges.
  for (let i = 0; i < 80; i++) {
    const oil = i < 14;
    const x = random() * size, y = random() * size;
    const angle = random() * Math.PI * 2;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const length = oil ? 90 + 190 * random() : 14 + 96 * random() ** 2;
    const bend = (random() - 0.5) * (oil ? 1.2 : 0.12);
    for (let j = 0; j < (oil ? 16 : 1); j++) {
      const offset = j ? (random() - 0.5) * 52 : 0;
      const radius = oil ? (j ? 1.5 + random() * 5 : 38) : 1.1 + random();
      const strength = oil ? (j ? 12 : 32) : 50 + random() * 90;
      for (let s = 0; s < length; s += radius * 0.5) {
        const u = s / length;
        const v = offset + bend * length * (u - 0.5) ** 2;
        dab(x + dx * s - dy * v, y + dy * s + dx * v, radius, oil ? 2 : 1,
          strength * Math.sin(Math.PI * u) * (0.5 + random() * 0.5));
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const lensGlass = makeGlass();
