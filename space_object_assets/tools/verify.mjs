// Run in Node 22. Only the browser filesystem / bitmap interfaces are adapted.
import { readFile,writeFile,stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL,fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { validateBytes } from 'gltf-validator'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Box3,Vector3,REVISION } from 'three'
import { fleetIDs,createFleet,dock,berths } from '../web/fleet.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const fetch0=globalThis.fetch
globalThis.self=globalThis
globalThis.ProgressEvent=class ProgressEvent{constructor(type,args){Object.assign(this,{type},args)}}
globalThis.fetch=async (url,opts)=>{
  const str=url.url||String(url)
  if(str.startsWith('file:'))return new Response(await readFile(new URL(str)),{status:200})
  return fetch0(url,opts)
}
globalThis.createImageBitmap=async blob=>{
  const {data,info}=await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject:true})
  return {width:info.width,height:info.height,data}
}
const loader=new GLTFLoader()
const fleet=createFleet(pathToFileURL(resolve(root,'web')))
const maps=new Set()
const data={three:REVISION,assets:{}}
function measure(scene,web){
  let triangles=0,meshes=0
  const bounds=new Box3().setFromObject(scene,true)
  const extent=bounds.getSize(new Vector3()).toArray()
  assert(extent.every(v=>Number.isFinite(v)&&v>0))
  scene.traverse(o=>{
    if (!o.isMesh)return
    meshes++
    for(const name of ['map','normalMap','aoMap','roughnessMap','metalnessMap','emissiveMap']){
      const tex=o.material[name]
      if(name==='aoMap' && scene.userData.lod===0) {
        assert.equal(tex.channel,1)
        assert.ok([1024,1536].includes(tex.image.width))
        assert.equal(o.geometry.attributes.uv1.count,o.geometry.attributes.position.count)
      } else assert.equal(tex.image.width,name==='emissiveMap'?1024:2048)
      if(web)maps.add(tex)
    }
    const geo=o.geometry, count=geo.attributes.position.count
    for(const name of ['position','normal','uv','color','tangent']){
      const attr=geo.attributes[name]
      assert.equal(attr.count,count)
      for(let i=0;i<count;i++)for(let j=0;j<attr.itemSize;j++)assert(Number.isFinite(attr.getComponent(i,j)),name)
    }
    assert(geo.index.array.every(i=>i<count))
    triangles+=geo.index.count/3
  })
  assert(triangles>0 && meshes<=3)
  return {triangles,meshes,dimensions:extent.map(v=>+v.toFixed(4))}
}
for(const id of fleetIDs) {
  const bytes=await readFile(resolve(root,'models',id+'.glb'))
  const {issues}=await validateBytes(bytes,{maxIssues:10})
  if(issues.numErrors||issues.numWarnings) console.warn(id,issues.numErrors,issues.numWarnings,issues.messages.slice(0,2))
  assert.equal(issues.numErrors,0)
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  const source=measure(scene,false)
  const result={solids:scene.userData.solids,glbBytes:bytes.length,validator:{errors:issues.numErrors,warnings:issues.numWarnings},...source}
  for(const low of [false,true]){
    const key=id+(low?'-low':'')
    const gltf=await fleet.load(id,low)
    const metric=measure(gltf,true)
    const size=await Promise.all(['bin','gltf'].map(ext=>stat(resolve(root,'web',key+'.'+ext))))
    result[low?'far':'near']={...metric,bytes:size[0].size+size[1].size}
    metric.dimensions.forEach((v,i)=>assert(Math.abs(v-source.dimensions[i])<Math.max(...source.dimensions)*(low?.025:.0002),[id,key,i,v,source.dimensions]))
    if(!low)assert.equal(metric.triangles,source.triangles)
    else assert(metric.triangles<source.triangles*.75)
    if(id==='PRX-01')for(const name of ['Habitat_A','Habitat_B']){
      const hub=gltf.getObjectByName(name)
      assert(Math.hypot(hub.position.y,hub.position.z)<.001)
      hub.rotation.x=.37
    }
    if(id==='STN-02'){
      const ring=gltf.getObjectByName('Habitat')
      assert(Math.hypot(ring.position.x,ring.position.z)<.001)
      ring.rotation.y=.52
      assert.equal(gltf.getObjectByName('DockingTower').rotation.y,0)
    }
    if(id==='LNA-02A')berths.forEach((p,i)=>{
      const tip=dock(gltf,i).localToWorld(new Vector3(12.642,-.21,0))
      assert(tip.distanceTo(new Vector3(...p))<1e-5)
    })
  }
  if(['LNA-01','JOV-02'].includes(id)) {
    const instances=await Promise.all([0,1,2].map(()=>fleet.load(id)))
    assert.equal(new Set(instances).size,3)
    const geo=new Set()
    for(const o of instances)o.traverse(n=>{if(n.isMesh)geo.add(n.geometry)})
    assert.equal(geo.size,result.meshes)
  }
  data.assets[id]=result
  console.log(id,source.triangles,result.far.triangles,source.meshes,source.dimensions)
}
assert.equal(maps.size,4+fleetIDs.length)
data.sharedTextureBytes=(await Promise.all(['hull.jpg','orm.jpg','normal.jpg','emission.png'].map(f=>stat(resolve(root,'web/textures',f))))).reduce((sum,f)=>sum+f.size,0)
await fleet.dispose()
await writeFile(resolve(root,'review/metrics.json'),JSON.stringify(data,null,2)+'\n')
