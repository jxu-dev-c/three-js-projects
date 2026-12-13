"""Both visiting vehicles and the facilities built around them."""
import parts as P
from parts import *

def transport():
    cyl('steel',(-3,0,0),.62,40,X,16,'keel')
    for x in np.linspace(-17.5,15.5,6):
        ring8('ti',(x,0,0),4.18,3.52,1.18,'rib')
        for s in S:
            ring8('silver',(x+s*.51,0,0),4.24,3.45,.14,'lip',True)
            cyl('dark',(x+s*.7,0,0),.79,.24,X,16,fine=True)
        octo('ti',(x,0,0),.95,1.12)
        for a in ang(4,0):
            with frame((x,0,0),rx(a)):
                beam('steel',(0,0,.7),(0,0,3.58),.23,.32,'web')
                box('armor',(0,0,3.42),(.89,.74,.56),.08,fine=True)
                box('white',(0,0,3.86),(.9,1.14,.13),.035,fine=True)
    for a in ang(4,45):
        with frame(r=rx(a)):
            box('ti',(-2.7,0,3.54),(42.55,.29,.36),.055,tag='stringer')
            for x in np.linspace(-22,17,14):
                box('steel',(x,0,3.53),(.22,.46,.5),.03,fine=True)
            for s in S:
                beam('silver',(-23.8,s*.26,3.58),(18.3,s*.26,3.58),.06,fine=True)
    for s in S:
        for z in (-1,1):
            y=s*3.5
            for h in (1,1.42):
                beam('steel',(-17.6,y,z*h),(18,y,z*h),.065)
            for i in range(15):
                a=-17.6+i*2.37
                beam('ti',(a,y,z*(1 if i%2 else 1.42)),(a+2.37,y,z*(1.42 if i%2 else 1)),.052,fine=True)
        for y in (1.21,1.4):
            for i in range(5):
                x=-17.5+i*6.6
                q=[(x,s*y,-3.68),(x+1.3,s*y,-3.95),(x+5.3,s*y,-3.95),(x+6.6,s*y,-3.68)]
                for a,b in zip(q,q[1:]): beam('orange',a,b,.105,tag='umbilical')
                for j in [1.7,4.9]: box('armor',(x+j,s*1.3,-3.93),(.21,.49,.35),.04,fine=True)
        beam('ti',(-18,s*1.22,3.57),(18,s*1.22,3.57),.096)
    for i in range(5):
        x=-14.2+i*6.6
        box('white',(x+.7,0,3.64),(3.9,2.62,.28),.085,tag='dorsal')
        cyl('ti',(x,0,0),.715,3.8,X,16,fine=True)
    with frame((17.7,0,0),X):
        cyl('armor',Z,3.66,.77,spin(22.5),8)
        lathe('white',Z,[(3.72,.21),(3.76,.61),(2.98,2.39),(1.51,5.5),(1.3,5.68)],spin(22.5),8,'bow')
        for z,r in ((.68,3.76),(2.41,3.0),(5.43,1.59)):
            cyl('ti',(0,0,z),r,.066,spin(22.5),8,fine=True)
        cyl('silver',(0,0,5.81),1.28,.31,spin(22.5),8)

