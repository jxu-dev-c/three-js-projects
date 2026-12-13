"""Lunar and Jovian instruments, refinery and ice laboratory."""
from parts import *

def orion():
    cyl('foil',(0,0,-1.98),6.48,6.89,n=6,tag='bus')
    for z,m in [(-5.58,'steel'),(-4.85,'foil'),(1.39,'armor'),(1.79,'steel')]:
        cyl(m,(0,0,z),6.51,.56,n=6)
    for a in ang(6):
        with frame(r=spin(a)):
            box('armor',(5.98,0,-1.83),(1.12,1.12,7.13),.21,tag='post')
            box('steel',(6.29,0,-1.91),(.72,.81,5.23),.12,fine=True)
            with frame(r=spin(30)):
                box('silver',(5.57,-1.11,-1.91),(.32,1.89,5.71),.15)
            for z in (1.03,-5.31):
                box('rail',(5.724,0,z),(.54,4.17,.31),.066,fine=True)
            for j in S:
                cyl('ti',(5.855,j*2.04,-2.03),.121,6.57,n=8,fine=True)
            box('dark',(5.87,.58,-2.49),(.69,3.68,3.62),.27)
            box('orange',(6.2,.58,-2.41),(.72,3.31,3.34),.24,tag='avionics')
            for s in S:
                box('ti',(6.56,1.88,-2.4+s*1.2),(.15,.44,.38),.04,fine=True)
            lathe('steel',(4.4,0,-5.61),[(.49,-1.32),(.32,-.56),(.42,-.33),(.54,0)],n=12,tag='jet')
            cyl('dark',(4.4,0,-6.91),.36,.08,n=12,fine=True)
    # A folded return section makes a thin concave skin with a genuine hollow front.
    lathe('dark',Z,[(4.98,1.81),(7.11,2.57),(10.25,5.19),(10.05,5.41),(8.08,4.13),(6,3.16),(3.91,2.49),(1.97,2.26),(.46,2.24)],n=56,tag='reflector')
    pipe('steel',(0,0,5.21),10.29,10.04,.32,n=56)
    for a in ang(16):
        with frame(r=spin(a)):
            for i,(r,z,R,h) in enumerate([(1.91,2.26,3.91,2.49),(3.91,2.49,6,3.16),(6,3.16,8.08,4.13),(8.08,4.13,10.1,5.41)]):
                beam('armor',(0,r,z),(0,R,h),.032,fine=True)
            if a%45==0:
                box('orange',(0,10.12,5.19),(2.12,.59,.69),.12,tag='tab')
                box('white',(0,9.25,4.94),(.12,1.19,.088),r=rx(33),fine=True)
    for a in ang(3):
        with frame(r=spin(a)):
            box('ti',(0,6.51,3.49),(.9,.84,.75),.13)
            beam('white',(0,6.51,3.61),(0,.54,9.79),.166,tag='feed_support',n=12)
    for z,r,h,m in [(9.5,.92,.59,'steel'),(9.91,1.17,.41,'dark'),(10.44,1.09,.78,'white'),(10.94,.8,.28,'ti'),(11.21,.39,.31,'white')]:
        cyl(m,(0,0,z),r,h,n=20,tag='feed')
    cyl('ti',(0,0,-1.56),.119,61.09,X,12,tag='axle')
    for s in S:
        with frame(r=spin(180 if s<0 else 0)):
            for x,r,h,m in [(6.64,1.14,1.16,'steel'),(7.64,.82,.93,'ti'),(8.41,.63,.48,'armor'),(9.36,.49,1.44,'ti'),(11.31,.41,.59,'steel')]:
                cyl(m,(x,0,-1.56),r,h,X,16)
            with frame((0,0,-1.56),name='Wing_R' if s>0 else 'Wing_L'):
                for i in range(4):
                    x=14.48+i*4.66
                    box('ti',(x,0,0),(4.55,7.31,.25),.07,tag='leaf')
                    box('pv',(x,0,.15),(4.29,7.02,.146),.026,tag='solar')
                    box('fin',(x,0,-.139),(4.31,7,.1),fine=True)
                    for j in S:
                        box('steel',(x-2.29,j*3.28,0),(.45,.51,.37),.08,fine=True)
                    cyl('steel',(x-2.31,0,0),.35,.63,X,10)
