import * as THREE from "three";
import type { Port } from "./flightHardware";

// Each pulse uses opposite jets with a lever arm between them. A second
// pair counters the rotation after a brief coast.
export function maneuvers(ports: Port[]) {
  const pairs: { first: Port; second: Port; torque: THREE.Vector3 }[] = [];
  for (const first of ports) {
    const axis = new THREE.Vector3(...first.axis);
    const offset = new THREE.Vector3(...first.lip);
    const arm = (p: Port) => new THREE.Vector3(...p.lip).sub(offset).cross(axis);
    const opposite = ports.filter(port => axis.dot(new THREE.Vector3(...port.axis)) < -0.99);
    if (!opposite.length) continue;
    const second = opposite.reduce((a, b) => arm(a).lengthSq() > arm(b).lengthSq() ? a : b);
    const torque = arm(second);
    if (torque.lengthSq() > 0) pairs.push({ first, second, torque: torque.normalize() });
  }
  // Choose the most closely opposed moment, including on small probes
  // where all four nozzles sit at the same end of the spacecraft.
  return pairs.map(pair => {
    const alignment = (other: typeof pair) => pair.torque.dot(other.torque);
    const reverse = pairs.reduce((a, b) => alignment(a) < alignment(b) ? a : b);
    return { pair, reverse };
  });
}

// Both jets share a draw. The tapered envelopes are three-dimensional,
// so their length foreshortens naturally as the camera orbits the ship.
function createJets() {
  const geometry = new THREE.ConeGeometry(1, 1, 12, 1, true).translate(0, 0.5, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { pulse: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float pulse;
      varying float along, facing;
      void main() {
        along = position.y;
        vec3 p = position * vec3(1.0, 0.45 + 0.55 * pulse, 1.0);
        mat4 frame = modelViewMatrix * instanceMatrix;
        vec4 view = frame * vec4(p, 1.0);
        vec3 radial = normalize(mat3(frame) * vec3(normal.x, 0.0, normal.z));
        facing = max(0.0, dot(radial, normalize(-view.xyz)));
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float pulse;
      varying float along, facing;
      void main() {
        float core = 0.14 + 1.6 * pow(facing, 5.0);
        float fade = 1.0 - smoothstep(0.0, 1.0, along);
        gl_FragColor = vec4(vec3(0.9, 0.96, 1.0) * core * fade * pulse, 1.0);
      }
    `,
  });
  const jets = new THREE.InstancedMesh(geometry, material, 2);
  jets.frustumCulled = false;
  jets.name = "rcs-jets";
  jets.visible = false;
  return jets;
}

const up = new THREE.Vector3(0, 1, 0);

export function attitudeControl(ports: Port[]) {
  const choices = maneuvers(ports);
  if (!choices.length) return;
  const jets = createJets();
  const rotation = new THREE.Quaternion();
  const mount = new THREE.Object3D();
  let age = -Math.random() * 0.5;
  let duration = 0;
  let coast = 0;
  let maneuver: typeof choices[number];
  const fire = ({ first, second }: typeof maneuver.pair) => {
    [first, second].forEach(({ lip, axis, radius }, i) => {
      mount.position.set(...lip);
      mount.quaternion.setFromUnitVectors(up, new THREE.Vector3(...axis));
      mount.scale.set(0.52, 7.5, 0.52).multiplyScalar(radius);
      mount.updateMatrix();
      jets.setMatrixAt(i, mount.matrix);
    });
    jets.instanceMatrix.needsUpdate = true;
  };
  const update = (dt: number) => {
    const previous = age;
    age += dt;
    if (age <= 0) return;
    if (previous <= 0) {
      maneuver = choices[Math.floor(Math.random() * choices.length)];
      duration = 0.19 + Math.random() * 0.12;
      coast = 1.03 + Math.random() * 0.48;
      fire(maneuver.pair);
    }
    if (previous < coast && age >= coast) fire(maneuver.reverse);
    const counter = age >= coast;
    const t = counter ? age - coast : age;
    jets.visible = t < duration;
    jets.material.uniforms.pulse.value = THREE.MathUtils.smoothstep(t, 0, 0.045)
      * (1 - THREE.MathUtils.smoothstep(t, duration - 0.09, duration));
    const turn = counter ? 1 - THREE.MathUtils.smoothstep(t, 0, 1.25) : THREE.MathUtils.smoothstep(t, 0, coast);
    rotation.setFromAxisAngle(maneuver.pair.torque, turn * duration * 0.042);
    if (counter && t >= 1.25) age = -0.7 - Math.random() * 2.2;
  };
  return { jets, rotation, update };
}