def yard():
    # Twin deep flanges connected by cross webs form one open lattice bed.
    for s in S:
        y=7.1*s
        for z in (-6,-9.35):
            box('armor',(0,y,z),(60,2.12,.69),.18,tag='keel')
            box('steel',(0,y+s*1.04,z),(58,.15,.16),fine=True)
        for i in range(16):
            x=-29+i*3.625
            z1,z2=((-6.13,-9.21) if i%2 else (-9.21,-6.13))
            beam('armor',(x,y,z1),(x+3.625,y,z2),1.26,.6)
            if i%3!=0:
                box(['steel','armor','orange'][i%3],(x+1.6,y,-7.15),(2.69,1.92,1.45),.12,tag='freight')
                for j in S: box('dark',(x+1.6+j*.96,y,-7.15),(.13,1.99,1.51),fine=True)
        for i in range(8):
            x=-29+i*7.25
            rail((x,y+s*.91,-5.7),(x+7.25,y+s*.91,-5.7),.58,.036)
        for i in range(5):
            x=-29+i*11.6
            beam('steel',(x,6*s,-6.45),(x+11.6,-6*s,-6.45),.55,.4)
        for x in (-29,29):
            box('armor',(x,y,-7.64),(2.67,2.58,3.94),.37)
    for x in [-29,-19,-6.33,6.33,19,29]:
        box('armor',(x,0,-7.55),(1.98,15.8,3.83),.29,tag='sill')
        box('steel',(x,0,-5.55),(1.4,12,.41),.1)
    for i,x in enumerate([-19,-6.33,6.33,19]):
        for s in S:
            with frame((x,0,0),spin(180 if s>0 else 0)):
                box('armor',(0,-7.22,.12),(2.25,2.17,13.3),.37,tag='tower')
                box('dark',(0,-6.18,.6),(1.41,.65,11.8),.12)
                for z in (-4.5,3.9):
                    box('ti',(0,-7.24,z),(2.41,2.41,1.69),.19,tag='clasp')
                for j in S:
                    box('steel',(j*.81,-6,.23),(.18,.28,12),fine=True)
                    box('dark',(j*.95,-8.16,.21),(.15,.23,11.3),fine=True)
                beam('armor',(0,-7.27,5.93),(0,-6.06,7.62),2.24,2.21)
                box('orange',(0,-5.53,7.43),(2.02,2.86,1.95),.26,tag='clamp')
                box('orange',(0,-7.23,6.84),(1.67,1.54,1.87),.2)
                box('dark',(0,-4.8,6.5),(1.61,1.53,.35),.09)
                box('led',(0,-4.72,6.29),(1.16,.26,.09),tag='lamp')
                cyl('steel',(0,-5.1,0),.29,2.36,Y,12)
                cyl('ti',(0,-4.22,0),.49,.25,Y,16)
                for j in S:
                    box('ti',(j*.84,-8.28,.83),(.15,.14,4.26),.031,fine=True)
                    box('armor',(j*1.07,-7.14,6.07),(.32,1.12,1.29),.084,fine=True)
                cyl('ti',(0,-6.73,6.61),.45,2.54,X,16,fine=True)
                for z in (-3.1,2.57):
                    box('dark',(0,-8.33,z),(1.42,.23,.94),.065,fine=True)
                    box('led',(0,-8.49,z),(.82,.16,.123),fine=True)
                a=(0,-5.81,5.17); b=(1.44,-5.11,5.34); c=(3.22,-4.49,4.68)
                for q in (a,b,c):
                    cyl('dark',q,.45,.66,Y,12,tag='joint')
                    cyl('ti',q,.29,.74,Y,12,fine=True)
                for u,v in ((a,b),(b,c)):
                    beam('ti',u,v,.37,.44,'manipulator')
                    beam('steel',np.array(u)+[0,0,.33],np.array(v)+[0,0,.33],.086,fine=True)
                beam('rail',c,(3.31,-4.27,3.44),.135)
                box('led',(3.31,-4.27,3.41),(.33,.23,.16),fine=True)

