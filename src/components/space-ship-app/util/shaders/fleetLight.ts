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
  drive?: { frame: THREE.Matrix4; power: THREE.IUniform<number> },
  arc?: { frame: THREE.Matrix4; source: THREE.Vector4 }
) {
  const tint = new THREE.Color(id === "JOV-01" ? 0x96cbea : reflectedColors[id.slice(0, 3)] ?? 0xffffff);
  const parentMaterial = (body.mesh as THREE.Mesh).material;
  const albedo = parentMaterial instanceof THREE.ShaderMaterial
    ? parentMaterial.uniforms.uBase?.value : parentMaterial instanceof THREE.MeshStandardMaterial
    ? parentMaterial.map : null;
  const inspection = material.aoMap?.channel === 1;
  if (inspection) {
    material.defines = { ...material.defines, INSPECTION: 1 };
    if (albedo) material.defines.REFLECT_BODY = 1;
    material.aoMap!.anisotropy = 2;
    if (material.normalMap) material.normalMap.anisotropy = 2;
    if (material.emissiveMap) material.emissiveMap.anisotropy = 2;
  }
  material.emissiveIntensity = 4.1;
  material.normalScale.setScalar(1.25);
  if (material.map) material.map.anisotropy = 4;
  if (drive) material.defines = { ...material.defines, DRIVE_LIGHT: 1 };
  if (arc) material.defines = { ...material.defines, YARD_ARC: 1 };
  material.onBeforeCompile = shader => {
    if (arc) {
      shader.uniforms.uYard = { value: arc.frame };
      shader.uniforms.uArc = { value: arc.source };
    }
    if (drive) {
      shader.uniforms.uEngine = { value: drive.frame };
      shader.uniforms.uPower = drive.power;
    }
    if (inspection && albedo) {
      shader.uniforms.uAlbedo = { value: albedo };
      shader.uniforms.uLatitude = { value: id === "JOV-02" ? -1 : 1 };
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
      #ifdef YARD_ARC
        uniform mat4 uYard;
        uniform vec4 uArc;
        varying vec3 vToArc;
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
      #ifdef YARD_ARC
        vec4 torch = viewMatrix * uYard * vec4(uArc.xyz, 1.0);
        vToArc = (torch.xyz - mvPosition.xyz) / length(uYard[0].xyz);
      #endif
      vToBody = (viewMatrix * uBody[3]).xyz - mvPosition.xyz;
    `);
    shader.fragmentShader = /* glsl */ `
      varying vec3 vToBody;
      #ifdef DRIVE_LIGHT
        uniform float uPower;
        varying vec3 vToJet;
      #endif
      #ifdef YARD_ARC
        uniform vec4 uArc;
        varying vec3 vToArc;
      #endif
      uniform sampler2D uWear;
      uniform vec3 uBounce;
      uniform float uRadius;
      #ifdef REFLECT_BODY
        uniform sampler2D uAlbedo;
        uniform mat4 uBody;
        uniform float uLatitude;
      #endif
    ` + shader.fragmentShader.replace("#include <color_fragment>", /* glsl */ `
      #ifdef INSPECTION
        // R is ray-traced visibility. G and B are square-root encoded
        // irradiance from floodlights and occupied cabins, respectively.
        vec3 baked = texture2D(aoMap, vAoMapUv).rgb;
        float plate = float(vAoMapUv.y < 0.12 && vAoMapUv.x < 0.5);
        float ink = plate * baked.b;
        vec2 spill = baked.gb * baked.gb * (1.0 - plate);
        vec2 tile = vMapUv * 4.0;
        float cell = floor(tile.x) + floor(tile.y) * 4.0;
        float panel = float(cell < 6.0 || cell > 13.0);
        float metal = float(cell == 2.0 || cell == 5.0 || cell == 15.0);
        float glass = float(cell >= 10.0 && cell <= 12.0);
        float arrayCell = float(cell == 8.0);
        vec4 wear = texture2D(uWear, tile * vec2(2.0, 1.0));
        float chips = wear.b * panel;
        diffuseColor.rgb *= 1.0 - 0.38 * panel * wear.a;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.43, 0.39), chips);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.83, 0.74), ink);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.54, 0.71, 0.93), glass);
      #else
        #include <color_fragment>
      #endif
    `).replace("#include <roughnessmap_fragment>", /* glsl */ `
      #include <roughnessmap_fragment>
      #ifdef INSPECTION
        roughnessFactor = clamp(roughnessFactor - 0.091 * metal - 0.092 * glass
          - 0.062 * arrayCell + 0.14 * panel * wear.a - 0.13 * chips + 0.17 * ink, 0.135, 0.94);
      #endif
    `).replace("#include <metalnessmap_fragment>", /* glsl */ `
      #ifdef INSPECTION
        // ORM occupies one texture and one UV set. Reuse the same sample.
        float metalnessFactor = mix(texelRoughness.b, 0.91, chips) * (1.0 - ink);
        metalnessFactor = mix(metalnessFactor, 0.08, glass);
      #else
        #include <metalnessmap_fragment>
      #endif
    `).replace("#include <normal_fragment_maps>", /* glsl */ `
      #include <normal_fragment_maps>
      #ifdef INSPECTION
        // Add milling relief before the physical BRDF; broaden undersampled
        // highlights to avoid flashing as thin metal edges turn in sunlight.
        vec2 slope = (wear.rg - 0.5) * panel * (0.24 + 0.22 * metal);
        normal = normalize(normal + tbn * vec3(slope, 0.0));
        vec3 dx = dFdx(normal), dy = dFdy(normal);
        roughnessFactor = sqrt(roughnessFactor * roughnessFactor +
          min(0.094, 0.24 * (dot(dx, dx) + dot(dy, dy))));
      #endif
    `).replace("#include <emissivemap_fragment>", /* glsl */ `
      #include <emissivemap_fragment>
      #ifdef INSPECTION
        // Do not bleed light across atlas cells at coarse mip levels.
        totalEmissiveRadiance *= float(cell >= 11.0 && cell <= 13.0);
        totalEmissiveRadiance *= mix(1.0, 0.78, glass);
      #endif
    `).replace("#include <lights_fragment_maps>", /* glsl */ `
      #include <lights_fragment_maps>
      float size = min(1.0, uRadius / max(length(vToBody), 0.001));
      float edge = sqrt(max(0.0, 1.0 - size * size));
      vec3 down = normalize(vToBody);
      vec3 ray = reflect(-geometryViewDir, geometryNormal);
      float gloss = 1.0 - material.roughness;
      float blur = 0.024 + 0.78 * material.roughness * material.roughness;
      float disc = dot(ray, down);
      float planet = smoothstep(edge - blur, edge + blur, disc);
      float sky = 0.5 + 0.5 * dot(geometryNormal, -down);
      float horizon = 1.0 - smoothstep(0.0, blur, abs(disc - edge));
      vec3 fill = vec3(0.186, 0.226, 0.277);
      vec3 surface = uBounce;
      #ifdef REFLECT_BODY
        // Intersect the reflected ray with the actual parent sphere. Use a
        // roughness-filtered mip of its existing albedo instead of a cubemap
        // render per ship. Transform the hit back into the rotating body's UVs.
        float travel = disc - sqrt(max(0.0, disc * disc - edge * edge));
        vec3 hit = normalize(ray * max(travel, 0.0) - down);
        vec3 local = normalize(hit * mat3(viewMatrix * uBody));
        vec2 uv = vec2(atan(local.z, -local.x) / (2.0 * PI),
                       asin(clamp(local.y, -1.0, 1.0)) * uLatitude / PI + 0.5);
        vec3 ground = textureLod(uAlbedo, vec2(fract(uv.x), uv.y), 1.4 + 8.0 * material.roughness).rgb;
        float daylight = 0.35;
        #if NUM_DIR_LIGHTS > 0
          daylight += 1.2 * saturate(dot(hit, directionalLights[0].direction));
        #endif
        surface = 0.48 * uBounce + ground * daylight * 2.3;
      #endif
      iblIrradiance += PI * (fill * (0.34 + 0.64 * sky)
                      + uBounce * size * size * (1.0 - sky) * 0.53);
      radiance += fill * (0.42 + 0.71 * sky)
                + (surface * planet + uBounce * 2.13 * gloss * horizon) * size;
      #ifdef INSPECTION
        vec3 work = spill.x * vec3(0.9, 1.33, 1.8) + spill.y * vec3(0.34, 0.16, 0.062);
        iblIrradiance += PI * work;
        radiance += work * (0.54 + 0.6 * gloss);
        float facing = saturate(dot(geometryNormal, geometryViewDir));
        // Blue-violet anti-reflection coating shifts towards cyan at grazing angles.
        vec3 coating = mix(vec3(0.13, 0.49, 0.67), vec3(0.21, 0.17, 0.53), facing);
        radiance += 1.9 * arrayCell * coating * pow(1.0 - facing, 2.0);
        radiance += glass * (0.17 + horizon) * uBounce;
      #endif
      #ifdef YARD_ARC
        vec3 toward = normalize(vToArc);
        float range2 = dot(vToArc, vToArc);
        float intensity = uArc.w * saturate(1.0 - range2 / 180.0) / (1.0 + range2);
        vec3 arc = vec3(4.0, 9.0, 18.0) * intensity;
        iblIrradiance += arc * saturate(dot(toward, geometryNormal));
        radiance += arc * pow(saturate(dot(ray, toward)), 6.0);
      #endif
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
    `).replace("#include <aomap_fragment>", /* glsl */ `
      #ifdef INSPECTION
        // Vertex AO covers small pieces without a chart. The ray-traced
        // occlusion should only attenuate indirect light, never sun or LEDs.
        float cavity = texelRoughness.r * min(baked.r, vColor.r);
        reflectedLight.indirectDiffuse *= cavity;
        reflectedLight.indirectSpecular *= mix(cavity * cavity, cavity, gloss);
      #else
        #include <aomap_fragment>
      #endif
    `);
  };
}