def juno():
    x=-16
    with frame((x,0,0)):
        hull=[(-9.64,0),(-4.91,-8.25),(4.91,-8.25),(9.64,0),(4.91,8.25),(-4.91,8.25)]
        prism('armor',hull,8.71,tag='vault')
        for j in S:
            box('armor',(8.16*j,0,0),(3.61,5.21,8.57),.66)
            for k in S:
                box('steel',(6.92*j,4.49*k,0),(1.17,7.55,8.09),.36,spin(j*k*30))
                for z in (-3.63,3.63):
                    beam('ti',(j*4.41,k*8.31,z),(j*9.04,k*1.06,z),.133,fine=True)
        for s in S:
            prism('steel',hull,.43,(0,0,s*4.33))
            for j in S:
                beam('ti',(-3.96,j*7.63,s*4.51),(3.96,j*7.63,s*4.51),.11,fine=True)
                box('armor',(-6.26,j*3.04,s*4.42),(2.67,2.38,.52),.09,spin(30*j),fine=True)
            for j in S:
                beam('ti',(s*5.11,j*8.14,-4.34),(s*5.11,j*8.14,4.39),.24)
                box('silver',(s*3.18,j*7.64,0),(2.12,1.69,9.16),.39)
                box('steel',(s*3.24,j*8.43,0),(2.01,.31,5.49),.14,fine=True)
        for j in S:
            box('orange',(3.14,j*8.39,1.98),(4.68,2.06,4.21),.42,tag='cassette')
            grille((3.14,j*8.39,-2.14),(4.31,3.52,2.14),rx(-90*j))
            for k in S:
                beam('ti',(3.14+2.02*k,j*9.39,-3.87),(3.14+2.02*k,j*9.39,3.91),.099,fine=True)
            box('foil',(6.78,j*5.18,.09),(2.69,6.77,8.63),.46,spin(j*32))
            for z in (-2.41,2.41):
                cyl('ti',(-.36,8.33*j,z),.21,1.03,Y,10,fine=True)
                cyl('dark',(-.36,8.74*j,z),.28,.28,Y,12,fine=True)
            cyl('ti',(-.36,8.69*j,0),.13,6.91,n=10,fine=True)
            for z in S:
                beam('ti',(5,j*8.23,z*4.22),(9.42,j*3.97,z*4.22),.162,fine=True)
            for k in S:
                beam('ti',(j*3.61,k*3.61,4.41),(j*1.46,k*1.46,6.38),.167)
                beam('steel',(j*3.31,k*2.4,-4.21),(j*1.03,k*1.19,-6.26),.16)
        for z,r,h,m in [(4.71,2.43,.55,'armor'),(5.23,1.57,.61,'ti'),(6.04,1.94,.91,'steel'),(-4.73,2.94,.66,'dark'),(-5.42,2,.94,'steel'),(-6.29,1.89,.93,'ti'),(-7.11,1.44,1.19,'armor')]:
            cyl(m,(0,0,z),r,h,n=24)
        lathe('white',Z,[(2.31,6.31),(6.59,7.26),(6.54,7.45),(.74,7.47)],n=48,tag='antenna')
        cyl('ti',(0,0,7.54),.69,.31,n=16)
        for a in ang(6,30):
            with frame(r=spin(a)):
                beam('ti',(0,.44,7.486),(0,6.47,7.486),.022,fine=True)
                box('steel',(0,5.91,7.51),(.29,.31,.24),fine=True)
        lathe('dark',Z,[(.98,-7.63),(1.14,-9.5),(1.33,-9.5),(1.09,-7.42),(1.31,-6.89)],n=24,tag='baffle')
        cyl('glass',(0,0,-7.64),1.06,.21,n=24)
        for j in S:
            cyl('steel',(-11.54,0,j*1.46),1.02,5.61,X,12)
            for i in range(10):
                box('dark',(-14.17+i*.38,0,j*1.46),(.184,6.08,2.69),.076,tag='fin')
            box('ti',(-10.03,0,j*1.46),(1.28,5.01,2.48),.25)
        box('steel',(9.51,0,0),(1.86,5.29,5.28),.46)
        box('dark',(10.36,0,0),(.96,4.73,4.79),.28)
    with frame(name='Magnetometer'):
        # Each cross section is triangular, with a nonlinear taper at the tip.
        def point(i,k):
            r=2.34-1.99*(i/10)**1.26
            a=k*2*pi/3
            return (-5.49+36.3*(1-(1-i/10)**1.42),sin(a)*r,cos(a)*r)
        for i in range(11):
            for k in range(3):
                p=point(i,k)
                beam('steel',p,point(i,k+1),.093)
                if i<10:
                    beam('hot',p,point(i+1,k),.139,tag='boom')
                    beam('ti',p,point(i+1,k+1),.086)
                box('ti',p,(.55,.46,.42),.069,fine=True)
        box('white',(31.24,0,0),(1.83,1.86,1.86),.26,tag='sensor')
        box('orange',(31.24,0,0),(1.87,1.91,.39),.098)
        box('steel',(30.29,0,0),(.36,1.44,1.51),.079)

