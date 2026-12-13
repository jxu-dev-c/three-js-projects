"""Second UV set for inspection. Bake large facets in metres and retain vertex AO on small parts."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import parts as P


def project_faces(parts, uv1, scale):
    # The large flat skin of each machined part can have its own chart. Keep
    # curved surfaces and sub-texel fittings on the shared neutral sample.
    charts = []
    lamps = []
    for name, g, m, pos, normal, local in parts:
        uv = np.full((*local.shape[:2], 2), (.85, .055))
        uv1.setdefault(g, []).append(uv)
        if m in ('led', 'warm', 'lights'):
            lamps.append((pos.mean((0, 1)), np.ptp(local, axis=(0, 1)).max(), m != 'led'))
            continue
        if name.startswith('registry_'):
            front = (local[:, :, 2] > local[:, :, 2].max() - 1e-4).all(axis=1)
            xy = local[front, :, :2]
            uv[front] = ((xy - xy.min((0, 1))) / np.ptp(xy, axis=(0, 1))) * [.46, -.098] + [.014, .11]
            continue
        if np.sort(np.ptp(local, (0, 1)))[1] * scale < 5:
            continue
        a, b, c = local.transpose(1, 0, 2)
        cross = np.cross(b-a, c-a)
        area = np.linalg.norm(cross, axis=1)
        selected = np.flatnonzero(area*scale**2 > 16)
        if not len(selected):
            continue
        N = cross / np.maximum(area[:, None], 1e-15)
        planes = np.column_stack([N, (N*(a-a[0])).sum(1)])
        _, group = np.unique(planes[selected].round(4), axis=0, return_inverse=True)
        for i in range(group.max()+1):
            faces = selected[group == i]
            first = faces[0]
            if np.min(normal[faces] @ normal[first, 0]) < .995:
                continue
            n = N[first]
            axis = np.eye(3)[np.argmin(abs(n))]
            t = np.cross(axis, n)
            t /= np.linalg.norm(t)
            basis = np.array([t, np.cross(n, t)])
            points = (local[faces] - a[first]) @ basis.T
            lo = points.min((0, 1))
            size = points.max((0, 1)) - lo
            if min(size)*scale < 5 or area[faces].sum()*scale**2 < 170:
                continue
            xyz = basis @ P.meta[name][2].T
            world = xyz[:, [0, 2, 1]] * [1, 1, -1]
            charts.append((size, (points-lo)/size, uv, faces,
                           pos[first, 0]+lo @ world, world*size[:, None], normal[first, 0]))
    return charts, lamps


def layout(charts, side):
    # Deterministic shelves. Sort longest edge vertically to waste less space
    # on the long, thin underside of a rail or flange.
    scale = side * .79 / np.sqrt(sum(np.prod(c[0]) for c in charts))
    order = sorted(charts, key=lambda chart: -max(chart[0]))
    while True:
        x, y, row, result = 0, side//8, 0, []
        for size, uv, out, faces, origin, basis, normal in order:
            if size[0] > size[1]:
                size, uv, basis = size[::-1], uv[..., ::-1], basis[::-1]
            w, h = np.maximum(3, np.ceil(size*scale).astype(int))
            if x+w+6 > side:
                x, y, row = 0, y+row, 0
            if y+h+6 > side:
                scale *= .92
                break
            result.append((x+3, y+3, w, h, uv, out, faces, origin, basis, normal))
            x += w+6
            row = max(row, h+6)
        else:
            return result


def lighting(scene, pos, normal, reach, lamps):
    # Low-discrepancy cosine-weighted hemisphere. Short-range visibility is
    # deliberately independent of the sun and the camera.
    src = np.ascontiguousarray(pos + normal*reach*.001, 'f')
    blocked = np.zeros(len(pos))
    weights = blocked.copy()
    for i in range(48):
        z = (i+.5)/48
        a = i*2.39996323
        r = np.sqrt(1-z*z)
        d = np.array([np.cos(a)*r, np.sin(a)*r, z])
        dot = (normal*d).sum(1)
        rays = np.ascontiguousarray(np.where((dot<0)[:, None], -d, d), 'f')
        dist = scene.run(src, rays, query='DISTANCE')
        blocked += np.maximum(1-dist/reach, 0)*abs(dot)
        weights += abs(dot)
    ao = np.clip(1-.93*blocked/weights, .1, 1)
    # Finite work lights and cabin windows; reject samples shadowed by a
    # neighbouring plate. Store the two colours separately for HDR decoding.
    centers, widths, amber = map(np.array, zip(*lamps))
    power = np.zeros((len(src), 2))
    for idx in cKDTree(centers).query(src, k=min(4, len(centers)))[1].T:
        delta = centers[idx]-src
        dist = np.linalg.norm(delta, axis=1)
        rays = np.ascontiguousarray(delta/np.maximum(dist[:, None], .00001), 'f')
        angle = (rays*normal).sum(1)
        width = widths[idx]
        use = np.where((angle > 0) & (dist < width*5))[0]
        hit = scene.run(src[use], rays[use], query='DISTANCE')
        use = use[hit >= dist[use] - width[use]*.27]
        warm = amber[idx[use]].astype(int)
        d = dist[use]/width[use]
        power[use, warm] += angle[use] * np.maximum(1-d*.2, 0)**2 / (.34+d*d)
    return np.column_stack([ao, np.sqrt(np.minimum(1, power))])


def stencil(image, id):
    # Keep generous mip gutters around the lettering and the neutral sample.
    n = image.width
    text = Image.new('L', (512, 128))
    ink = ImageDraw.Draw(text)
    path = '/System/Library/Fonts/Menlo.ttc'
    font = ImageFont.truetype(path if Path(path).exists() else 'DejaVuSansMono.ttf', 71)
    ink.text((252, 68), id, anchor='mm', font=font, fill=235, stroke_width=2)
    for j in range(3):
        x = 49+12*j
        ink.polygon([(x, 89), (x+8, 89), (x+22, 37), (x+14, 37)], fill=220)
    for y in (23, 102):
        ink.line((36, y, 477, y), fill=135, width=2)
    for k in range(9):
        ink.line((434+k*5, 38, 434+k*5, 88), fill=215, width=1+k%3)
    image.paste((255, 0, 255), (0, 0, n//2, n//8), text.resize((n//2, n//8)))


def bake_surfaces(id, parts, cache):
    side = 1536 if id in ('PRX-01', 'STN-02', 'STN-03') else 1024
    geometry = np.ascontiguousarray(np.concatenate([p[3] for p in parts]), 'f')
    span = max(np.ptp(geometry, axis=(0, 1)))
    uv1 = {}
    charts, lamps = project_faces(parts, uv1, side/span*2.4)
    atlas = layout(charts, side)
    positions, normals = [], []
    for x, y, w, h, uv, out, faces, origin, basis, normal in atlas:
        out[faces] = (uv*[w-1, h-1]+[x+.5, y+.5])/side
        u, v = np.meshgrid(np.linspace(.005, .995, w), np.linspace(.005, .995, h))
        samples = np.stack([u.ravel(), v.ravel()], 1)
        positions.append(origin + samples @ basis)
        normals.append(np.broadcast_to(normal, (w*h, 3)))
    scene = EmbreeScene()
    mesh = TriangleMesh(scene, geometry)
    data = lighting(scene, np.concatenate(positions), np.concatenate(normals), span*.06, lamps)
    image = np.zeros((side, side, 3), 'f')
    image[:, :, 0] = 1
    cursor = 0
    for x, y, w, h, *_ in atlas:
        chart = data[cursor:cursor+w*h].reshape(h, w, 3)
        chart = gaussian_filter(chart, (.5, .5, 0))
        image[y-3:y+h+3, x-3:x+w+3] = np.pad(chart, ((3, 3), (3, 3), (0, 0)), 'edge')
        cursor += w*h
    out = Image.fromarray(np.uint8(image*255))
    stencil(out, id)
    out.save(cache/(id+'-light.jpg'), quality=93, subsampling=0, optimize=True)
    np.concatenate([np.concatenate(uvs) for uvs in uv1.values()]).astype('<f4').tofile(cache/(id+'.uv1'))
    print(id, len(atlas), 'charts,', len(data), 'irradiance samples', flush=True)
