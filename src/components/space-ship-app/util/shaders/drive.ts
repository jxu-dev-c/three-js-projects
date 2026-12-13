import * as THREE from "three";
import type { Port } from "../model/flightHardware";

// A thin luminous volume at the mouth of the bell. Measure the minimum
// distance to the view ray in unit-sphere space for a soft edge, even
// when seen side-on. The metal liner receives light separately in lightHull.
function glowMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 surface, ray;
      void main() {
        surface = position;
        mat4 frame = modelViewMatrix;
        #ifdef USE_INSTANCING
          frame *= instanceMatrix;
        #endif
        ray = position - inverse(frame)[3].xyz;
        gl_Position = projectionMatrix * frame * vec4(position, 1.0);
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
        #ifndef USE_INSTANCING
          // A thin hot annulus normal to the bell axis. Its projected ellipse
          // narrows with the sight line and disappears behind the metal lip.
          vec3 view = normalize(ray);
          float facing = abs(view.x);
          vec2 throat = surface.yz - view.yz * surface.x * sign(view.x) / max(facing, 0.001);
          float ring = (length(throat) - 0.455) * 19.0;
          float rim = exp(-ring * ring) * smoothstep(0.04, 0.38, facing);
          core *= 1.36;
          halo += vec3(0.25, 0.89, 1.72) * rim;
        #endif
        gl_FragColor = vec4((core + halo) * power * (1.0 - smoothstep(0.6, 1.0, r2)), 1.0);
      }
    `,
  });
}

export function satelliteDrives(ports: Port[]) {
  const glow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), glowMaterial(), ports.length);
  glow.name = "satellite-drives";
  glow.material.uniforms.power.value = 0.58;
  const pose = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  ports.forEach(({ lip, axis, radius }, i) => {
    pose.position.set(...lip);
    pose.quaternion.setFromUnitVectors(up, new THREE.Vector3(...axis));
    pose.scale.set(1.45, 0.42, 1.45).multiplyScalar(radius);
    pose.updateMatrix();
    glow.setMatrixAt(i, pose.matrix);
  });
  return glow;
}

export function createDrive() {
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), glowMaterial());
  glow.name = "main-drive";
  glow.position.x = -500;
  glow.scale.set(31, 114, 114);
  return glow;
}

export function drivePower(t: number) {
  const ignition = THREE.MathUtils.smoothstep(t, 0.57, 1.54);
  return ignition * (1 + 0.015 * Math.sin(8 * t) + 0.09 * Math.exp(-34 * (t - 1.4) ** 2));
}
