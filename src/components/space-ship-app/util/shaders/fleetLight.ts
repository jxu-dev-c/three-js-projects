import * as THREE from "three";
import { hullWear } from "../texture/wear";
import type { Surface } from "../tactical/stations";

const reflectedColors: Record<string, number> = {
  PRX: 0x7cbacb,
  STN: 0x93bfff,
  LNA: 0xb0b9cd,
  JOV: 0xffc798,
};

// A rough reflection of the nearby disk, evaluated in view space. Feeding
// Three's indirect BRDF preserves the authored metal/roughness and AO maps.
// Each glTF material belongs to one site. Its instances share the same body,
// but derive the light directions independently from their vertex positions.
export function lightHull(
  material: THREE.MeshStandardMaterial, body: Surface, id: string,
  drive?: { frame: THREE.Matrix4; power: THREE.IUniform<number> }
) {
  const tint = new THREE.Color(id === "JOV-01" ? 0x96cbea : reflectedColors[id.slice(0, 3)] ?? 0xffffff);
  material.emissiveIntensity = 4.1;
  material.normalScale.setScalar(1.25);
  if (material.map) material.map.anisotropy = 4;
  if (drive) material.defines = { ...material.defines, DRIVE_LIGHT: 1 };
  material.onBeforeCompile = shader => {
    if (drive) {
      shader.uniforms.uEngine = { value: drive.frame };
      shader.uniforms.uPower = drive.power;
    }
    shader.uniforms.uWear = { value: hullWear };
    shader.uniforms.uBody = { value: body.mesh.matrixWorld };
    shader.uniforms.uRadius = { value: body.radius };
    shader.uniforms.uBounce = { value: tint };
    shader.vertexShader = /* glsl */ `
      #ifdef DRIVE_LIGHT
        uniform mat4 uEngine;
        varying vec3 vToJet;
      #endif
      uniform mat4 uBody;
      varying vec3 vToBody;
    ` + shader.vertexShader.replace("#include <project_vertex>", /* glsl */ `
      #include <project_vertex>
      #ifdef DRIVE_LIGHT
        // Vector from this surface to the luminous core, in ship metres.
        vec4 source = viewMatrix * uEngine * vec4(-506.0, 0.0, 0.0, 1.0);
        vToJet = (source.xyz - mvPosition.xyz) / length(uEngine[0].xyz);
      #endif
      vToBody = (viewMatrix * uBody[3]).xyz - mvPosition.xyz;
    `);
    shader.fragmentShader = /* glsl */ `
      varying vec3 vToBody;
      #ifdef DRIVE_LIGHT
        uniform float uPower;
        varying vec3 vToJet;
      #endif
      uniform sampler2D uWear;
      uniform vec3 uBounce;
      uniform float uRadius;
    ` + shader.fragmentShader.replace("#include <map_fragment>", /* glsl */ `
      #include <map_fragment>
      #ifdef USE_MAP
        // Atlas cells are shared between LODs. Apply paint wear to structural
        // panels only, leaving the foil, solar arrays, windows and lamps intact.
        vec2 tile = vMapUv * 4.0;
        vec4 wear = texture2D(uWear, tile * vec2(1.5, 1.0));
        float panel = float(tile.y < 1.0 || (tile.y < 2.0 && tile.x < 2.0));
        float oxide = float(tile.y >= 1.0 && tile.y < 2.0 && tile.x < 1.0);
        float lum = dot(diffuseColor.rgb, vec3(0.24, 0.68, 0.08));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), oxide * 0.47);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.78, 0.82, 0.87), panel);
        diffuseColor.rgb *= 1.0 + panel * (0.17 * (wear.r - 0.5) - 0.23 * wear.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.29, 0.28, 0.26), wear.b * panel * 0.65);
      #endif
    `).replace("#include <roughnessmap_fragment>", /* glsl */ `
      #include <roughnessmap_fragment>
      #ifdef USE_MAP
        roughnessFactor = clamp(roughnessFactor + panel *
          (0.12 * (wear.g - 0.5) + 0.13 * wear.a - 0.11 * wear.b), 0.18, 1.0);
      #endif
    `).replace("#include <lights_fragment_maps>", /* glsl */ `
      #include <lights_fragment_maps>
      float size = min(1.0, uRadius / max(length(vToBody), 0.001));
      float edge = sqrt(max(0.0, 1.0 - size * size));
      vec3 down = normalize(vToBody);
      vec3 ray = reflect(-geometryViewDir, geometryNormal);
      float gloss = 1.0 - material.roughness;
      float blur = 0.047 + 0.5 * material.roughness;
      float disc = dot(ray, down);
      float planet = smoothstep(edge - blur, edge + blur, disc);
      float sky = 0.5 + 0.5 * dot(geometryNormal, -down);
      float horizon = 1.0 - smoothstep(0.0, blur, abs(disc - edge));
      vec3 fill = vec3(0.156, 0.193, 0.24);
      iblIrradiance += PI * (fill * (0.32 + 0.62 * sky)
                      + uBounce * size * size * (1.0 - sky) * 0.47);
      radiance += fill * (0.57 + sky)
                + uBounce * (0.57 * planet + 1.82 * gloss * horizon) * size;
      #ifdef DRIVE_LIGHT
        float falloff = max(0.0, 1.0 - dot(vToJet, vToJet) / 29000.0);
        vec3 jet = normalize(vToJet);
        vec3 energy = vec3(0.18, 0.53, 1.0) * uPower * falloff * falloff;
        float incidence = saturate(dot(jet, geometryNormal));
        radiance += energy * (incidence + 7.0 * pow(saturate(dot(jet, ray)), 5.0));
        iblIrradiance += energy * 10.0 * incidence;
        // Cool reflected light between the ribs, falling off across the lip.
        float liner = 1.0 - smoothstep(70.0, 86.0, length(vToJet));
        totalEmissiveRadiance += vec3(0.16, 0.46, 0.93) * liner * incidence * uPower;
      #endif
      #if NUM_DIR_LIGHTS > 0
        vec3 sun = directionalLights[0].direction;
        float eclipse = smoothstep(edge - 0.025, edge + 0.025, dot(sun, down));
        reflectedLight.directDiffuse *= 1.0 - eclipse;
        reflectedLight.directSpecular *= 1.0 - eclipse;
        // Broad solar shoulder around the sharp GGX highlight.
        float sheen = pow(saturate(dot(ray, sun)), 14.0);
        radiance += vec3(1.0, 0.82, 0.62) * sheen * gloss * (1.0 - eclipse);
      #endif
    `);
  };
}
