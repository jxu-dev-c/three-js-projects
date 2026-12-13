"""Orbital facilities and the interstellar ship. Drafting dimensions are scaled in build.py."""
from parts import *
import parts as P

def ark():
    cyl('dark',(-1,0,0),2.61,76,X,24,'spine')
    # Radiator deck, four propellant bottles and load paths around the engine room.
    for a in ang(8,22.5):
        with frame(r=rx(a)):
            box('steel',(-1,0,2.69),(76,.48,.49),.055,tag='rail')
            for x in [-36,-31,-11,-7,6.5,9.6,26.5,30.4]:
                box('armor',(x,0,3.06),(2.31,1.49,.72),.14)
                box('ti',(x,0,3.49),(.65,.96,.21),.05,fine=True)
            for x in (-33,-9,8,27):
                box('rail',(x,.36,3.1),(2.7,.13,.13),fine=True)
                box('armor',(x,0,2.97),(1.06,1.12,.44),.077,fine=True)
                box('led',(x,-.31,3.189),(.48,.14,.15),fine=True)
    for x in (-38,-30,-11,-6,4,11,22,28,31):
        cyl('ti',(x,0,0),3.57,.61,X,24)
        pipe('armor',(x,0,0),3.84,3.3,.39,X,24)
    for s in S:
        for j in S:
            y,z=s*2.62,j*2.29
            lathe('ti',(-20.77,y,z),[(.69,-4.76),(1.28,-4.4),(1.64,-3.65),(1.69,-3.06),(1.69,3.06),(1.64,3.65),(1.28,4.4),(.69,4.76)],X,24,'tank')
            for u in (-3.24,0,3.24):
                pipe('armor',(-20.77+u,y,z),1.75,1.63,.2,X,20)
            beam('ti',(-37.55,s*4.66,j*3.15),(-11,s*4.66,j*3.15),.18)
            for i in range(6):
                x=-37+i*4.38
                beam('steel',(x,s*4.65,j*3.15),(x+4.38,s*4.65,-j*3.15),.124,fine=True)
            for x in (-36,-29,-12):
                beam('armor',(x,s*2.67,j*2.21),(x,s*8.3,j*4.06),.63,.53)
                box('orange' if x==-29 else 'steel',(x,s*4.13,j*1.25),(1.68,1.4,2.32),.19)
        for z in S:
            # Two flat parallel banks, each with a split upper/lower coolant circuit.
            with frame((-23.06,s*8.16,z*4.23)):
                box('armor',Z,(27.19,5.92,.78),.34,tag='exchanger')
                for k in range(7):
                    box('fin',(-11.46+3.82*k,0,.35*z),(3.74,5.36,.29),.062,tag='radiator')
                for j in S:
                    beam('ti',(-13.21,j*2.92,0),(13.21,j*2.92,0),.11,fine=True)
                    box('orange',(j*12.84,0,.08),(1.07,6.04,.71),.15)
                for i in range(5):
                    box('steel',(-11.31+i*5.61,s*2.94,0),(.62,.43,.91),.09,fine=True)
    # Hollow return profile leaves the throat visible inside the bell.
    lathe('dark',Z,[(2.22,-40.61),(3.15,-42),(6.93,-48.83),(7.76,-49.98),(8.35,-50),(8.41,-48),(7.78,-44.53),(6.66,-41.6),(5.27,-40.35),(4.5,-40.07),(4.28,-38)],X,56,'fusion')
    for x,rad,width,m in [(-49.45,8.55,1.07,'hot'),(-49.84,8.57,.24,'ti'),(-48.43,8.49,.35,'steel'),(-41.98,6.96,.31,'steel'),(-40.12,5.64,.64,'hot'),(-38.77,5.06,.56,'ti')]:
        pipe(m,(x,0,0),rad,rad-.83,width,X,56)
    for a in ang(18):
        with frame(r=rx(a)):
            beam('armor',(-48.16,0,8.39),(-42,0,6.79),.11,.12,fine=True)
            box('steel',(-40.86,0,5.96),(1.68,.57,.52),.11,ry(30),fine=True)
            cyl('hot',(-37,0,3.85),.27,2.89,X,10,fine=True)
    # Wheel faces share the same angular datum, spokes line up in end view.
    for label,x in [('Habitat_A',-1.2),('Habitat_B',17.05)]:
        pipe('ti',(x,0,0),3.036,2.52,8.92,X,32,'journal')
        with frame((x,0,0),name=label):
            pipe('armor',Z,12.71,9.97,9.53,X,64,'drum')
            pipe('steel',Z,4.11,3.07,8.64,X,24,'bearing')
            for s in S:
                pipe('orange',(s*4.11,0,0),12.98,10.2,1.02,X,64)
                pipe('dark',(s*4.86,0,0),12.45,10.68,.4,X,64)
                pipe('ti',(s*4.94,0,0),11.52,11.35,.39,X,64,fine=True)
            for a in ang(6):
                with frame(r=rx(a)):
                    box('armor',(0,0,6.95),(6.48,1.88,6.59),.28,tag='spoke')
                    for z in (4.56,8.89):
                        box('steel',(0,0,z),(7.32,2.31,1.42),.19)
                        box('orange',(0,0,z+.41),(7.45,2.35,.31),.054)
                    for s in S:
                        box('ti',(s*3.25,0,6.64),(.35,.81,3.63),.086,fine=True)
                        box('dark',(0,s*.95,6.89),(3.87,.27,3.96),.12,fine=True)
            for i,a in enumerate(ang(24 if P.low else 36)):
                with frame(r=rx(a)):
                    width=3.29 if P.low else 2.18
                    box('armor' if i%9 else 'steel',(0,0,12.66),(6.41,width,.68),.084,tag='shield')
                    box('lights',(0,0,13.014),(5.39,.46,.075),tag='windows')
                    box('lights',(0,0,9.955),(6.53,.64,.15),fine=True)
                    for s in S:
                        box('orange' if i%9!=3 else 'steel',(s*3.98,0,12.74),(1.46,width,.74),.079,tag='rim')
                        box('orange',(s*5.01,0,12.17),(.36,2.03,1.27),.059,fine=True)
                        box('dark',(s*3.23,0,12.97),(.19,2.16,.14),fine=True)
                        if i%3==1: box('ti',(s*4.11,0,13.11),(.82,.68,.16),.041,fine=True)
                    if i%4==0: box('orange',(1.29,.61,13.01),(1.27,.65,.15),.059,fine=True)
    with frame((30,0,0),X):
        lathe('armor',Z,[(3.87,0),(4.28,2.46),(3.88,4.48),(2.43,12.54),(1.49,17.6),(.61,20)],spin(22.5),8,'prow')
        lathe('white',Z,[(1.89,14.51),(1.36,18.12),(.73,19.74)],spin(22.5),8,'cap')
        cyl('steel',(0,0,19.69),.79,.57,spin(22.5),8)
    for a in ang(4):
        with frame(r=rx(a)):
            for k in range(5):
                box('armor',(32.11+k*2.68,0,3.99-k*.484),(.56,1.62,.43),.061,ry(10),fine=True)
            box('orange',(29.71,0,3.41),(3.47,2.79,1.02),.19)
            for j in S:
                beam('ti',(31,j*1.66,3.29),(45.16,j*.59,1.42),.21,.26)
                for i in range(5):
                    u=32+i*2.57
                    beam('steel',(u,j*(1.49-.18*i),3.04-i*.31),(u+2.31,-j*(1.31-.18*i),2.75-i*.31),.082,fine=True)
            box('orange',(39.93,0,2.71),(4.72,2.12,.61),.11,ry(10))
            # Slab breaks the tapered nose outline into four swept ceramic shields.
            prism('white',[(0,0),(3.32,.18),(9.46,.26),(9.44,1.22),(1.13,4.35),(.24,4.31)],4.37,(29.82,0,2.54),rx(90),'deflector')
            # Edge retainers and alignment stripes follow the slope of the shields.
            for k in (31.34,33.51,37.16):
                for u in S:
                    box('ti',(k,u*1.68,6.91-.375*(k-30.98)),(.46,.44,.23),.059,ry(20),fine=True)
            box('steel',(31.46,0,5.81),(.37,4.49,1.66),.083,ry(20),fine=True)