def mine():
    # Splayed headframe, vertical insulated hoist, intermediate catwalks.
    x=-19.95
    for a in S:
        for b in S:
            u,v=x+a*7.19,b*7.17
            box('steel',(u,v,.28),(3.26,3.04,.56),.16,tag='foot')
            box('armor',(u,v,.87),(2.29,2.28,.69),.13)
            beam('armor',(u,v,1.12),(x+a*2.37,b*2.42,17.65),1.41,1.59,'derrick')
            beam('ti',(u+a*.43,v+b*.48,1.12),(x+a*2.9,b*2.94,17.67),.15,fine=True)
            for i in range(4):
                z=1.31+i*4.01
                R=7.14-i*1.18
                beam('steel',(x+a*R,b*R,z),(x+a*(R-1.18),b*1.29,z+4.05),.37,.44)
            beam('steel',(x+a*2.34,b*2.41,0),(x+a*2.34,b*2.41,17.44),.51,.47)
            box('ti',(x+a*2.34,b*2.41,.24),(1.54,1.57,.48),.08,tag='foot')
    box('dark',(x,0,9.02),(4.38,4.11,16.45),.31)
    for z in (5.01,9.46,13.74,17.46):
        box('steel',(x,0,z),(7.6,6.83,.45),.12)
        for s in S:
            rail((x-3.65,s*3.31,z+.21),(x+3.65,s*3.31,z+.21),.91)
            rail((x+s*3.65,-3.31,z+.21),(x+s*3.65,3.31,z+.21),.91)
    for s in S:
        for i in range(4):
            box('silver',(x,s*3.41,2.65+4.18*i),(1.98,.91,4.12),.091,tag='lift')
        for j in S: beam('armor',(x+j*1.1,s*3.51,.69),(x+j*1.1,s*3.51,17.56),.21,.24)
    box('orange',(x,0,19.06),(5.53,5.37,3.11),.34,tag='hoist')
    box('dark',(x,-2.69,18.84),(1.29,.19,2.24),.071)
    for s in S:
        rail((x-2.37,2.31*s,20.6),(x+2.37,2.31*s,20.6),.59)
        cyl('steel',(x+2.31*s,1.93,21.39),.063,2.23,n=8)
    a=np.array([-16.9,1.03,13.44]); b=np.array([.34,-1.21,7.47])
    beam('armor',a,b,3.09,2.47,'conveyor')
    for i in range(8):
        d=(b-a)/8
        beam('steel' if i!=2 else 'orange',a+d*i,a+d*(i+.094),3.22,2.58)
    for s in S:
        beam('rail',a+[0,s*1.47,1.23],b+[0,s*1.47,1.23],.058,fine=True)
        for i in (2,6):
            q=a+(b-a)*(i/8)+[0,s*1.08,-.67]
            beam('steel',(q[0],q[1],.43),q,.29,.35)
            beam('steel',(q[0],q[1],q[2]-3.72),q+[2.22,-.27,-.92],.22,.29)
            if i==2: box('ti',(q[0],q[1],.25),(1.42,1.33,.5),tag='foot')
            if i==6: box('ti',(q[0],q[1],.25),(1.42,1.33,.5),tag='foot')
    for i in (2,6):
        q=a+(b-a)*(i/8)
        for k in range(3 if i==2 else 2):
            beam('steel',q+[0,-1.03,-.81-k*2.44],q+[0,1.03,-3.25-k*2.44],.2,.22,fine=True)
    for u in (-5.21,1.28,6.15,11.3,16.42):
        for s in S:
            box('ti',(u,s*4.11,.26),(1.52,1.57,.52),.09,tag='foot')
            cyl('steel',(u,s*4.11,.71),.39,.72,n=8)
    box('armor',(5.48,0,2.47),(22.71,10.27,3.31),.25)
    prism('orange',[(-3.81,4),(-3.81,5.98),(0,8.43),(15.91,8.43),(16.68,7.63),(16.68,4)],10.13,r=rx(90),tag='crusher')
    for s in S:
        beam('steel',(-3.89,s*4.92,6.01),(.09,s*4.92,8.62),.32,.37)
        box('steel',(8.04,s*4.88,8.48),(16.13,.58,.46),.08)
        for x1 in (1.2,4.55,9.26,14.81): box('steel',(x1,s*5.09,5.39),(.117,.21,5.18),fine=True)
        box('dark',(1.99,s*5.11,3.56),(3.94,.37,4.17),.13)
        grille((7.29,s*5.24,3.92),(3.14,3.73,.54),rx(-90*s))
    for u in (5.72,11.32): grille((u,2.51,8.78),(5.07,4.56,.75),rows=12)
    box('steel',(-1.13,-5.78,3.29),(9.93,1.49,.41),.071)
    rail((-5.83,-6.48,3.46),(.74,-6.48,3.46),.94)
    stair(2.21,-6.47,3.52,4.12,2.32,12)
    with frame((24.56,.47,0)):
        lathe('ti',Z,[(.96,2.27),(1.37,3.88),(4.98,8.11),(5.08,8.4),(5.08,17.82),(4.79,18.09),(1.46,18.89)],n=40,tag='hopper')
        cyl('orange',(0,0,13.6),5.13,1.92,n=40)
        for z in (8.35,12.58,14.62,17.82): pipe('steel',(0,0,z),5.22,4.85,.16,n=40)
        cyl('steel',(0,0,1.86),1.17,1.65,n=12)
        cyl('armor',(0,0,1.38),1.34,.52,n=12)
        for a in ang(16):
            with frame(r=spin(a)):
                beam('ti',(0,1.19,18.91),(0,4.91,18.03),.042,fine=True)
                for z in (8.73,17.49):
                    box('steel',(0,5.05,z),(.31,.24,.51),.043,fine=True)
        box('armor',(0,0,19.12),(1.78,1.81,.91),.12)
        for s in S:
            for j in S:
                box('ti',(s*5.18,j*4.86,.29),(1.92,1.83,.58),.12,tag='foot')
                box('steel',(s*5.18,j*4.86,8.15),(.63,.69,15.3),.09)
                beam('armor',(s*5.18,j*4.86,4.82),(s*1.88,j*4.86,8.19),.52,.47)
            for z in (1.09,8.26,15.63):
                box('armor',(0,s*4.83,z),(10.91,.68,.61),.086)
                box('armor',(s*5.16,0,z),(.68,10.42,.61),.086)
            box('steel',(s*5.24,0,15.62),(2.14,10.73,.44),.088)
            rail((s*6.23,-5.24,15.82),(s*6.23,5.24,15.82),.99)
            rail((-3.43,s*3.71,18.08),(3.43,s*3.71,18.08),.83)
        for z in (1.13,8.26,15.63,17.89):
            beam('steel',(-4.51,-5.43,z),(-3.59,-4.88,z),.086,fine=True)
        for x1 in (-4.5,-3.61):
            cyl('rail',(x1,-5.42,9.29),.064,18.32,n=8)
        for i in range(33): beam('ti',(-4.5,-5.42,.81+i*.54),(-3.61,-5.42,.81+i*.54),.062,fine=True)
        for z in (3.01,4.36,5.82):
            beam('ti',(-8.89,-2.12,z),(-2.1,-2.12,z),.44,n=12)
        for a,b in zip([(-5.89,1,15.61),(-5.89,1,18.93),(-5.27,1,19.62)],[(-5.89,1,18.93),(-5.27,1,19.62),(0,1,19.62)]):
            beam('ti',a,b,.33,n=12)

