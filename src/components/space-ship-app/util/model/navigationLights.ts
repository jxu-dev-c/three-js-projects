import * as THREE from "three";

// Local positions in metres. Port and starboard are steady. White collision
// strobes emit a short double pulse, with the hull occluding far-side lamps.
type Lamp = [x: number, y: number, z: number, color: number];
const red = 0xff3121;
const green = 0x49ffbb;
const white = 0xcde6ff;
const lamps: Record<string, Lamp[]> = {
  "PRX-01": [[-103, 48, 111, red], [-103, 48, -111, green], [-357, -48, 111, red],
    [-357, -48, -111, green], [313, 70, 0, white], [313, -70, 0, white], [-493, 86, 0, white]],
  "STN-01": [[-20.6, 6.25, 9.6, red], [-20.6, 6.25, -9.6, green], [24.4, 4.6, 7.35, white]],
  "STN-02": [[0, 67.7, 0, white], [0, -66.6, 0, white]],
  "STN-03": [[-95, 32.2, 42, red], [95, 32.2, 42, red], [-95, 32.2, -42, green], [95, 32.2, -42, green]],
  "LNA-01": [[-6.1, -0.2, 0, red], [6.1, -0.2, 0, green]],
  "LNA-02": [[-37, 3.8, 11, red], [37, 3.8, -11, green]],
  "LNA-02A": [[-7.1, 4.15, 2.32, red], [-7.1, 4.15, -2.32, green]],
  "LNA-03": [[-20, 22.6, 0, red]],
  "JOV-01": [[-10.27, 8.14, 0, red]],
  "JOV-02": [[-3.2, 1.55, 0, white]],
};

export function navigationLights(id: string, openBerths: number[][] = []) {
  if (!lamps[id]) return;
  const points = new THREE.BufferGeometry();
  const colors: number[] = [];
  const positions = lamps[id].map(([x, y, z, color]) => {
    colors.push(...new THREE.Color(color).toArray(), color === white ? 1 : 0);
    return new THREE.Vector3(x, y, z);
  });
  // The four approach lamps sit on the raised pads beside the pressure
  // collar. The shuttle's occupied berth keeps only its own running lights.
  for (const [x, y, z] of openBerths) {
    for (const sign of [-1, 1]) {
      positions.push(new THREE.Vector3(x + sign * 4.185, y + 0.015, z),
        new THREE.Vector3(x, y + 0.015, z + sign * 4.185));
      colors.push(0.16, 0.85, 0.73, 2, 0.16, 0.85, 0.73, 2);
    }
  }
  points.setFromPoints(positions);
  points.setAttribute("lamp", new THREE.Float32BufferAttribute(colors, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      seconds: { value: 0 },
      pixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 lamp;
      varying vec3 radiance;
      uniform float seconds;
      uniform float pixelRatio;
      void main() {
        float t = mod(seconds, 2.4);
        float flash = 1.0 - smoothstep(0.025, 0.092, min(abs(t - 0.2), abs(t - 0.41)));
        float strobe = float(lamp.w == 1.0);
        float approach = float(lamp.w == 2.0);
        float guide = 0.53 + 0.3 * cos(seconds * 2.3);
        radiance = lamp.rgb * mix(mix(1.0, 0.04 + 1.9 * flash, strobe), guide, approach);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (13.0 + 6.0 * flash * strobe - 4.0 * approach) * pixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 radiance;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float r2 = dot(p, p);
        float intensity = 6.0 * exp(-r2 * 190.0) + 0.36 * exp(-r2 * 21.0);
        gl_FragColor = vec4(radiance * intensity, 1.0);
      }
    `,
  });
  const lights = new THREE.Points(points, material);
  lights.name = "navigation-lights";
  return lights;
}
