import * as THREE from "three";

// Leave the sphere, the fitted feet and Three's shadow receiver in agreement.
// A second scale of surface detail keeps the ground sharp at inspection range.
export function moonMaterial(map: THREE.Texture, normalMap?: THREE.Texture) {
  const ice = !normalMap;
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  if (normalMap) {
    normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  } else {
    // The extreme south of the USGS mosaic has no data.
    map.repeat.y = 0.93;
    map.offset.y = 0.07;
  }
  const material = new THREE.MeshStandardMaterial({
    map,
    normalMap: normalMap ?? null,
    normalScale: new THREE.Vector2(1.18, 1.18),
    roughness: ice ? 0.58 : 0.97,
    metalness: 0,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", /* glsl */ `
        #include <map_fragment>
        vec2 fineUv = vec2(9.0 * vMapUv.x, 0.49 + 0.33 * sin(32.0 * vMapUv.y));
        float fines = texture2D(map, fineUv).r;
        diffuseColor.rgb *= 0.84 + 0.51 * fines;
        #ifdef USE_NORMALMAP
          diffuseColor.rgb *= vec3(0.64, 0.65, 0.68);
        #else
          // Icy ridges and darker mineral-stained fractures.
          float ice = smoothstep(0.18, 0.48, diffuseColor.r);
          diffuseColor.rgb *= mix(vec3(0.84, 0.49, 0.29), vec3(0.73, 0.91, 1.02), ice);
        #endif
      `)
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        #include <normal_fragment_maps>
        #ifdef USE_NORMALMAP
          vec2 dust = texture2D(normalMap, vMapUv * 11.0).rg - 0.5;
          normal = normalize(normal + tbn * vec3(dust * 0.68, 0.0));
        #endif
      `)
      .replace("#include <lights_fragment_end>", /* glsl */ `
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float sun = dot(nonPerturbedNormal, directionalLights[0].direction);
          // Cut off stray normal-map highlights below the local horizon.
          float horizon = smoothstep(-0.075, 0.065, sun);
          reflectedLight.directDiffuse *= horizon;
          reflectedLight.directSpecular *= horizon;
        #endif
        // Indirect light from the parent planet survives cast shadows.
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.021, 0.037, 0.063);
      `);
  };
  return material;
}
