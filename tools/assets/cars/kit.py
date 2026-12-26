"""What is bolted onto a car: trim that follows the bodywork, lamps, wheels, wipers and the cabin."""
import bmesh, bpy, math
from mathutils import Vector
from .core import B, beam, block, finish, hoop, join, lathe, material, rod

BOTH = (1, -1)
EYES = {'side': (lambda a, b, m: (B(3 * m, b, a), B(-m, 0, 0))), 'front': (lambda a, b, m: (B(a * m, b, 6), B(0, 0, -1))), 'rear': (lambda a, b, m: (B(a * m, b, -6), B(0, 0, 1))), 'top': (lambda a, b, m: (B(a * m, 4, b), B(0, -1, 0)))}


class Skin:
    """The finished shell, which trim is laid upon."""

    def __init__(self, shell):
        self.tree = shell.tree()

    def at(self, a, b, view='side', mirror=1):
        eye, way = EYES[view](a, b, mirror); point, normal, *_ = self.tree.ray_cast(eye, way)
        return (point, normal) if point else None

    def strip(self, mat, points, view='side', width=0.02, thick=0.01, both=True, closed=False, round_=1, step=0.05):
        """A moulding of the given width along a polyline seen from one side. It keeps to the surface."""
        made = []
        for m in BOTH if both else (1,):
            path = list(points)
            for _ in range(round_):  # corners are cut twice, as bent metal would be
                ends = zip(path, path[1:] + ([path[0]] if closed else [])); soft = [q for (a, b), (c, d) in ends for q in ((a * 0.8 + c * 0.2, b * 0.8 + d * 0.2), (a * 0.2 + c * 0.8, b * 0.2 + d * 0.8))]
                path = soft if closed else [path[0], *soft, path[-1]]
            if closed: path.append(path[0])
            dense = [path[0]]
            for (a, b), (c, d) in zip(path, path[1:]):
                n = max(1, math.ceil(math.hypot(c - a, d - b) / step)); dense += [(a + (c - a) * k / n, b + (d - b) * k / n) for k in range(1, n + 1)]
            hits = [h for h in (self.at(a, b, view, m) for a, b in dense) if h]
            if len(hits) < 2: continue
            spots, norms = [h[0] for h in hits], [h[1] for h in hits]; n = len(hits); bm = bmesh.new(); rows = []
            for i in range(n):
                before, after = spots[(i - 1) % (n - 1) if closed else max(0, i - 1)], spots[(i + 1) % (n - 1) if closed else min(n - 1, i + 1)]
                out = sum(norms[max(0, i - 2):i + 3], Vector()).normalized(); along = (after - before).normalized(); across = out.cross(along).normalized()
                rows.append([bm.verts.new(spots[i] + across * width * a + out * thick * b) for a, b in ((-0.5, -0.5), (-0.5, 0.5), (-0.3, 1), (0.3, 1), (0.5, 0.5), (0.5, -0.5))])
            for p, q in zip(rows, rows[1:]):
                for j in range(5): bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
            if not closed: bm.faces.new(rows[0]); bm.faces.new(rows[-1])
            made.append(finish(bm, 'strip', mat))
        return made

    def set_on(self, mat, a, b, size, view='side', both=True, sink=0.3, round_=0.012, tilt=0.0):
        """Blocks standing on the surface: handles, badges, repeaters."""
        made = []
        for m in BOTH if both else (1,):
            hit = self.at(a, b, view, m)
            if not hit: continue
            p, n = hit; o = block(mat, (0, 0, 0), (size[0], size[1], size[2]), round_)
            up = Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((0, 1, 0)); right = up.cross(n).normalized(); rise = n.cross(right).normalized()
            from mathutils import Matrix
            turn = Matrix((right, rise, n)).transposed().to_4x4(); o.matrix_world = Matrix.Translation(p + n * size[2] * (0.5 - sink)) @ turn @ Matrix.Rotation(tilt * m, 4, 'Z') @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
            made.append(o)
        return made


def bowl(mat, x, h, z, radius, depth=0.05, light='drl', core=0.34):
    """A reflector with its bulb, facing the nose (or the tail when depth is negative)."""
    way = 1 if depth > 0 else -1; d = abs(depth); profile = [(radius, 0), (radius * 0.93, -0.004), (radius * 0.8, -d * 0.42), (radius * 0.58, -d * 0.76), (radius * core, -d)]
    dish = lathe(profile, mat, 22); lamp = lathe([(radius * core * 1.05, -d * 0.97), (radius * core * 0.7, -d * 0.7), (0.0001, -d * 0.6)], light, 14)
    for o in (dish, lamp): o.data.flip_normals()  # seen from the open side, and the game draws only fronts
    for o in (dish, lamp): o.rotation_euler = (0, 0, -math.pi / 2 * way); o.location = B(x, h, z)
    return [dish, lamp]