def base():
    slab('armor',(0,0,2.84),(20.22,8.87,1.15),2.93,'floor')
    slab('dark',(0,0,2.11),(18.54,7.01,.68),2.55,'belly')
    slab('orange',(0,0,4.36),(4.49,9.36,4.97),.53,'core')
    grille((0,1.29,6.96),(1.39,3.28,.44))
    for s in S:
        # Tapered plan as well as a sloping roof.
        with frame(r=spin(180 if s<0 else 0)):
            prism('white',[(2.08,-4.41),(6.22,-4.41),(10.14,-1.66),(10.14,1.66),(6.22,4.41),(2.08,4.41)],1.63,(0,0,3.88),tag='lab')
            sections=[(4.65,2.08,6.22,10.14,4.41,1.66),(6.17,2.08,6.17,8.39,3.46,1.38),(6.38,2.08,6.08,8.07,3.24,1.26)]
            add('white','loft(['+','.join('('+fmt(z)+',['+','.join(map(vec,[(u,-w),(v,-w),(t,-d),(t,d),(v,w),(u,w)]))+'])' for z,u,v,t,w,d in sections)+'],segs=12)',tag='insulation')
            box('dark',(5.09,0,6.39),(1.62,.94,.18),.08)
            for j in S:
                box('steel',(4.73,j*4.43,3.17),(5.11,.164,.18),.06,fine=True)
                for u in (3.1,5.97):
                    box('armor',(u,j*4.45,2.89),(.85,.13,.42),.05,fine=True)
                    box('rail',(u,j*4.52,2.92),(.34,.07,.068),fine=True)
                    box('ti',(u,j*4.42,3.61),(.24,.13,.45),.045,fine=True)
                box('steel',(5.02,j*4.42,4.31),(1.72,.21,.97),.084,tag='seal')
                box('glass',(5.02,j*4.52,4.31),(1.42,.19,.72),.084,tag='window')
                box('white',(2.61,j*2.51,6.17),(1.12,1.91,1.42),.26)
                box('steel',(2.26,j*4.21,4.41),(.24,.51,3.51),.112)
                u,v=8.31,j*5.88
                lathe('ti',(u,v,0),[(.95,0),(.95,.09),(.78,.25),(.48,.32),(.41,.68)],n=20,tag='foot')
                cyl('armor',(u,v,.51),.51,.22,n=16)
                cyl('steel',(u,v,.69),.34,.91,X,12)
                for k in S:
                    a=(u+k*.23,v,.74); b=(6.19+k*.35,j*3.57,2.73)
                    beam('armor',a,b,.184,tag='strut')
                    beam('ti',np.array(a)*.68+np.array(b)*.32,b,.237)
                beam('rail',(u,v,.78),(7.39,j*3.33,2.71),.105,fine=True)
                box('steel',(6.47,j*3.66,2.59),(1.69,1.34,.87),.17)
                cyl('armor',(6.68,j*3.91,2.52),.39,1.74,X,16,fine=True)
                cyl('ti',(6.68,j*3.91,2.52),.23,1.98,X,12,fine=True)
                for a in ang(8):
                    with frame((u,v,.116),spin(a)):
                        box('steel',(0,.78,0),(.094,.34,.167),.034,fine=True)
    box('orange',(0,-4.57,4.33),(4.52,1.21,4.23),.46,tag='airlock')
    port((0,-5.18,4.41),Y,1.51,'hot','orange')
    for s in S:
        box('dark',(s*1.81,-5.19,4.37),(.24,.17,1.37),.049,fine=True)
        box('led',(s*1.81,-5.29,4.68),(.13,.09,.45),fine=True)
        box('ti',(s*1.81,-5.16,5.68),(.33,.28,.42),.058,fine=True)
    box('steel',(0,-5.55,2.89),(2.43,1.25,.22),.048)
    stair(0,-6.11,2.99,3.37,2.09,10)
    box('white',(-10.13,0,3.81),(1.43,1.97,2.12),.21)
    lathe('steel',(-10.27,0,4.77),[(.21,0),(.18,.64),(.079,.91),(.037,3.21)],n=12,tag='antenna')
    cyl('orange',(-10.27,0,8.02),.058,.21,n=8,fine=True)
    with frame((11.73,0,0),name='IceDrill'):
        for j in S:
            box('armor',(0,j*2.16,2.69),(3.52,.28,.47),.055)
            box('fin',(-.14,j*1.45,2.76),(3.41,1.47,.18),.052)
            rail((-1.78,j*2.16,2.88),(1.67,j*2.16,2.88),.97)
            box('steel',(j*1.51,0,2.71),(.49,4.38,.39),.088)
            beam('steel',(-2.39,j*.89,2.32),(-.36,j*.58,7.49),.124)
            cyl('steel',(0,j*.55,4.98),.135,6.38,n=12)
        rail((1.68,-2.16,2.87),(1.68,2.16,2.87),.97)
        box('orange',(0,0,5.2),(.89,.81,5.74),.11,tag='slide')
        for z in (2.21,3.84,7.61):
            box('orange',(0,0,z),(1.29,1.46,.74),.14)
            cyl('steel',(0,0,z),.32,1.49,Y,12,fine=True)
        cyl('ti',(0,0,1.21),.24,2.11,n=16)
        cyl('hot',(0,0,1.72),.44,.69,n=16)
        lathe('steel',Z,[(.054,-.31),(.172,-.08),(.18,.97)],n=12,tag='bit')
        add('ti','thread(0.15,0.225,0.15,7) | align_z0(-0.08)',fine=True,tag='auger')
