"""Read Sculta scene transforms, assign part-local UVs and bake ray traced vertex occlusion."""
import json, struct, re
from collections import defaultdict
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import parts as P

def collect(path):
    with path.open('rb') as f:
        f.seek(12)
        size,kind=struct.unpack('<II',f.read(8))
        gltf=json.loads(f.read(size))
        f.read(8)
        data=f.read()
    def read(i):
        acc=gltf['accessors'][i]; view=gltf['bufferViews'][acc['bufferView']]
        dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[acc['componentType']]
        return np.frombuffer(data,dtype,offset=view.get('byteOffset',0)+acc.get('byteOffset',0),count=acc['count']*(3 if acc['type']=='VEC3' else 1))
    boxes={k:np.fromstring(a+','+b,sep=',').reshape(2,3) for k,a,b in re.findall(r'^- (\w+): .*?bbox=\[(.*?)\]\.\.\[(.*?)\]',path.with_suffix('.log').read_text(),re.M)}
    for node in gltf['nodes']:
        if 'mesh' not in node: continue
        name=node['name']
        prim=gltf['meshes'][node['mesh']]['primitives'][0]
        idx=read(prim['indices']).reshape(-1,3)
        a=prim['attributes']; R=Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()
        scale=np.asarray(node.get('scale',[1,1,1]))
        pos=(read(a['POSITION']).reshape(-1,3)*scale)@R.T+node.get('translation',[0,0,0])
        normal=(read(a['NORMAL']).reshape(-1,3)/scale)@R.T
        normal/=np.linalg.norm(normal,axis=1)[:,None]
        # Compare instantiated geometry to Sculta's independent Z-up dimensions.
        zup=pos[:,[0,2,1]]*[1,-1,1]
        actual=np.stack([zup.min(0),zup.max(0)])
        assert np.allclose(boxes[name],actual,atol=.006), (name,boxes[name],actual)
        group,m,axes=P.meta[name]
        yield name,group,m,pos[idx],normal[idx],(zup@axes)[idx]

def project(p,m):
    # Independent hard-surface UV islands projected in each part's local frame.
    f=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
    major=np.argmax(abs(f),axis=1)
    ext=np.ptp(p,axis=(0,1))
    coord=(p-p.min((0,1)))/np.maximum(ext,1e-8)
    uv=np.zeros((*p.shape[:2],2))
    for k in range(3):
        sel=major==k
        if not sel.any(): continue
        u,v=[x for x in range(3) if x!=k]
        if m not in ['fin','pv','hot'] and ext[v]>ext[u]*1.01: u,v=v,u
        uv[sel,:,0]=coord[sel,:,u]
        uv[sel,:,1]=1-coord[sel,:,v]
        flip=sel & (f[:,k]*(-1 if (v-u)%3==2 else 1)<0)
        uv[flip,:,0]=1-uv[flip,:,0]
        if m in ('ti','armor','steel','white','silver','dark','orange','rail') and ext[u]>ext[v]*3.2:
            uv[sel,:,1]=.486+(uv[sel,:,1]-.5)*max(.075,ext[v]*1.33/ext[u])
    y,x=divmod(list(P.palette).index(m),4)
    return (uv*.946+.027+[x,y])*.25

def occlusion(pos,normal,far):
    # One hemisphere per independent shading vertex. Short rays prevent large-scale
    # shadows from being locked onto the moving drums or rotating observatory.
    scene=EmbreeScene()
    geo=TriangleMesh(scene,np.ascontiguousarray(pos.reshape(-1,3,3),'f'))
    radius=max(np.ptp(pos,axis=0))*.052
    start=np.ascontiguousarray(pos+normal*radius*.0006,'f')
    samples=20 if far else 48
    hit=np.zeros(len(pos)); weight=hit.copy()
    for i in range(samples):
        z=(i+.5)/samples
        a=2.39996323*i; r=np.sqrt(1-z*z)
        d=np.array([r*np.cos(a),r*np.sin(a),z])
        dot=(normal*d).sum(axis=1)
        direction=np.ascontiguousarray(np.where((dot<0)[:,None],-d,d),'f')
        dist=scene.run(start,direction,query='DISTANCE')
        hit+=np.maximum(1-dist/radius,0)*abs(dot)
        weight+=abs(dot)
    return np.clip(1-.74*hit/weight,.28,1)

def bake(path,id,far,cache):
    groups=defaultdict(list)
    solids=list(collect(path))
    if not far:
        from irradiance import bake_surfaces
        bake_surfaces(id, solids, cache)
    for i,(name,g,m,pos,normal,local) in enumerate(solids):
        if not far and name.startswith('reflector_'):
            m='steel'
        uv=project(local,m)
        if not far and m in ('ti','armor','orange','silver','white','dark','steel','rail'):
            # Small clamps and narrow ribs sample a patch of the parent
            # finish. A complete service hatch on every bolt breaks scale.
            y,x=divmod(list(P.palette).index(m),4)
            tile=np.array([x,y])
            extent=np.sort(np.ptp(local,axis=(0,1)))
            width=extent[-1]/P.unit
            size=np.clip(width/6,.062,.97)
            if name.startswith(('registry_', 'antenna_', 'reflector_', 'stud_', 'shaft_')):
                size=.113
            sub=uv*4-tile
            if i%3==1: sub=1-sub
            start=np.array([i*.61803399%1,i*.41421356%1])*(1-size)
            uv=(tile+.024+.952*(start+size*sub))*.25
        if not far and m=='lights':
            # Long cabin ribbons need fewer rows than a floor-to-ceiling facade.
            t=uv*4-[0,3]
            if name.startswith(('windows_', 'cabins_', 'gallery_', 'concourse_')):
                t[:,:,1]=((i%4)+t[:,:,1])*.25
            if i%2: t[:,:,0]=1-t[:,:,0]
            uv=(t+[0,3])*.25
        groups[g].append(np.concatenate([pos,normal,uv],axis=2).reshape(-1,8))
    positions=np.concatenate([a[:,:3] for group in groups.values() for a in group]).astype('f')
    normals=np.concatenate([a[:,3:6] for group in groups.values() for a in group]).astype('f')
    assert np.all(np.isfinite(normals))
    shade=occlusion(positions,normals,far)
    arrays=[]; info=[]; cursor=0
    for g,parts in groups.items():
        arr=np.concatenate(parts)
        count=len(arr)
        c=shade[cursor:cursor+count]
        cursor+=count
        values=np.column_stack([arr,c])
        arrays.append(values.astype('<f4'))
        info.append(dict(name=g,vertices=count,parts=len(parts)))
    key=path.stem
    np.concatenate(arrays).tofile(cache/(key+'.vertices'))
    (cache/(key+'.json')).write_text(json.dumps(dict(id=id,far=far,groups=info,solids=len(P.meta))))