def hub():
    for s in S:
        x=s*21.2
        slab('dark',(x,0,-1.05),(8.4,31.5,2.94),1.43,'pier')
        slab('white',(x,0,.63),(8.04,30.98,3.5),1.25)
        for j in S:
            for k in (-1,1):
                box('steel',(x+j*3.38,k*4.18,2.398),(.29,7.93,.23),.047,fine=True)
                for u in (1.19,5.83,7.45):
                    box('armor',(x+j*3.54,k*u,2.48),(.76,.64,.21),.052,fine=True)
        for y in (-6,-2,2,6):
            box('white',(x,y,2.41),(6.42,3.93,.26),.08)
            box('steel',(x,y,2.58),(.41,3.96,.15),fine=True)
            for j in S:
                box('white',(x+j*4.05,y,.44),(.24,3.94,3.5),.08)
        for sign in S:
            y=sign*12.01
            slab('orange',(x,y,1.04),(9.02,7.81,3.37),1.37,'shoulder')
            slab('armor',(x,y,2.63),(7.95,7.23,.51),1.26)
            slab('white',(x,y,-1.41),(8.48,7.21,1.97),1.38)
            # Adapter at 5.02 m in final coordinates mates with the 1.8 m ferry collar.
            port((x,y,2.88),Z,1.98,'ti','steel')
            pipe('ti',(x,y,3.255333333),1.205,.85,.182667,n=40,tag='seal')
            for a in ang(4,45):
                with frame((x,y,2.94),spin(a)):
                    box('dark',(0,2.89,0),(.83,.91,.23),.05)
                    box('led',(0,2.92,.14),(.42,.16,.08),fine=True)
            for j in S:
                box('steel',(x+3.16*j,y+sign*3.68,.56),(.35,.39,3.49),.095,fine=True)
                box('dark',(x+2.41*j,y+sign*3.86,1.33),(.93,.32,1.29),.066,fine=True)
                box('led',(x+2.41*j,y+sign*4.015,1.31),(.44,.076,.19),fine=True)
                grille((x+4.46*j,y,1.0),(1.78,1.9,.23),ry(90*j))
                cyl('steel',(x+j*1.53,y,-2.6),.73,1.1,n=12)
                cyl('dark',(x+j*1.53,y,-3.19),.6,.32,n=12,fine=True)
        with frame(r=spin(180 if s<0 else 0)):
            box('armor',(12.41,0,0),(12.4,3.46,2.41),.29,tag='passage')
            for z in (-1.75,1.75):
                box('steel',(12.38,0,z),(12.25,5.74,.69),.15)
                for j in S:
                    box('armor',(12.42,j*2.84,z),(12.34,.44,.51),.07)
            for i in range(4):
                box('armor',(9.05+i*2.31,0,2.138),(2.23,3.81,.27),.049,fine=True)
                for j in S: box('ti',(9.05+i*2.31,j*2.17,2.17),(1.91,.25,.29),.057,fine=True)
            for j in S:
                box('lights',(12.5,j*1.73,.25),(10,.12,.68),tag='concourse')
                for i in range(9):
                    u=7.48+i*1.14
                    beam('ti',(u,j*2.68,1.64*(-1)**i),(u+1.14,j*2.68,-1.64*(-1)**i),.21,.155)
                    if i%2==0: beam('steel',(u,j*2.68,-1.64),(u,j*2.68,1.64),.11,fine=True)
                for i in range(3):
                    u=9.53+i*2.75
                    box(['steel','orange','ti'][i],(u,j*1.86,-2.68),(2.55,2.05,1.2),.14,tag='cargo')
                    for k in S: box('dark',(u+k*.88,j*1.86,-2.68),(.13,2.17,1.33),fine=True)
                beam('armor',(14.1,j*2.24,.03),(17.92,j*5.91,.03),1.05,1.35)
    for z,w,d,h in [(-2.89,13,10,1.12),(-1.68,16.3,12.74,1.5),(.13,16.74,13.28,1.75),(1.93,15.64,12.5,1.37),(3.18,9.34,9.02,1.5)]:
        slab('armor',(0,0,z),(w,d,h),1.35,'terminal')
        for s in S:
            box('lights',(0,s*.5*d,z),(w-3,.24,h*.6),tag='gallery')
            for k in S:
                box('steel',(k*(w*.5-1.59),s*(d*.5-.17),z),(.59,.74,h*1.17),.12)
            for k in (-3,-1,1,3):
                box('dark',(k*(w-3)*.1,s*(d*.5+.12),z),(.12,.17,h*.82),fine=True)
        slab('steel',(0,0,z+h*.48),(w+.41,d+.41,.23),1.5)
    grille((0,0,4.04),(6.22,3.71,.51))
    for s in S:
        for j in S:
            box('armor',(s*5.31,j*3.15,2.44),(2.19,2.9,1.44),.23)
            cyl('ti',(s*5.41,j*3.3,3.86),.067,1.91,n=8,fine=True)