def lab():
    slab('armor',(-17,0,0),(12.35,23.2,8.06),2.09,'backbone')
    slab('orange',(-17.07,0,.21),(12.61,23.57,7.93),2.23,'service')
    port((-23.37,0,0),ry(-90),3.37)
    for s in S:
        y=s*7.34
        octo('steel',(8.06,y,0),4.27,38.1)
        for x,w,m in [(-9.8,1.29,'armor'),(-8.6,.8,'ti'),(-4.02,8.17,'silver'),(3.92,7.41,'silver'),(9.46,3.47,'orange'),(14.83,7.14,'silver'),(21.95,6.91,'silver'),(26.1,1.67,'armor')]:
            octo(m,(x,y,0),4.52 if m=='orange' else 4.43,w,'lab')
        for x in (-10.48,-9,-8.23,.07,7.73,11.22,18.4,25.42):
            ring8('steel',(x,y,0),4.51,4.01,.135,'gasket',True)
        port((27.1,y,0),X,2.94,'steel','white')
        for a in ang(8):
            with frame((0,y,0),rx(a)):
                for u in (-8.29,.12,7.6,11.38,18.33,25.16):
                    box('steel',(u,1.18,4.12),(.39,.46,.18),.044,tag='lock',fine=True)
                if a in (0,90,180,270):
                    for u in (-3.6,21.62):
                        box('ti',(u,-.46,4.109),(2.39,1.64,.127),.047,fine=True)
        for j in S:
            beam('ti',(-11,y+j*3.59,-1.91),(24.43,y+j*3.59,-1.91),.147)
            for z in (-2.24,-2.63):
                beam('steel',(-10,y+j*3.32,z),(23.6,y+j*3.32,z),.104,fine=True)
            for x in (-6.7,-.63,5,13.52,19.43,23.53):
                box('armor',(x,y+j*3.62,-2.16),(.53,.71,1.11),.08,tag='clip',fine=True)
            for x in (-1.17,17.4):
                box('steel',(x,y+j*4.02,-.86),(3.02,.64,1.36),.12)
                grille((x,y+j*4.39,-.87),(2.58,1.11,.21),rx(-90*j),5)
                box('led',(x-2.06,y+j*4.12,-.83),(.51,.21,.22),fine=True)
        box('armor',(-17,y,-4.16),(7.52,8.21,1.54),.29)
        grille((-17,y,-5.06),(6.81,7.73,.72),rx(180),11)
        grille((-17,s*11.9,-2.93),(6.76,2.86,.61),rx(-s*90))
        for x in (-20.28,-13.7):
            cyl('ti',(x,y,4.72),.27,2.08,n=12)
            box('dark',(x,y,5.29),(.46,4.77,.56),.085)
        box('white',(-12.27,s*4.43,4.1),(1.99,2.74,.91),.15)
    with frame((-17.1,0,5.81),name='Canopy'):
        box('armor',Z,(7.48,19.69,.35),.12)
        for i in (-1,0,1):
            for s in S:
                box('pv',(s*1.78,i*6.45,.24),(3.39,6.29,.27),.04,tag='solar')
            box('ti',(0,(i+.5)*6.45,.26),(7.64,.17,.23),fine=True)
    for x in (-7.86,3.18,14.42,22.89):
        for j in S:
            box('steel',(x+j*.98,0,0),(.48,7.61,1.37),.087,tag='crossbar')
            beam('ti',(x+j*.94,-3,.31),(x-j*.94,3,.31),.16,.19)
    for i,x in enumerate([-2.12,8.86,18.81]):
        box('dark',(x,0,-.45),(6.06,3.16,1.51),.16,tag='rack')
        for j in S:
            box('steel',(x,j*1.39,.12),(6.41,.29,1.78),.05)
            beam('ti',(x-4.28,j*1.23,.16),(x+4.48,j*1.23,.16),.14)
        for k in range(4):
            u=x-1.89+k*1.26
            cyl(['white','steel','silver'][i],(u,0,.39),.53,2.26,Y,12,tag='experiment')
            cyl('armor',(u,0,.39),.56,.22,Y,12,fine=True)
            box('rail',(u,1.16,.46),(.4,.24,.49),fine=True)

