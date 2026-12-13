// Standalone GLBs for DCC interchange, and meshopt glTFs pointing to one shared texture set.
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, tangents, weld, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { generateTangents } from 'mikktspace'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root=fileURLToPath(new URL('../',import.meta.url))
const cache=resolve(process.argv[2])
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder
})
const textures=['hull.jpg','orm.jpg','normal.jpg','emission.png']
const ids=process.argv.slice(3)
const keys=readdirSync(cache).filter(x=>x.endsWith('.vertices')).map(x=>x.split('.')[0])
for(const key of keys) {
  const {id,far,groups,solids}=JSON.parse(readFileSync(resolve(cache,key+'.json')))
  if(ids.length&&!ids.includes(id))continue
  const doc=new Document(), scene=doc.createScene(id), buffer=doc.createBuffer()
  doc.getRoot().getAsset().generator='Cosmodyn / Sculta 0.4.6'
  doc.getRoot().setDefaultScene(scene)
  scene.setExtras({id,units:'m',solids,lod:far?1:0})
  const maps=textures.map(name=>doc.createTexture(name.split('.')[0])
    .setImage(readFileSync(resolve(root,'web/textures',name)))
    .setMimeType(name.endsWith('png')?'image/png':'image/jpeg').setURI('textures/'+name))
  const mat=doc.createMaterial('Cosmodyn').setBaseColorTexture(maps[0])
    .setMetallicRoughnessTexture(maps[1]).setOcclusionTexture(maps[1])
    .setNormalTexture(maps[2]).setEmissiveTexture(maps[3]).setEmissiveFactor([1,1,1])
  let uv1
  if (!far) {
    const name=id+'-light.jpg'
    const ao=doc.createTexture('inspection').setURI('textures/'+name)
      .setMimeType('image/jpeg').setImage(readFileSync(resolve(cache,name)))
    mat.setOcclusionTexture(ao)
    mat.getOcclusionTextureInfo().setTexCoord(1)
    const bytes=readFileSync(resolve(cache,id+'.uv1'))
    uv1=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  }
  const data=readFileSync(resolve(cache,key+'.vertices'))
  const src=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4)
  let offset=0
  for(const {name,vertices,parts} of groups){
    const pos=new Float32Array(vertices*3),norm=new Float32Array(vertices*3)
    const uv=new Float32Array(vertices*2),colors=new Uint8Array(vertices*4)
    for(let i=0;i<vertices;i++,offset+=9) {
      pos.set(src.subarray(offset,offset+3),i*3)
      if(name.startsWith('Wing_')) pos[i*3+1]+=.312
      norm.set(src.subarray(offset+3,offset+6),i*3)
      uv.set(src.subarray(offset+6,offset+8),i*2)
      const v=Math.round(src[offset+8]*255)
      colors.set([v,v,v,255],i*4)
    }
    const attr=(bytes,type)=>doc.createAccessor().setType(type).setArray(bytes).setBuffer(buffer)
    const prim=doc.createPrimitive().setMaterial(mat).setAttribute('POSITION',attr(pos,'VEC3'))
      .setAttribute('NORMAL',attr(norm,'VEC3')).setAttribute('TEXCOORD_0',attr(uv,'VEC2'))
      .setAttribute('COLOR_0',attr(colors,'VEC4').setNormalized(true))
    if (uv1) {
      const end=offset/9*2
      prim.setAttribute('TEXCOORD_1',attr(uv1.slice(end-vertices*2,end),'VEC2'))
    }
    const node=doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras({parts})
    if(name.startsWith('Wing_'))node.setTranslation([0,-.312,0])
    scene.addChild(node)
  }
  await doc.transform(tangents({generateTangents}),weld())
  if(!far){
    await doc.transform(reorder({encoder:MeshoptEncoder,target:'performance'}))
    await io.write(resolve(root,'models',id+'.glb'),doc)
  }
  await doc.transform(meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16,quantizeTexcoord:14}))
  const {json,resources}=await io.writeJSON(doc,{basename:key})
  // Three.js loads every LOD from the same relative texture URLs.
  writeFileSync(resolve(root,'web',key+'.gltf'),JSON.stringify(json,null,2)+'\n')
  for(const [name,bytes] of Object.entries(resources)){
    if(name.endsWith('.bin') || name.endsWith('-light.jpg')) writeFileSync(resolve(root,'web',name),bytes)
    else if(!readFileSync(resolve(root,'web',name)).equals(bytes))throw Error(name)
  }
  console.log(key,groups.map(g=>g.vertices/3).reduce((a,b)=>a+b),'triangles')
}
