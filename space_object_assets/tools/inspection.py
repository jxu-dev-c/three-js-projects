"""Near-only equipment. Use the same Z-up drafting frames and moving groups as the hulls."""
from parts import (S, X, Y, Z, ang, beam, box, cyl, frame, grille, lathe, pipe,
                   rail, rx, ry, spin)
import numpy as np


def plate(at, w, r=Z):
    # The outward (+Z) face has a dedicated registration stencil in UV1.
    box('armor', at, (w, w * .235, w * .026), w * .01, r, 'registry')


def lamp(at, w, r=Z):
    with frame(at, r):
        box('dark', Z, (w, w * .39, w * .27), w * .07, tag='shade')
        box('led', (0, 0, .14*w), (.81*w, .19*w, .058*w), tag='flood')


def line(points, radius, m='ti'):
    # Flared compression fittings at changes of direction.
    for i, (a, b) in enumerate(zip(points, points[1:])):
        beam(m, a, b, radius, tag='feedline')
        if i:
            d = np.subtract(b, a)
            beam('steel', a, a + d * min(.45, 3*radius/np.linalg.norm(d)),
                 radius * 1.51, tag='ferrule')


def panel(at, width, height, m='silver', r=Z, bolts=True):
    with frame(at, r):
        t = min(width, height)
        box('dark', Z, (width, height, t*.073), .022*t, tag='gasket')
        box(m, (0, 0, t*.041), (.963*width, .935*height, t*.083), .029*t, tag='skin')
        if bolts:
            for i in S:
                for j in S:
                    cyl('ti', (i*(width*.47-.07*t), j*(height*.45-.053*t), .088*t),
                        .04*t, .027*t, n=6, tag='stud')


def socket(at, r, size):
    with frame(at, r):
        cyl('dark', Z, size, size*.19, n=16)
        pipe('ti', (0, 0, size*.12), .89*size, .68*size, size*.21, n=16)
        cyl('glass', (0, 0, .13*size), .67*size, .1*size, n=16)
        for i in S:
            box('rail', (i*.79*size, 0, .23*size), (.19*size, .35*size, .07*size))


