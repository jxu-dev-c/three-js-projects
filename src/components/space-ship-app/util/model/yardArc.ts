import * as THREE from "three";

// Tip coordinates from inspection.yard, in metres. Each torch approaches
// the nearest diagonal stringer on the transport. The tips alternate so
// only one arc and its local light need to be evaluated.
const tips = [-78.45, 48.2, -15.1, 111.55];
export function yardArc() {
  const count = 29;
  const geometry = new THREE.BufferGeometry();
  const data = new Float32Array(count * 3);
  for (let i = 1; i < count; i++) {
    const angle = 2.39996 * i;
    const speed = 1.4 + (i * 17 % 29) * 0.19;
    data.set([Math.sin(angle) * speed, Math.cos(angle) * speed, 2 + (i % 9) * 0.71], i * 3);
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(data, 3));
  const source = new THREE.Vector4();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { source: { value: source }, time: { value: 0 }, pixelRatio: { value: Math.min(devicePixelRatio, 2) } },
    vertexShader: /* glsl */ `
      uniform vec4 source;
      uniform float time, pixelRatio;
      varying vec3 emission;
      varying float core;
      void main() {
        core = float(gl_VertexID == 0);
        float phase = fract(time * 1.8 + float(gl_VertexID) * 0.618);
        vec3 p = source.xyz + position * phase;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = pixelRatio * mix(2.6, 32.0, core);
        vec3 hot = mix(vec3(4.2, 2.2, 0.75), vec3(1.0, 0.23, 0.025), phase);
        emission = mix(hot * (1.0-phase), vec3(0.44, 0.78, 1.5), core) * source.w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 emission;
      varying float core;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float r = dot(q, q);
        float intensity = mix(exp(-20.0*r), 13.0*exp(-540.0*r) + 0.54*exp(-28.0*r), core);
        gl_FragColor = vec4(emission * intensity, 1.0);
      }
    `,
  });
  const sparks = new THREE.Points(geometry, material);
  sparks.name = "yard-arc";
  sparks.frustumCulled = false;
  sparks.visible = false;
  let time = 0;
  function update(dt: number, running: boolean) {
    if (running) time += dt;
    const phase = time % 3.25;
    const pulse = THREE.MathUtils.smoothstep(phase, 0.15, 0.36)
      * (1 - THREE.MathUtils.smoothstep(phase, 1.08, 1.34));
    const power = running ? pulse * (0.86 + 0.14 * Math.sin(41 * phase)) : 0;
    source.set(tips[Math.floor(time / 3.25) % tips.length], 13.24, 13.24, power);
    material.uniforms.time.value = time;
    sparks.visible = power > 0;
  }
  return { sparks, source, update };
}