def wheel(radius, width, style='alloy', count=5, rim=0.7):
    """Outer face towards +x. `alloy` has open spokes, `cover` a plastic hub cap, `steel` a pressed disc with holes."""
    R, rr, w = radius, radius * rim, width / 2
    tyre = [(rr * 0.985, -w * 0.86), (rr * 1.04, -w * 0.97), (rr * 1.1, -w * 0.985), (rr * 1.12, -w * 1.02), (R * 0.88, -w * 1.03), (R * 0.95, -w * 0.96), (R * 0.985, -w * 0.84), (R * 0.997, -w * 0.7)]
    grooves = [q for g in (-0.45, -0.15, 0.15, 0.45) for q in ((R, w * (g - 0.05)), (R - 0.009, w * (g - 0.04)), (R - 0.009, w * (g + 0.04)), (R, w * (g + 0.05)))]
    made = [lathe(tyre + grooves + [(r, -x) for r, x in reversed(tyre)], 'rubber', 44)]
    made.append(lathe([(rr * 0.98, w * 0.86), (rr * 1.03, w * 0.93), (rr * 0.99, w * 0.95), (rr * 0.955, w * 0.86), (rr * 0.93, w * 0.62), (rr * 0.88, w * 0.1), (rr * 0.88, -w * 0.8)], 'rim', 40))
    made += [lathe([(0.0001, -w * 0.3), (rr * 0.9, -w * 0.3)], 'gap', 24)]
    if style == 'steel':
        made.append(lathe([(0.0001, w * 0.72), (0.05, w * 0.72), (0.062, w * 0.6), (rr * 0.36, w * 0.42), (rr * 0.52, w * 0.58), (rr * 0.72, w * 0.62), (rr * 0.84, w * 0.4), (rr * 0.93, w * 0.36)], 'rim', 36))
        for i in range(count * 2):
            a = 2 * math.pi * i / (count * 2); hole = lathe([(0.0001, 0.004), (rr * 0.085, 0.004), (rr * 0.1, -0.006)], 'gap', 10); hole.location = Vector((w * 0.58, math.cos(a) * rr * 0.74, math.sin(a) * rr * 0.74)); hole.rotation_euler = (a, 0, 0); made.append(hole)
    else:
        made.append(lathe([(0.03, w * 0.05), (rr * 0.74, w * 0.05), (rr * 0.74, -w * 0.05), (0.03, -w * 0.05)], 'disc', 32))
        made += [lathe([(0.0001, w * 0.86), (0.024, w * 0.86), (0.032, w * 0.82), (0.036, w * 0.6)], 'trim' if style == 'alloy' else 'silver', 18), lathe([(0.034, w * 0.78), (0.066, w * 0.72), (0.08, w * 0.4)], 'rim', 24)]
        for i in range(count):
            wide = 0.026 if style == 'alloy' else 0.034; bm = bmesh.new(); a = 2 * math.pi * i / count; c, s = math.cos(a), math.sin(a); rows = []
            for k in range(7):
                t = k / 6; r = 0.05 + (rr * 0.955 - 0.05) * t; half = wide * (1.25 - 0.55 * math.sin(math.pi * t * 0.8) + 0.75 * t * t); x = w * (0.7 + 0.16 * math.sin(math.pi * min(1, t * 1.05)) + 0.04 * t)
                rows.append([bm.verts.new((xx, r * c - o * s, r * s + o * c)) for xx, o in ((x - 0.034, -half * 1.15), (x - 0.005, -half), (x, -half * 0.72), (x - 0.008, 0), (x, half * 0.72), (x - 0.005, half), (x - 0.034, half * 1.15))])
            for p, q in zip(rows, rows[1:]):
                for j in range(6): bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
            made.append(finish(bm, 'spoke', 'rim'))
            b = a + math.pi / count; caliper = None
    for i in range(5):  # wheel nuts
        a = 2 * math.pi * (i + 0.5) / 5; made.append(block('chrome', (w * 0.78 if style != 'steel' else w * 0.68, math.sin(a) * 0.05, -math.cos(a) * 0.05), (0.018, 0.013, 0.013), 0.003, segments=1))
    if style == 'alloy': made.append(block('dark', (w * 0.12, rr * 0.55, 0), (0.06, rr * 0.3, rr * 0.5), 0.02))
    return join(made, 'wheel')


def mirror_pair(mat, x, h, z, size=(0.19, 0.13, 0.1), arm=0.1):
    made = []
    for s in BOTH:
        made += [block(mat, (s * x, h, z), size, min(size) * 0.42, (0, s * 0.16, 0), 4), block('trim', (s * (x - size[0] * 0.5 - arm * 0.35), h - size[1] * 0.34, z + 0.005), (arm + 0.05, 0.03, 0.06), 0.012), block('disc', (s * x, h, z - size[2] * 0.5), (size[0] * 0.84, size[1] * 0.78, 0.008), 0.003, (0, s * 0.16, 0))]
    return made