def ark():
    # Thermal return pipes, service panels and radial stiffeners on the bell.
    for a in ang(24):
        with frame(r=rx(a)):
            line([(-48.4, 0, 8.39), (-47.1, 0, 8.57), (-44.4, 0, 7.98),
                  (-41.3, 0, 6.66), (-40.2, 0, 5.31)], .103, 'hot')
            for x, h, tilt in [(-46.21, 8.22, 11), (-43.11, 7.33, 22)]:
                panel((x, 0, h), 2.64, 1.43, 'steel' if a % 45 else 'ti', ry(tilt), False)
            if a % 45 == 0:
                lamp((-40.45, 0, 5.88), .53, ry(35))
    for s in S:
        for j in S:
            y, z = s*2.62, j*2.29
            for end in S:
                x = -20.77 + 4.63*end
                cyl('hot', (x, y, z), .79, .55, X, 16)
                line([(x, y, z), (x+end*.91, y, z), (x+end*1.42, y, z+.94*j),
                      (x+end*3, y, z+.94*j)], .17)
            for i in range(7):
                with frame((-34.52+3.82*i, s*8.16, j*4.71), rx(180 if j < 0 else 0)):
                    for dx in (-1.69, 0, 1.69):
                        box('steel', (dx, 0, .04), (.058, 5.43, .074))
                    box('ti', (0, 2.6, .06), (3.58, .11, .13))
                    box('dark', (0, -2.52, .06), (3.07, .37, .16))
                    if i in (0, 6):
                        lamp((0, -2.52, .17), .67)
    for name, x in [('Habitat_A', -1.2), ('Habitat_B', 17.05)]:
        with frame((x, 0, 0), name=name):
            for i, a in enumerate(ang(36)):
                with frame(r=rx(a)):
                    # Split the repeating window bars into recessed bays.
                    for j in S:
                        box('steel', (0, j*.31, 13.059), (5.61, .075, .136))
                        box('dark', (j*2.77, 0, 13.04), (.23, .77, .15))
                        box('ti', (j*4.99, 0, 12.88), (.155, 1.58, .23))
                        for u in (-1.21, 1.21):
                            box('dark', (u, j*.63, 13.028), (2.34, .41, .097))
                            box(['armor', 'ti', 'steel', 'steel'][(i+int(u)+j//2) % 4],
                                (u, j*.63, 13.097), (2.27, .34, .081), .021)
                        if i % 3 == 0:
                            lamp((j*4.12, 0, 13.115), .44)
                        with frame((5.17*j, 0, 11.48), ry(90*j)):
                            panel((0, 0, 0), 1.19, 1.35, 'steel' if i % 3 else 'armor', bolts=False)
                    for u in (-1.54, 0, 1.54):
                        box('armor', (u, 0, 13.072), (.092, .52, .12))
                    if i % 6 == 0:
                        for s in S:
                            with frame((s*3.44, 0, 6.84), ry(90*s)):
                                grille(Z, (2.56, .79, .18), rows=4)
                                lamp((-1.47, 0, .07), .4)
                            line([(s*2.45, .92, 4.81), (s*2.45, 1.21, 5.39),
                                  (s*2.45, 1.21, 8.84)], .097)
    for a in ang(4):
        with frame(r=rx(a)):
            for x in (-33, -9, 8, 27):
                panel((x, 0, 3.07), 3.31, 1.91, 'armor', bolts=False)
            with frame((34.9, 0, 5.43), ry(20)):
                for j in S:
                    for x in (-1.61, 1.72):
                        panel((x, j*1.57, .02), 2.89, .81, 'white')
                plate((.29, 0, .07), 4.54)
            for j in S:
                line([(31.5, j*2.19, 5.67), (33.5, j*2.29, 5.01),
                      (37.4, j*2.22, 3.48), (38.8, j*1.43, 2.46)], .105)
            for x in (42.61, 44.7, 46.79):
                panel((x, 0, 2.27-(x-42.61)*.172), 1.87, 1.17, 'steel', ry(10))


def lab():
    for s in S:
        y = s*7.34
        for a in ang(8):
            with frame((0, y, 0), rx(a)):
                for x in (-7.86, .55, 11.72, 18.88, 24.82):
                    box('ti', (x, 0, 4.16), (.18, 3.37, .15), .032)
                    for j in S:
                        box('armor', (x, j*1.36, 4.22), (.32, .49, .16), .04)
                if a in (0, 180):
                    continue
                for k, x in enumerate([-4, 4.17, 15.3, 21.87]):
                    if (a == 90 and s < 0 or a == 270 and s > 0) and k == 1:
                        with frame((x, -.16 if a == 270 else .16, 4.19), spin(180 if a == 270 else 0)):
                            plate(Z, 4.91)
                            for side in S:
                                box('ti', (side*2.67, 0, .03), (.24, 1.18, .15), .038)
                    elif a in (90, 270) and k == 2:
                        grille((13.64, 0, 4.18), (2.71, 1.67, .21), rows=6)
                    else:
                        panel((x-1.29, .66, 4.14), 3.03, 1.4, 'white' if k%2 else 'silver')
                        panel((x+1.76, .64, 4.14), 2.44, 1.41, 'steel', bolts=False)
                    if a in (45, 135, 225, 315):
                        line([(x-2.73, -.68, 4.1), (x-2.47, -.68, 4.43),
                              (x+1.89, -.68, 4.43), (x+2.42, -.68, 4.09)], .069)
                        box('orange', (x+.1, -.68, 4.37), (.35, .38, .32), .044)
                if a in (45, 135, 225, 315):
                    socket((9.41, .22, 4.19), Z, 1.21)
                    lamp((7.74, -.89, 4.21), .61)
        for a in ang(12):
            with frame((27.12, y, 0), rx(a)):
                box('ti', (0, 0, 3.48), (.35, .36, .84), .073)
                if a % 90 == 0:
                    lamp((.22, 0, 3.31), .47, X)
        line([(-14, s*10.8, 3.91), (-14, s*10.8, 4.68),
              (-17, s*10.8, 4.68), (-17, s*9.41, 4.68)], .143, 'hot')
        for j in S:
            panel((-17.03, s*11.79, 1.89*j+1.21), 6.12, 1.41, 'orange', rx(-90*s))
    with frame(name='Canopy'):
        for y in (-6.45, 0, 6.45):
            for s in S:
                box('ti', (-17.1+3.47*s, y, 6.18), (.087, 6.26, .14))
                for j in S:
                    box('steel', (-17.1+1.78*s, y+j*1.04, 6.2), (3.39, .06, .09))
                    box('rail', (-17.1+.24*s, y+j*2.93, 6.22), (.26, .28, .14))


def resort():
    with frame(name='Habitat'):
        for a in ang(8):
            with frame(r=spin(a)):
                for i in range(-5, 6):
                    x = i*1.08
                    box('ti', (x, 18.04, 1.68), (.075, 1.99, .17))
                    for j in S:
                        panel((x, 18.04+j*1.52, 1.71), 1.0, .84,
                              'white' if i % 3 else 'silver', bolts=False)
                        box('dark', (x, 18.04+j*2.46, -.028), (.091, .21, 1.92))
                        box('steel', (x, 18.04+j*2.59, .03), (.086, .08, 1.83))
                with frame((7.4724, 18.04, 0), spin(-22.5)):
                    for j in S:
                        panel((j*.52, 0, 1.84), .51, 3.64, 'orange')
                        box('ti', (j*.93, 0, -1.82), (.12, 4.12, .13))
                    grille((0, 0, -1.88), (1.49, 3.29, .25), rx(180))
                    if a % 180 == 0:
                        plate((0, 0, 1.94), 3.13, spin(-90))
                    else:
                        for y in (-1.2, 1.2):
                            box('ti', (0, y, 1.93), (1.55, .14, .16), .034)
                        grille((0, 0, 1.89), (.93, 1.91, .19), rows=6)
                    for j in S:
                        lamp((0, j*2.08, 1.85), .35)
        for j in S:
            for x in (5.38, 8.09, 10.2, 12.71, 14.42):
                panel((j*x, 0, 1.37), 1.38, .94, 'silver', bolts=False)
            for k in S:
                line([(j*3.48, k*.61, .94), (j*4.18, k*.74, 1.44),
                      (j*14.41, k*.74, 1.44), (j*15.36, k*.61, 1.21)], .068)
    with frame(name='DockingTower'):
        for a in ang(16):
            with frame(r=spin(a)):
                panel((0, 2.99, .07), .83, 2.35, 'steel', rx(-90), False)
                box('armor', (0, 2.47, 3.25), (.36, .87, .17), .034)
                box('white', (0, 2.64, 3.39), (.91, .91, .17), .04)
                box('ti', (0, 2.41, 2.89), (.082, .17, .82))
                if a % 90 == 0:
                    lamp((0, 2.62, 3.5), .42)
        for s in S:
            for z in (-3.11, -4.41, -5.71):
                box('steel', (s*(2.07-(z+4.46)*.16), 0, z), (2.21, .54, .081), r=ry(-s*9))


def yard():
    for s in S:
        with frame(r=spin(180 if s > 0 else 0)):
            for x in (-19, -6.33, 6.33, 19):
                with frame((x, 0, 0)):
                    for j in S:
                        line([(j*.84, -6.79, 7.26), (j*1.32, -6.79, 7.51),
                              (j*1.32, -5.94, 7.51), (j*1.32, -5.94, 3.9)], .11, 'hot')
                        box('armor', (j*1.28, -5.94, 4.01), (.52, .62, .83), .1)
                        cyl('ti', (j*1.28, -5.94, .16), .148, 7.38, n=10)
                        for z in (-2.86, -.31, 2.24):
                            box('steel', (j*1.19, -6.17, z), (.42, .82, .31), .04)
                        cyl('dark', (j*1.05, -5.13, 7.37), .62, .39, X, 20)
                        socket((j*1.26, -5.13, 7.37), ry(j*90), .48)
                    grille((0, -5.52, 8.41), (1.47, 2.03, .18))
                    plate((0, -8.05, 6.97), 1.41, Y)
                    for z in (-4.57, 3.9):
                        box('steel', (0, -8.47, z), (2.84, .54, .32), .072)
                        lamp((0, -8.79, z), 1.11, Y)
                    # Flexible service loop and clamp head on the manipulator.
                    line([(.1, -6.01, 5.44), (.56, -5.69, 5.95), (1.44, -5.41, 5.98),
                          (3.37, -4.73, 5.11), (3.35, -4.51, 4.31)], .084, 'orange')
                    # The torch meets the upper diagonal stringer at radius 3.72.
                    beam('steel', (3.31, -4.27, 3.41), (3.31, -3.09, 2.91), .17)
                    beam('hot', (3.31, -3.09, 2.91), (3.31, -2.64, 2.64), .092)
                    cyl('armor', (3.25, -4.36, 3.85), .38, .61, n=12)
                    for dx in (-.25, .25):
                        box('ti', (3.25+dx, -4.32, 3.51), (.17, .32, .65), .049)
            for z in (-9.09, -8.82):
                beam('ti', (-29, -8.16, z), (29, -8.16, z), .094)
            for x in range(-26, 27, 4):
                box('armor', (x, -8.21, -8.98), (.38, .41, .72), .051)
                if (x+26) % 8 == 0:
                    lamp((x, -8.22, -5.94), .56, Y)
            for x in (-29, 29):
                panel((x, -8.39, -7.62), 1.83, 2.96, 'orange', Y)
                grille((x, -8.57, -7.44), (1.41, 1.92, .27), Y)


def transport():
    for a in ang(8):
        with frame(r=rx(a)):
            # Unfinished cargo bays expose the pressure spine and cable trays.
            for i in range(5):
                x = -14.2 + 6.6*i
                box('armor', (x, 0, .73), (5.04, .51, .27), .059)
                box('ti', (x, 0, .92), (4.89, .17, .14))
                if a % 90 == 45:
                    for j in S:
                        beam('steel', (x-2.82, j*.56, 3.29), (x+2.82, -j*.56, 3.29), .057)
                if a in (90, 270) and i in (1, 3):
                    panel((x, 0, 3.63), 4.89, 2.29, 'silver')
                    plate((x, 0, 3.88), 3.45, spin(180 if a == 270 else 0))
                if a == 0:
                    for j in S:
                        box('steel', (x+.7, j*1.16, 3.81), (3.84, .14, .19))
                    panel((x+.7, 0, 3.8), 2.77, 1.71, 'white', bolts=False)
            for x in np.linspace(-17.5, 15.5, 6):
                for j in S:
                    box('armor', (x, j*1.13, 3.86), (.92, .42, .25), .052)
                    cyl('ti', (x, j*1.13, 4.011), .129, .081, n=6)
            panel((19.25, 0, 3.15), 1.48, 1.87, 'white', ry(23))
            panel((21.37, 0, 2.21), 2.47, 1.31, 'silver', ry(24))
            if a % 90 == 0:
                lamp((17.94, 0, 3.47), .67)
    socket((23.61, 0, 0), X, .83)


def hub():
    for s in S:
        with frame((s*21.2, 0, 0)):
            for y in (-6, -2, 2, 6):
                for j in S:
                    panel((j*1.66, y, 2.56), 2.29, 3.31, 'white' if j*s > 0 else 'silver')
                    box('armor', (j*4.21, y, .19), (.17, 3.14, 1.99), .043)
                    grille((j*4.32, y, .19), (1.24, 2.31, .21), ry(j*90), 5)
                    lamp((j*2.97, y, 2.61), .41)
            for sign in S:
                with frame((0, sign*12.01, 0)):
                    for a in ang(8):
                        with frame(r=spin(a)):
                            box('steel', (0, 2.31, 2.97), (.91, .34, .19), .055)
                            for j in S:
                                box('rail', (j*.32, 2.32, 3.09), (.14, .33, .11))
                            if a % 90 == 0:
                                box('dark', (0, 2.82, 2.99), (1.21, .68, .23), .068)
                                lamp((0, 2.79, 3.14), .77)
                    with frame((0, sign*3.96, .96), rx(-sign*90)):
                        plate(Z, 3.26, spin(180 if sign > 0 else 0))
                    for j in S:
                        line([(j*2.01, sign*3.93, -.41), (j*2.01, sign*4.17, -.61),
                              (j*2.01, sign*4.17, -1.62), (j*2.01, sign*3.33, -1.62)], .093)
            for j in S:
                line([(j*3.06, -8, 2.59), (j*3.06, -7.31, 2.78),
                      (j*3.06, 7.31, 2.78), (j*3.06, 8, 2.59)], .087)
        with frame(r=spin(180 if s < 0 else 0)):
            for j in S:
                for i in range(4):
                    x = 9.05+i*2.31
                    panel((x, j*.97, 2.28), 1.93, 1.63, 'steel', bolts=False)
                    lamp((x, j*3.02, 1.72), .59, rx(-90*j))
                box('orange', (j*3.62, 0, 3.99), (.69, 5.45, .32), .077)
                for y in (-3, 3):
                    socket((j*3.56, y, 4.03), Z, .47)
            for z, w, d in [(-1.68, 16.3, 12.74), (.13, 16.74, 13.28), (1.93, 15.64, 12.5)]:
                for j in range(-5, 6):
                    box('ti', (j*(w-3)*.087, -d/2-.17, z), (.081, .23, 1.2))
                box('silver', (0, -d/2-.13, z+.64), (w-3.08, .48, .14))


def shuttle():
    for a in ang(24):
        with frame(r=rx(a)):
            line([(-12.55, 0, 3.47), (-12.32, 0, 3.51), (-10.89, 0, 3.12),
                  (-10.31, 0, 2.69)], .062, 'hot')
    for s in S:
        with frame(r=spin(180 if s > 0 else 0)):
            # Door dogs and skirt panels sit below the pressurised cabin.
            with frame((s*5.87, -5.46, -.19), Y):
                panel(Z, 1.83, 3.35, 'orange')
                socket((0, .54, .18), Z, .44)
                for j in S:
                    box('ti', (j*.62, -.94, .21), (.15, .58, .15), .045)
            plate((s*4.47, -5.43, 2.48), 3.71, Y)
            for i in range(4):
                panel((s*(3.24-i*2.06), -5.23, -1.47), 1.94, 1.07, 'steel', Y)
            for i in range(6):
                x = s*(3.46-i*1.46)
                box('dark', (x, -5.34, .62), (1.27, .29, .17), .062)
            line([(s*6.14, -3.64, -2.53), (s*5.16, -4.31, -2.81),
                  (-s*6.31, -4.31, -2.81), (-s*7.01, -3.76, -2.26)], .091)
        for x in (-6.44, -3.27, -.1, 3.07):
            box('ti', (x, s*2.25, 4), (.22, .41, .31), .058)
        panel((5.61, s*1.11, 3.36), 3.51, 1.94, 'white', ry(7))
        lamp((8.26, s*2.29, 3.14), .56)


def orion():
    # A shielded receiver and alignment rings on the feed.
    for a in ang(6):
        with frame(r=spin(a)):
            box('silver', (0, 1.13, 10.41), (.31, .14, .76), .041)
            box('rail', (0, 1.23, 10.6), (.27, .09, .12))
    pipe('hot', (0, 0, 10.13), 1.26, 1.06, .11, n=24)
    # Mesh reflector feed, circular tension bands and coaxial downlinks.
    for radius, h in ((3.92, 2.51), (6.01, 3.19), (8.09, 4.15), (9.97, 5.36)):
        pipe('steel', (0, 0, h), radius, radius-.069, .082, n=64)
    for a in ang(3):
        with frame(r=spin(a)):
            line([(.24, 6.52, 3.59), (.31, 6.24, 4.13), (.31, .98, 9.61),
                  (.12, .56, 9.68)], .052, 'hot')
            for y in (2.2, 3.7, 5.2):
                box('steel', (.11, y, 9.79-(y-.54)*1.035), (.71, .24, .32), .07, rx(45))
    for a in ang(6):
        with frame(r=spin(a)):
            grille((6.59, .39, -2.46), (2.4, 1.94, .22), X, 6)
            with frame(r=spin(30)):
                line([(5.71, .07, .91), (6.05, .06, .31), (6.05, .06, -4.58),
                      (5.62, .07, -4.94)], .1, 'hot')
                for z in (.34, -2.14, -4.41):
                    box('ti', (5.92, .07, z), (.59, .49, .25), .08)
                with frame((5.84, -1.36, -1.79), ry(90)):
                    plate(Z, 3.66, spin(180))
                lamp((5.79, -1.33, .36), .79, X)
            box('armor', (4.41, 0, -5.84), (1.79, 1.54, .64), .16)
            pipe('hot', (4.41, 0, -6.83), .57, .45, .16, n=14)
    for s in S:
        with frame(r=spin(180 if s < 0 else 0)):
            for y in S:
                line([(7.23, y*.72, -1.54), (8.19, y*.82, -1.42),
                      (11.61, y*.33, -1.42), (12.49, y*1.91, -1.53)], .113)
            with frame((0, 0, -1.56), name='Wing_R' if s > 0 else 'Wing_L'):
                for i in range(4):
                    x = 14.48+i*4.66
                    for j in S:
                        box('steel', (x, j*3.54, .18), (4.47, .12, .24))
                        box('rail', (x-2.2, j*3.23, .27), (.37, .31, .16))
                        box('ti', (x, j*1.17, .246), (4.34, .061, .049))
                        beam('ti', (x-2.21, 0, -.21), (x+2.21, j*3.47, -.21), .064)
                    box('silver', (x, 0, .233), (.083, 6.96, .073))


def juno():
    with frame((-16, 0, 0)):
        for a in ang(12):
            with frame(r=spin(a)):
                beam('steel', (0, 2.11, 6.31), (0, 6.44, 7.21), .082)
                box('ti', (0, 6.54, 7.33), (.56, .32, .28), .067)
        pipe('ti', (0, 0, 7.39), 6.65, 6.43, .16, n=64)
        for radius in (2.53, 5.13):
            pipe('silver', (0, 0, 7.48), radius, radius-.061, .051, n=52)
        for s in S:
            with frame(r=spin(180 if s > 0 else 0)):
                panel((0, -5.34, 4.57), 5.19, 3.32, 'foil')
                box('hot', (0, -5.51, 4.88), (.16, 3.34, .19))
                for j in S:
                    box('steel', (2.44*j, -5.33, 4.7), (.24, 3.47, .37))
                    cyl('dark', (2.44*j, -5.33, 5.03), .53, .41, n=16)
                    socket((2.44*j, -5.33, 5.23), Z, .46)
                    line([(j*2.41, -5.31, 5.09), (j*3.46, -5.31, 5.36),
                          (j*5.01, -.63, 5.36), (j*5.01, .09, 4.41)], .137, 'hot')
            with frame((3.14, 9.49*s, 1.83), rx(-s*90)):
                plate(Z, 3.63, spin(180 if s > 0 else 0))
            for j in S:
                line([(-9.64, j*1.74, s*3.04), (-10.54, j*2.24, s*3.14),
                      (-13.89, j*2.24, s*3.14), (-14, j*2.24, s*2.21)], .151)
            panel((-2.44, s*8.64, .07), 1.89, 4.31, 'silver', rx(-s*90))
            lamp((-2.89, s*8.41, 3.09), .83, rx(-s*90))
        for z in (-7.26, -7.83, -8.38, -8.91, -9.38):
            r = 1.17+(-z-7.26)*.109
            pipe('ti', (0, 0, z), r+.09, r-.13, .083, n=24)
    with frame(name='Magnetometer'):
        for i in range(11):
            x = -5.49+36.3*(1-(1-i/10)**1.42)
            r = 2.34-1.99*(i/10)**1.26
            for a in ang(3):
                with frame(r=rx(a)):
                    beam('ti', (x, 0, r), (x, 0, .16), .048)
                    cyl('hot', (x, 0, r), .31, .23, X, 10)
            cyl('orange', (x, 0, 0), .27, .41, X, 10)
        beam('ti', (-5.49, 0, 0), (30.56, 0, 0), .118)
        for s in S:
            socket((31.27, s*.94, 0), rx(-s*90), .48)


def mine():
    # Hoist drives, bearings, roof cyclones and a double pipe rack to the silo.
    for s in S:
        for x in (-21.39, -18.51):
            if s < 0:
                cyl('steel', (x, 0, 20.77), .61, 3.39, Y, 20)
                for y in (-1.45, 0, 1.45):
                    cyl('dark', (x, y, 20.77), .72, .19, Y, 20)
            socket((x, s*1.72, 20.77), rx(-s*90), .42)
        lamp((-19.95, s*2.72, 20.02), 1.37, rx(-90*s))
        for z in (5.01, 9.46, 13.74, 17.46):
            for j in S:
                box('orange', (-19.95+j*2.66, s*3.41, z), (1.03, .37, .41), .073)
                lamp((-19.95+j*2.66, s*3.51, z-.15), .61, rx(-s*123))
        for i in range(3):
            z = 5.71+i*.47
            line([(9.41, s*4.89, z), (10.26, s*5.48, z), (15.37, s*5.48, z),
                  (17.71, s*3.39, z), (17.71, s*3.39, 10.79+i*.51),
                  (18.59, s*3.39, 11.57+i*.51), (21.86, s*3.39, 11.57+i*.51)],
                 .151, 'ti' if i != 1 else 'hot')
        for x in (10.71, 13.31, 15.13):
            box('armor', (x, s*5.39, 6.17), (.29, .63, 1.67), .044)
        for x in (5.51, 7.84, 10.19, 12.54, 14.89):
            panel((x, s*5.13, 7.31), 2.23, 1.12, 'orange', rx(-90*s))
        with frame((12.32, s*5.23, 4.38), rx(-90*s)):
            plate(Z, 4.49, spin(180 if s > 0 else 0))
        lamp((2.01, s*5.49, 5.79), 1.71, rx(-s*117))
        line([(1.08, s*1.61, 8.36), (1.08, s*1.61, 9.18),
              (1.78, s*1.61, 9.68), (3.56, s*1.61, 9.68),
              (3.56, s*1.61, 8.79)], .24)
    for x in (4.51, 9.19, 13.91):
        for j in S:
            cyl('armor', (x+j*.94, -2.27, 8.54), .85, .56, n=20)
            pipe('ti', (x+j*.94, -2.27, 8.89), .78, .57, .24, n=20)
            cyl('dark', (x+j*.94, -2.27, 8.85), .58, .12, n=20)
    with frame((24.56, .47, 0)):
        for a in ang(16):
            with frame(r=spin(a)):
                for z in (10.48, 16.23):
                    box('steel', (0, -5.07, z), (.119, .14, 3.21))
                if a % 90 == 0:
                    plate((0, -5.14, 13.61), 3.54, Y)
                if a % 90 == 45:
                    lamp((0, -5.08, 17.44), .74, rx(129))
        for s in S:
            rail((-4.79, s*5.58, 15.79), (4.79, s*5.58, 15.79), .91)
            box('fin', (0, s*5.27, 15.68), (9.89, 1.06, .29))
    for x in (-.83, 2.61, 4.27):
        box('dark', (x, -5.14, 6.76), (1.43, .31, .97), .064)
        box('warm', (x, -5.32, 6.76), (1.27, .11, .77), .032)


def base():
    for s in S:
        with frame(r=spin(180 if s < 0 else 0)):
            plate((4.56, -.97, 6.44), 3.09)
            for j in S:
                panel((4.58, j*2.08, 6.42), 2.69, 1.07, 'silver')
                line([(3.17, j*2.93, 6.39), (3.58, j*2.93, 6.77),
                      (5.88, j*2.93, 6.77), (6.91, j*1.76, 6.77),
                      (6.91, j*1.76, 6.37)], .089)
                with frame((4.96, j*3.91, 5.47), rx(-j*58)):
                    panel(Z, 2.17, 1.39, 'white')
                    lamp((0, -.51*j, .19), .96, rx(-j*45))
                for k in S:
                    box('steel', (5.02+k*.36, j*4.62, 4.31), (.062, .09, .81))
                    box('warm', (5.02+k*.54, j*4.618, 4.31), (.24, .031, .58))
                # Knee joints, flex hoses and locking collars.
                line([(6.61, j*4.36, 2.71), (6.31, j*4.89, 2.32),
                      (6.91, j*5.47, 1.43), (8.11, j*5.86, .71)], .081, 'hot')
                for k in S:
                    socket((6.68+k*1.04, j*3.91, 2.52), ry(k*90), .31)
                panel((3.31, j*4.51, 3.94), .84, 1.06, 'steel', rx(-90*j))
            grille((6.95, 0, 6.45), (1.65, 2.97, .21), rows=11)
            for x in (3.14, 4.09, 5.04, 5.99):
                box('ti', (x, 0, 2.04), (.17, 7.21, .61), .036)
            for j in S:
                cyl('ti', (1.68, j*2.47, 6.91), .39, .29, n=14)
                socket((1.68, j*2.47, 7.11), Z, .28)
        line([(s*1.89, -4.89, 5.91), (s*1.89, -5.56, 5.99),
              (s*1.21, -5.56, 6.53), (s*.69, -5.11, 6.53)], .072)
        for z in (3.26, 5.46):
            box('rail', (s*1.21, -5.36, z), (.37, .22, .16), .041)
    with frame((11.73, 0, 0), name='IceDrill'):
        for s in S:
            line([(-1.54, s*.67, 2.86), (-1.54, s*.67, 5.46),
                  (-.82, s*.67, 6.79), (0, s*.67, 6.79)], .067, 'hot')
            for z in (3.83, 7.61):
                socket((0, s*.77, z), rx(-s*90), .24)
            lamp((0, s*.79, 7.32), .71, rx(-s*128))
        for z in (4.46, 4.93, 5.4, 5.87, 6.34, 6.81):
            box('steel', (0, 0, z), (1.09, .97, .11), .025)
    lamp((0, -5.28, 6.06), 1.34, rx(127))


def equip(id):
    {'PRX-01': ark, 'STN-01': lab, 'STN-02': resort, 'STN-03': yard,
     'STN-03A': transport, 'LNA-01': orion, 'LNA-02': hub, 'LNA-02A': shuttle,
     'LNA-03': mine, 'JOV-01': base, 'JOV-02': juno}[id]()
