"""Parametric drafting helpers. Sculta builds every solid. X is forward, -Y faces the front camera."""
from contextlib import contextmanager
from math import sin, cos, pi, atan2, degrees, hypot, sqrt
from pathlib import Path
from scipy.spatial.transform import Rotation
import numpy as np
import warnings

ROOT = Path(__file__).resolve().parents[1]
# name, sRGB, roughness, metalness. Tile order is part of the UV contract.
palette = {
    'armor': ('graphite', '4b4e52', .53,.55), 'dark': ('carbon','242930',.55,.58),
    'ti': ('titanium','a09b93',.37,.80), 'white': ('ceramic','e4dacc',.50,.14),
    'orange': ('oxide','c15b2a',.53,.32), 'steel': ('alloy','777b7c',.4,.78),
    'foil': ('insulation','d6a350',.32,.83), 'hot': ('ablative','736052',.38,.8),
    'pv': ('photovoltaic','1b3457',.27,.42), 'fin': ('radiator','26282a',.46,.68),
    'glass': ('obsidian','141e29',.16,.48), 'warm': ('cabin','ad7644',.26,.35),
    'lights': ('gallery','4a3527',.33,.4), 'led': ('worklight','c1e1ec',.24,.18),
    'rail': ('safety','bd8e48',.49,.5), 'silver': ('aluminized','c4c0b7',.39,.68)
}
S=(-1,1)
X=(0,90,0)
Y=(90,0,0)
Z=(0,0,0)
def vec(x): return '('+','.join(fmt(v) for v in x)+')'
def fmt(n): return f'{n:.7f}'.rstrip('0').rstrip('.') or '0'
def rgb(m): return tuple(int(palette[m][1][i:i+2],16)/255 for i in (0,2,4))
def spin(a): return (0,0,a)
def rx(a): return (a,0,0)
def ry(a): return (0,a,0)
def ang(n,start=0): return [start+i*360/n for i in range(n)]
def rot(r): return Rotation.from_euler('xyz',r,degrees=True).as_matrix()
def start(id,scale,far):
    global lines, meta, basis, offset, unit, group, low, title
    lines=['units("m")','smooth(32)','pivot("origin")']
    meta={}; basis=np.eye(3); offset=np.zeros(3); unit=scale; low=far; group='Structure'; title=id

@contextmanager
def frame(p=Z,r=Z,name=None):
    global basis, offset, group
    old=basis,offset,group
    offset=offset+basis@p
    basis=basis@rot(r)
    group=name or group
    try: yield
    finally: basis,offset,group=old

def add(m,shape,p=Z,r=Z,tag='part',fine=False):
    if low and fine: return
    key=f'{tag}_{len(meta):04d}'
    R=basis@rot(r); pos=offset+basis@p
    with warnings.catch_warnings():
        warnings.simplefilter("ignore",UserWarning)
        angles=Rotation.from_matrix(R).as_euler('xyz',degrees=True)
    mat,color,rough,metal=palette[m]
    glow=',emissive=(0.95,0.52,0.18)' if m=='warm' else ',emissive=(0.7,0.85,1)' if m=='led' else ''
    ops=[shape]
    if abs(angles).max()>1e-6: ops.append('rot'+vec(angles))
    if abs(pos).max()>1e-6: ops.append('move'+vec(pos))
    if unit!=1: ops.append('scale'+vec([unit]*3))
    ops.extend([f'mat("{mat}",color={vec(rgb(m))},metallic={metal},roughness={rough}{glow})', f'group("{group}")'])
    lines.append(key+' = '+' | '.join(ops))
    meta[key]=(group,m,R)

def box(m,p,size,b=0,r=Z,tag='panel',fine=False):
    b=min(b,.45*min(size))
    bevel=f' | bevel(sharp,{fmt(b)})' if b and (not low or b>.18*min(size)) else ''
    add(m,'box'+vec(size)+bevel,p,r,tag,fine)

def seg(n): return n if n<=10 or not low else max(10,2*round(n/4))
def cyl(m,p,rad,h,r=Z,n=24,tag='shaft',fine=False):
    add(m,f'cyl({fmt(rad)},{fmt(h)},segs={seg(n)})',p,r,tag,fine)