def cabin(width, floor, hips, dash, rows, wheel_at=(0.37, 0.92, 0.46), seat='seat', length=2.2, middle=-0.25, belt=0.9):
    """Dashboard with a hood over the dials, steering wheel, console, door cards, pillars' inner side and seats."""
    x, h, z = wheel_at; half = width - 0.09
    made = [block('inside', (0, floor, middle), (width * 1.85, 0.05, length), 0.02), block('inside', (0, dash[0] - 0.12, dash[1] + 0.12), (half * 2, 0.26, 0.36), 0.07, segments=3), block('dark', (0, dash[0] + 0.005, dash[1] + 0.2), (half * 1.96, 0.05, 0.4), 0.022, segments=3), block('inside', (x, dash[0] + 0.05, dash[1] + 0.04), (0.36, 0.1, 0.2), 0.045, segments=3), block('lamp', (x, dash[0] + 0.035, dash[1] - 0.052), (0.28, 0.065, 0.012), 0.01)]
    made += [block('dark', (0, dash[0] - 0.1, dash[1] - 0.075), (0.24, 0.2, 0.03), 0.012), block('lamp', (0, dash[0] - 0.05, dash[1] - 0.094), (0.19, 0.055, 0.01), 0.004), block('silver', (0, dash[0] - 0.14, dash[1] - 0.093), (0.17, 0.012, 0.012), 0.003), block('inside', (0, floor + 0.17, dash[1] - 0.5), (0.22, 0.3, 0.95), 0.05), beam('dark', (0, floor + 0.3, dash[1] - 0.3), (0, floor + 0.46, dash[1] - 0.34), 0.011), block('dark', (0, floor + 0.48, dash[1] - 0.345), (0.05, 0.06, 0.05), 0.02)]
    made += [block('lamp', (-half * 0.62, dash[0] - 0.05, dash[1] - 0.063), (0.13, 0.05, 0.012), 0.006), block('trim', (0, belt + 0.42, dash[1] - 0.12), (0.22, 0.06, 0.025), 0.018)]
    ring = hoop('trim', (0, 0, 0), 0.18, 0.016, segments=30); parts = [ring, block('trim', (0, 0, 0.01), (0.13, 0.11, 0.04), 0.03, segments=3), block('trim', (0, -0.01, 0.005), (0.33, 0.035, 0.02), 0.008), block('trim', (0, -0.09, 0.005), (0.045, 0.16, 0.02), 0.008)]
    steer = join(parts, 'steer'); steer.rotation_euler = (-0.42, 0, 0); steer.location = B(x, h, z); made += [steer, beam('trim', (x, h, z), (x, h - 0.12, z + 0.24), 0.028)]
    for s in BOTH:
        made += [block('inside', (s * (width - 0.055), belt - 0.33, middle), (0.05, 0.6, length * 0.92), 0.02), block(seat, (s * (width - 0.09), belt - 0.27, middle + 0.4), (0.03, 0.12, 0.6), 0.012)]
        made += [block('trim', (s * (width - 0.1), belt - 0.18, middle + 0.4 + k), (0.05, 0.025, 0.24), 0.01) for k in (0.0, -0.85)]
    for i, r in enumerate(rows):
        if i == 0:
            for s in BOTH: made += [block(seat, (s * x, hips, r), (0.5, 0.15, 0.52), 0.06, (-0.1, 0, 0), 3), block(seat, (s * x, hips + 0.37, r - 0.3), (0.48, 0.64, 0.13), 0.055, (0.24, 0, 0), 3), block(seat, (s * x, hips + 0.74, r - 0.4), (0.26, 0.17, 0.09), 0.04, (0.2, 0, 0), 3)] + [block(seat, (s * x + k * 0.22, hips + 0.34, r - 0.25), (0.07, 0.5, 0.13), 0.03, (0.24, 0, 0)) for k in BOTH]
        else: made += [block(seat, (0, hips, r), (width * 1.56, 0.15, 0.5), 0.06, (-0.1, 0, 0), 3), block(seat, (0, hips + 0.35, r - 0.3), (width * 1.54, 0.6, 0.13), 0.055, (0.26, 0, 0), 3)] + [block(seat, (s * x, hips + 0.7, r - 0.4), (0.25, 0.14, 0.08), 0.035, (0.2, 0, 0)) for s in BOTH]
    return made


def underside(nose, tail, wheels, low, half, pipe=0.42):
    """What shows below the sills: axles, an exhaust and a dark floor."""
    made = [block('gap', (0, low + 0.04, (nose + tail) / 2), (half * 1.5, 0.06, (nose - tail) * 0.84), 0.02)] + [rod('dark', (0, low + 0.1, z), 0.035, half * 1.7, 'x', 10) for z in wheels]
    return made + [beam('steel', (pipe * 0.7, low + 0.03, tail + 1.0), (pipe, low + 0.075, tail + 0.2), 0.024), rod('chrome', (pipe, low + 0.08, tail + 0.12), 0.027, 0.17), rod('gap', (pipe, low + 0.08, tail + 0.033), 0.021, 0.008)]


def lenses(shell):
    """Clear covers where the lamps were cut into the shell."""
    made = []
    for faces in shell.panes:
        bm = bmesh.new()
        for f in faces: bm.faces.new([bm.verts.new(v) for v in f])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); made.append(finish(bm, 'lens', 'lens'))
    return made