def resort():
    A=18.04
    with frame(name='Habitat'):
        for a in ang(8):
            with frame(r=spin(a)):
                box('armor',(0,A,0),(14.29,4.45,3.13),.48,tag='suites')
                for s in S:
                    y=A+s*2.21
                    box('dark',(0,y,0),(12.52,.21,1.94),.09,tag='gallery')
                    for z in S:
                        box('lights',(0,y+s*.117,z*.438),(12.12,.128,.74),tag='cabins')
                        box('white',(0,y,z*1.13),(12.39,.83,.55),.13,tag='awning')
                        box('rail',(0,y+s*.22,z*.055),(12.19,.145,.12),fine=True)
                        box('white',(0,A+s*1.53,z*1.456),(12.56,1.3,.48),.12)
                    for i in range(-5,6):
                        box('ti',(i*1.1,y+s*.173,0),(.052,.12,1.93),fine=True)
                box('lights',(0,A,1.587),(12.38,1.85,.14),tag='skylight')
                box('rail',(0,A,1.685),(12.45,.119,.12),fine=True)
                for j in S:
                    beam('white',(5.42*j,A+2.03,1.42),(6.61*j,A-.81,1.42),.38,.37)
                with frame((A*.414214,A,0),spin(-22.5)):
                    box('armor',Z,(2.64,4.81,3.49),.38)
                    box('orange',Z,(1.72,5.02,3.66),.34,tag='corner')
                    for s in S:
                        box('steel',(s*.94,0,0),(.22,4.95,3.61),.063,fine=True)
                        box('dark',(0,s*2.47,0),(1.42,.32,1.27),.07,fine=True)
                        box('led',(0,s*2.64,.26),(.88,.08,.13),fine=True)
        for s in S:
            octo('white',(s*9.7,0,0),1.47,13.47,'bridge')
            for x in (4.18,6.91,11.28,15.12):
                ring8('ti',(s*x,0,0),1.53,1.37,.16)
            for j in S: box('steel',(s*9.53,j*1.37,-.21),(12.73,.076,.12),fine=True)
            octo('white',(s*15.56,0,0),1.71,1.61)
        pipe('armor',Z,3.89,3.03,2.9,n=48)
        for a in ang(8):
            with frame(r=spin(a)): box('orange',(0,3.52,1.42),(1.48,.72,.29),.06)
    with frame(name='DockingTower'):
        for z,r,h,m in [(-1.94,2.79,.7,'steel'),(-.12,2.99,3.59,'armor'),(1.7,3.48,.39,'ti'),(2.14,3.01,.56,'orange'),(2.51,3.22,.21,'armor'),(2.92,2.32,.73,'ti'),(3.37,2.14,.23,'dark'),(3.75,1.53,.66,'armor')]:
            cyl(m,(0,0,z),r,h,n=32)
        port((0,0,4.06),Z,1.21)
        for a in ang(14):
            with frame(r=spin(a)):
                box('lights',(0,2.34,2.92),(.89,.085,.45),.038,fine=True)
        for s in S:
            # Short roots and outward-canted carbon heat rejection fins.
            box('armor',(s*1.68,0,-2.34),(2.02,1.16,.81),.13)
            box('fin',(s*2.07,0,-4.46),(2.11,.45,4.13),.071,ry(-s*9),tag='blade')
            for j in S:
                beam('ti',(s*1.72+j*1.04,0,-2.62),(s*2.38+j*1.04,0,-6.51),.061,fine=True)
        for a in ang(12):
            with frame(r=spin(a)):
                box('armor',(0,2.81,2.07),(.31,.67,.81),.086,fine=True)
                box('ti',(0,2.23,-2.19),(.57,.63,.59),.051,fine=True)
        cyl('steel',(2.57,1.16,4.26),.086,5.01,n=10,tag='mast')
        for z in (2.91,4.29,5.79): box('ti',(2.57,1.16,z),(.42,.28,.57),.052)