def pipe(m,p,rad,inner,h,r=Z,n=32,tag='collar',fine=False):
    add(m,f'pipe({fmt(rad)},{fmt(inner)},{fmt(h)},segs={seg(n)})',p,r,tag,fine)
def lathe(m,p,profile,r=Z,n=32,tag='fairing',fine=False):
    add(m,'revolve(['+','.join(map(vec,profile))+f'],segs={seg(n)})',p,r,tag,fine)
def prism(m,points,h,p=Z,r=Z,tag='plate',fine=False):
    add(m,'extrude2d(['+','.join(map(vec,points))+f'],{fmt(-h/2)},{fmt(h/2)})',p,r,tag,fine)
def beam(m,a,b,w,h=None,tag='brace',fine=False,n=8):
    a,b=np.array(a),np.array(b)
    x,y,z=b-a
    l=np.linalg.norm(b-a); c=(a+b)*.5
    r=(0,degrees(atan2(hypot(x,y),z)),degrees(atan2(y,x)))
    if h: box(m,c,(h,w,l),0,r,tag,fine)
    else: cyl(m,c,w,l,r,n,tag,fine)
def cham(x,y,c):
    return [(-x+c,-y),(x-c,-y),(x,-y+c),(x,y-c),(x-c,y),(-x+c,y),(-x,y-c),(-x,-y+c)]
def slab(m,p,size,c,tag='module',fine=False):
    prism(m,cham(size[0]/2,size[1]/2,c),size[2],p,tag=tag,fine=fine)
def octo(m,p,rad,h,tag='barrel',fine=False):
    with frame(p,X): cyl(m,Z,rad,h,spin(22.5),8,tag,fine)
def ring8(m,p,rad,inner,h,tag='flange',fine=False):
    with frame(p,X): pipe(m,Z,rad,inner,h,spin(22.5),8,tag,fine)
def port(p,r,R,metal='ti',face='white',name=None,flush=False):
    """Pressure door with stand-off latch jaws. Entrance plane at .24R."""
    with frame(p,r,name):
        cyl('dark',Z,R,R*.24,n=32,tag='socket')
        pipe(metal,(0,0,.145*R),R*.94,R*.74,.19*R,n=40)
        pipe('steel',(0,0,.177*R),R*.71,R*.64,.10*R,n=32,fine=True)
        cyl(face,(0,0,.122*R),.63*R,.092*R,n=32,tag='hatch')
        box('steel',(.27*R,0,.18*R),(.54*R,.063*R,.037*R),fine=True)
        dz=-.028 if flush else 0
        for a in ang(8):
            with frame(r=spin(a)):
                box('armor',(0,R*.87,R*(.185+dz)),(.135*R,.32*R,.116*R),.022*R,tag='latch',fine=True)
                box('rail',(0,R*.91,R*(.248+dz)),(.081*R,.08*R,.02*R),fine=True)

def grille(p,size,r=Z,rows=7):
    w,d,h=size
    with frame(p,r):
        box('steel',Z,(w,d,h),.07*min(w,d),tag='frame')
        box('fin',(0,0,.46*h),(.935*w,.92*d,h*.43),.08*h,tag='sink')
        for i in range(rows):
            box('dark',(0,(i-(rows-1)*.5)*.86*d/rows,.71*h),(.94*w,.28*d/rows,h*.12),fine=True,tag='louver')

def rail(a,b,h,w=.035,posts=4):
    a,b=np.array(a),np.array(b)
    for z in (h,.47*h):
        beam('rail',a+(0,0,z),b+(0,0,z),w,fine=True)
    for u in np.linspace(0,1,posts):
        p=a+(b-a)*u
        beam('rail',p,p+(0,0,h),w,fine=True)
def stair(x,y,height,run,width,N):
    for i in range(N):
        z=i*height/N
        box('steel',(x,y-run+i*run/N,z+.055),(width,run/N+.018,.11),.018,tag='tread')
        box('rail',(x,y-run+(i-.49)*run/N,z+.095),(width,.04,.05),fine=True)
    for s in S:
        a=(x+s*.48*width,y-run,0); b=(a[0],y,height)
        beam('armor',np.array(a)+[0,0,.08],b,.105,.11)
        rail(a,b,.92,.032,4)