def shuttle():
    # Varying octagonal cross sections, width and height defined independently.
    def shell(m,seq,tag):
        # Loft follows local Z, mapped to X. Cross section is (-height, width).
        sections=','.join('('+fmt(x)+',['+','.join(map(vec,cham(h,w,c)))+'])' for x,w,h,c in seq)
        add(m,'loft(['+sections+'],segs=8)',Z,X,tag)
    shell('armor',[(-8.38,4.76,3.32,1.17),(-6,5.1,3.59,1.26),(3.49,5.1,3.58,1.26),(5.76,4.18,3.26,1.09),(7.8,4.05,3.06,.99),(9.11,3.8,2.71,.94)],'cabin')
    shell('white',[(7.66,4.12,3.12,1.13),(8.61,4.07,3.09,1.19),(11.19,3.12,2.88,.99),(12.14,2.35,2.25,.75)],'cockpit')
    octo('dark',(-8.67,0,0),3.89,2.56)
    lathe('hot',(-10.18,0,0),[(1.47,-.08),(2.42,-1.38),(3.12,-2.94),(3.49,-2.94),(3.45,-2.65),(3.03,-.64),(2.12,.65),(2.1,1.03)],X,48,'bell')
    pipe('dark',(-13.12,0,0),3.54,3.12,.34,X,48)
    cyl('dark',(-10.26,0,0),1.56,.14,X,36)
    for x,ro,ri in [(-12.78,3.54,3.33),(-12.54,3.46,3.21),(-10.14,2.91,2.41),(-9.78,2.71,2.11)]:
        pipe('steel',(x,0,0),ro,ri,.086,X,40,fine=True)
    for a in ang(12):
        with frame(r=rx(a)):
            cyl('ti',(-9.97,0,2.79),.133,.79,X,10,fine=True)
            box('armor',(-10.36,0,2.81),(.17,.37,.46),.055,fine=True)
    for s in S:
        box('armor',(-8.12,s*3.84,0),(2.88,2.01,6.54),.41,tag='cradle')
        for j in S:
            beam('hot',(-9.1,s*4.05,j*2.37),(-11.42,s*3.04,j*3.19),1.31,.48)
            cyl('ti',(-9.84,s*3.86,j*1.18),.37,2.34,X,12)
            cyl('dark',(-10.37,s*3.86,j*1.18),.45,.36,X,12)
            cyl('steel',(8.93,s*3.54,j*1.85),.43,1.05,X,12)
            cyl('dark',(9.5,s*3.54,j*1.85),.34,.21,X,12,fine=True)
        box('orange',(-3.5,s*4.18,2.46),(7.42,2.42,2.32),.48,tag='shoulder')
        box('orange',(-5.89,s*4.69,-.18),(2.59,1.5,4.34),.23,tag='access')
        box('orange',(-5.86,s*4.16,3.46),(2.36,1.89,.52),.13,fine=True)
        box('dark',(-5.03,s*5.47,0),(.28,.16,1.27),.045,fine=True)
        box('dark',(.17,s*5.075,.17),(9.13,.22,1.41),.109,tag='recess')
        for i in range(6):
            x=-3.46+i*1.46
            box('steel',(x,s*5.21,.17),(1.13,.19,.94),.084,tag='seal')
            box('warm',(x,s*5.31,.17),(.96,.17,.73),.069,tag='porthole')
        box('armor',(-.12,s*4.89,-1.5),(8.48,.58,1.36),.19)
        for i in range(3):
            box('white',(-2.14+i*.33,s*5.404,2.44),(.13,.04,.64),r=ry(31),fine=True)
        # Sloped, black trapezoids on either side of the center post.
        for u in (-5.1,4.92,7.49):
            box('steel',(u,s*2.61,3.591 if u<0 else (3.31 if u<5 else 2.91)),(.48,.62,.42),.08,fine=True)
        for j in S:
            box('ti',(-5.06,s*5.47,j*.69),(.41,.23,.18),.048,fine=True)
            box('steel',(6.81,s*4.09,j*.94),(.88,.21,.34),.056,fine=True)
        y=s*.918
        prism('glass',[(-.61,-.72),(.61,-.72),(.56,.72),(-.51,.72)],.24,(11.66,y,2.58),(0,33,0),'windscreen')
    grille((-2.04,0,3.66),(10.92,4.8,.46),rows=24)
    for s in S:
        for x in (-7.1,3.01):
            box('steel',(x,s*2.32,3.89),(.58,.52,.42),.081,fine=True)
    port((12.21,0,-.21),X,1.8,'ti','armor',flush=True)
