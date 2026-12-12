// Dependency-free beyond the project's existing Three.js. The URL must point to web/.
import { LoadingManager, Texture, ImageBitmapLoader, TextureLoader } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export const fleetIDs = [
  'PRX-01','STN-01','STN-02','STN-03','STN-03A',
  'LNA-01','LNA-02','LNA-02A','LNA-03','JOV-01','JOV-02'
]
export const berths = [-31.8,31.8].flatMap(x => [-18.015,18.015].map(z => [x,5.02,z]))

// Use scene-local metres. The shuttle's docking axis is 21 cm below the hull axis.
export function dock(shuttle, index = 0) {
  if (!berths[index]) throw new RangeError('Unknown Tianmen berth')
  const [x,y,z] = berths[index]
  shuttle.rotation.set(0,0,-Math.PI/2)
  shuttle.position.set(x+.21,y+12.642,z)
  return shuttle
}

export function createFleet(base, resolveURL) {
  const path = String(base).replace(/\/?$/, '/')
  const manager = new LoadingManager()
  if (resolveURL) manager.setURLModifier(resolveURL)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  const images = new Map(), models = new Map()
  const bitmap = typeof createImageBitmap !== 'undefined'
  const imageLoader = bitmap
    ? new ImageBitmapLoader(manager).setOptions({colorSpaceConversion:'none',premultiplyAlpha:'none'})
    : new TextureLoader(manager)
  manager.addHandler(/\.(jpg|png)$/, {
    load(url, onLoad, _, onError) {
      if (!images.has(url)) images.set(url, imageLoader.loadAsync(url).then(img => {
        const texture = bitmap ? new Texture(img) : img
        texture.flipY = false
        texture.needsUpdate = true
        return texture
      }).catch(err => { images.delete(url); throw err }))
      images.get(url).then(onLoad, onError)
    }
  })
  async function load(id, low = false) {
    if (!fleetIDs.includes(id)) throw new RangeError('Unknown Cosmodyn asset')
    const key = id + (low ? '-low' : '')
    if (!models.has(key)) models.set(key, loader.loadAsync(path+key+'.gltf').then(({scene}) => {
      scene.traverse(obj => {
        if (obj.isMesh && (!obj.material.map || !obj.material.normalMap ||
            !obj.material.metalnessMap || !obj.material.emissiveMap)) {
          throw Error('Missing Cosmodyn texture for '+key)
        }
      })
      return scene
    }).catch(err => { models.delete(key); throw err }))
    return (await models.get(key)).clone()
  }
  // Call once, after detaching every clone from the scene.
  async function dispose() {
    const pending=[...models.values()]
    models.clear()
    for (const item of await Promise.allSettled(pending)) {
      item.value?.traverse(obj => {
        if (obj.isMesh) { obj.geometry.dispose(); obj.material.dispose() }
      })
    }
    for (const item of await Promise.allSettled(images.values())) {
      item.value?.dispose()
      item.value?.image.close?.()
    }
    images.clear()
  }
  return {load,dispose}
}
