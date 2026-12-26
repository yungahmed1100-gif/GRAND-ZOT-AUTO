"""The shell every car is cut from, and the parts they share.

An original design: every car is one smooth shell skinned over a table of named curves. Windows, lamps, grilles and panel
gaps are polygons cut into that shell, so they always follow its surface.
Authoring frame: x right, h up, z towards the nose, in metres. Blender gets (x, -z, h), which glTF turns back into the game's frame.
"""
import bmesh, bpy, math
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[3] / 'public' / 'assets'
B = lambda x, h, z: Vector((x, -z, h))
MATERIALS = {  # name: colour, metal, roughness
    'paint': ((0.45, 0.01, 0.015), 0.3, 0.3), 'glass': ((0.02, 0.025, 0.03), 0, 0.04), 'trim': ((0.012, 0.012, 0.013), 0, 0.42), 'gap': ((0.004, 0.004, 0.004), 0, 0.9), 'chrome': ((0.75, 0.76, 0.78), 1, 0.14),
    'lamp': ((0.05, 0.052, 0.056), 0.7, 0.12), 'drl': ((0.9, 0.93, 1), 0, 0.2), 'tail': ((0.07, 0.003, 0.005), 0.1, 0.1), 'tailbar': ((0.85, 0.02, 0.025), 0, 0.2), 'inside': ((0.025, 0.024, 0.025), 0, 0.85), 'seat': ((0.05, 0.045, 0.042), 0, 0.7),
    'rubber': ((0.016, 0.016, 0.017), 0, 0.92), 'rim': ((0.6, 0.61, 0.63), 0.9, 0.26), 'disc': ((0.35, 0.34, 0.33), 0.9, 0.4), 'plate': ((0.9, 0.62, 0.05), 0, 0.5), 'amber': ((0.8, 0.25, 0.02), 0, 0.2),
    'lens': ((0.9, 0.92, 0.95), 0, 0.02), 'grey': ((0.16, 0.165, 0.17), 0, 0.55), 'silver': ((0.42, 0.42, 0.4), 0.3, 0.45), 'leather': ((0.2, 0.16, 0.115), 0, 0.6), 'blue': ((0.02, 0.09, 0.32), 0.1, 0.35),
    'white': ((0.72, 0.72, 0.69), 0, 0.4), 'steel': ((0.3, 0.31, 0.32), 0.5, 0.5), 'sand': ((0.42, 0.3, 0.17), 0, 1), 'dark': ((0.05, 0.052, 0.055), 0.3, 0.55),
}

def curve(knots):
    """Monotone cubic through (z, value) knots: smooth, and never overshoots."""
    knots = sorted(knots); xs, ys = [k[0] for k in knots], [k[1] for k in knots]; n = len(xs)
    d = [(ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) for i in range(n - 1)]
    m = [d[0]] + [0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]) for i in range(1, n - 1)] + [d[-1]]
    def at(x):
        if x <= xs[0]: return ys[0]
        if x >= xs[-1]: return ys[-1]
        i = next(j for j in range(n - 1) if x <= xs[j + 1]); w = xs[i + 1] - xs[i]; t = (x - xs[i]) / w
        return (2 * t**3 - 3 * t * t + 1) * ys[i] + (t**3 - 2 * t * t + t) * w * m[i] + (3 * t * t - 2 * t**3) * ys[i + 1] + (t**3 - t * t) * w * m[i + 1]
    return at

ARCH_STEPS = 20

class Shell:
    def __init__(self, spec):
        self.s = {k: curve(v) for k, v in spec['curves'].items()}
        self.wheels, self.bm = spec['wheels'], bmesh.new()
        self.names = list(MATERIALS); self.panes = []
        self.flat, self.place = (self.bm.verts.layers.float_vector.new(n) for n in ('flat', 'place'))  # adding a layer later would invalidate the vertices
        self.flat = self.bm.verts.layers.float_vector['flat']
        nose, tail = spec['nose'], spec['tail']
        # Stations crowd towards both ends, where the curvature is.
        zs = [tail + (nose - tail) * (0.5 - 0.5 * math.cos(math.pi * i / 90)) for i in range(91)]
        if spec.get('crisp'):  # every knot gets its own station, so folds in the metal stay where they were drawn
            knots = sorted({z for v in spec['curves'].values() for z, _ in v if tail < z < nose}); zs = [z for z in zs if all(abs(z - k) > 0.013 for k in knots)]; zs = sorted(zs + knots)
        self.section = spec.get('section')
        rings = [[self.bm.verts.new(B(*p)) for p in self.ring(z)] for z in zs]
        # Every vertex also knows its place on the roof: across is 0 at the centreline and 1 at the belt line.
        top = len(rings[0]) // 2
        for z, ring in zip(zs, rings):
            for i, v in enumerate(ring): v[self.flat] = ((top - i) / ARCH_STEPS, z, 0)
        for a, b in zip(rings, rings[1:]):
            for i in range(len(a)): j = (i + 1) % len(a); self.bm.faces.new((a[i], a[j], b[j], b[i]))
        for ring in (rings[0], rings[-1]):
            half = len(ring) // 2
            for i in range(half):
                quad = [ring[i], ring[i + 1], ring[-1 - i], ring[-i]]  # ring[-i] mirrors ring[i]
                self.bm.faces.new(list(dict.fromkeys(quad)))
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        for f in self.bm.faces: f.smooth = True

    def ring(self, z):
        s = self.s; w, low, belt, top = s['width'](z), s['low'](z), s['belt'](z), s['top'](z)
        inset, power, lean = s['inset'](z), s['power'](z), s['lean'](z)
        flare = sum(0.022 * math.exp(-((z - c) / 0.4) ** 4) for c in self.wheels)
        side = [(w * 0.80, low), (w * 0.93, low + 0.015), (w * 0.975, low + 0.07), (w * 0.992 + flare * 0.6, low + (belt - low) * 0.3), (w + flare, low + (belt - low) * 0.5), (w * 0.997 + flare * 0.8, low + (belt - low) * 0.66), (w * 0.99 + flare * 0.3, low + (belt - low) * 0.78), (w * 0.985, low + (belt - low) * 0.845), (w * 0.955, low + (belt - low) * 0.93), (w * 0.955 - inset * 0.5, belt)]
        if self.section:  # (share of the width, share of the height from sill to belt)
            side = [(w * 0.80, low), (w * 0.94, low + 0.018)] + [(w * a + flare * 0.5, low + (belt - low) * b) for a, b in self.section] + [(w * 0.955 - inset * 0.5, belt)]
        dense = []
        for (x0, h0), (x1, h1) in zip(side, side[1:]):
            for k in range(3): dense.append((x0 + (x1 - x0) * k / 3, h0 + (h1 - h0) * k / 3))
        a, rise = w * 0.955 - inset * 0.5, max(0.012, top - belt)
        arch = []
        for k in range(ARCH_STEPS + 1):
            t = math.pi / 2 * k / ARCH_STEPS; c, sn = max(0.0, math.cos(t)), math.sin(t)
            up = sn ** (2 / power); arch.append(((a - inset * 0.5 * min(1, up * 6)) * c ** (2 / power) * (1 - lean * up), belt + rise * up))
        if self.section:  # points at even distances along the roof, so window sills can lie close to the belt
            fine = []
            for k in range(241):
                t = math.pi / 2 * (k / 240) ** 2.2; c, sn = max(0.0, math.cos(t)), math.sin(t); up = sn ** (2 / power); fine.append(((a - inset * 0.5 * min(1, up * 6)) * c ** (2 / power) * (1 - lean * up), belt + rise * up))
            run = [0.0]
            for p, q in zip(fine, fine[1:]): run.append(run[-1] + math.dist(p, q))
            arch, i = [], 0
            for k in range(ARCH_STEPS + 1):
                want = run[-1] * k / ARCH_STEPS
                while i < len(run) - 2 and run[i + 1] < want: i += 1
                f = min(1, (want - run[i]) / max(1e-9, run[i + 1] - run[i])); arch.append((fine[i][0] + (fine[i + 1][0] - fine[i][0]) * f, fine[i][1] + (fine[i + 1][1] - fine[i][1]) * f))
        half = [(0.0, low + 0.0)] + [(w * 0.4, low)] + dense + arch
        half[-1] = (0.0, half[-1][1])
        return [(x, h, z) for x, h in half] + [(-x, h, z) for x, h in reversed(half[1:-1])] + []

    def cut(self, points, name, view='side', both=True, push=0.0, lens=False):
        """Gives the part of the shell inside a convex polygon its own material. side: (z, h); front/rear: (x, h); top: (x, z)."""
        for mirror in ((1, -1) if both else (1,)):
            to3 = {'side': lambda p: (0, p[1], p[0]), 'front': lambda p: (p[0] * mirror, p[1], 0), 'rear': lambda p: (p[0] * mirror, p[1], 0), 'top': lambda p: (p[0] * mirror, 0, p[1])}[view]
            axis = {'side': B(1, 0, 0), 'front': B(0, 0, 1), 'rear': B(0, 0, 1), 'top': B(0, 1, 0)}[view]
            facing = {'side': B(mirror, 0, 0), 'front': B(0, 0, 1), 'rear': B(0, 0, -1), 'top': B(0, 1, 0)}[view]
            limit = {'side': 0.18, 'front': 0.12, 'rear': 0.12, 'top': 0.25}[view]
            pts = [B(*to3(p)) for p in points]; centre = sum(pts, Vector()) / len(pts)
            planes = []
            for p, q in zip(pts, pts[1:] + pts[:1]):
                n = (q - p).cross(axis).normalized()
                planes.append((p, n if n.dot(centre - p) < 0 else -n))
            reach = max((p - centre).length for p in pts) + 0.12
            flat = lambda v: v - axis * v.dot(axis)
            for p, n in planes:
                near = [f for f in self.bm.faces if f.normal.dot(facing) > limit and (view != 'side' or f.calc_center_median().x * mirror > 0) and (flat(f.calc_center_median()) - flat(centre)).length < reach + max((flat(v.co) - flat(f.calc_center_median())).length for v in f.verts)]
                geom = list({e for f in near for e in f.edges} | {v for f in near for v in f.verts}) + near
                bmesh.ops.bisect_plane(self.bm, geom=geom, dist=1e-5, plane_co=p, plane_no=n)
            inside = []
            for f in self.bm.faces:
                c = f.calc_center_median()
                if f.normal.dot(facing) > limit and (view != 'side' or c.x * mirror > 0) and all((c - p).dot(n) < 1e-6 for p, n in planes): inside.append(f)
            for f in inside: f.material_index = self.names.index(name)
            if lens and inside: self.panes.append([[v.co.copy() for v in f.verts] for f in inside])
            if push and inside:
                walls = bmesh.ops.extrude_face_region(self.bm, geom=inside)
                moved = [v for v in walls['geom'] if isinstance(v, bmesh.types.BMVert)]
                bmesh.ops.translate(self.bm, vec=-facing * push, verts=moved)
                bmesh.ops.delete(self.bm, geom=[f for f in inside if f.is_valid], context='FACES')
                for f in walls['geom']:
                    if isinstance(f, bmesh.types.BMFace): f.material_index = self.names.index(name)

    def region(self, planes, name, push=0.0):
        """Everything inside the planes (axis, limit, sign), pushed out along the surface: a bumper, a sill, a flare."""
        axes = {'x': B(1, 0, 0), 'h': B(0, 1, 0), 'z': B(0, 0, 1)}; real = [(axes[a] * k, axes[a] * s) for a, k, s in planes]
        for p, n in real: bmesh.ops.bisect_plane(self.bm, geom=list(self.bm.verts) + list(self.bm.edges) + list(self.bm.faces), dist=1e-5, plane_co=p, plane_no=n)
        inside = [f for f in self.bm.faces if all((f.calc_center_median() - p).dot(n) < 1e-6 for p, n in real)]
        for f in inside: f.material_index = self.names.index(name)
        if not push: return
        self.bm.normal_update(); grown = bmesh.ops.extrude_face_region(self.bm, geom=inside); moved = [v for v in grown['geom'] if isinstance(v, bmesh.types.BMVert)]
        ways = [v.normal.copy() for v in moved]
        for v, way in zip(moved, ways): v.co += way * push
        bmesh.ops.delete(self.bm, geom=[f for f in inside if f.is_valid], context='FACES'); self.bm.normal_update()

    def tree(self):
        from mathutils.bvhtree import BVHTree
        return BVHTree.FromBMesh(self.bm)

    def glaze(self, points, name):
        """Cuts a pane into the roof on both sides. Points are (across, z), so pillars follow the body's own curves."""
        place = self.place
        for v in self.bm.verts: v[place] = v.co; v.co = v[self.flat]
        for mirror in (1, -1):
            pts = [Vector((x * mirror, z, 0)) for x, z in points]; centre = sum(pts, Vector()) / len(pts); planes = []
            for p, q in zip(pts, pts[1:] + pts[:1]):
                n = (q - p).cross(Vector((0, 0, 1))).normalized(); planes.append((p, n if n.dot(centre - p) < 0 else -n))
            roof = lambda f: all(abs(v.co.x) < 1.001 for v in f.verts)
            for p, n in planes:
                near = [f for f in self.bm.faces if roof(f)]
                bmesh.ops.bisect_plane(self.bm, geom=near + list({e for f in near for e in f.edges} | {v for f in near for v in f.verts}), dist=1e-5, plane_co=p, plane_no=n)
            for f in self.bm.faces:
                if roof(f) and all((f.calc_center_median() - p).dot(n) < 1e-6 for p, n in planes): f.material_index = self.names.index(name)
        for v in self.bm.verts: v.co = v[place]
        self.bm.normal_update()

    def line(self, points, view='side', width=0.0055, both=True, name='gap'):
        """A panel gap: a thin strip along a polyline."""
        for (a, b), (c, d) in zip(points, points[1:]):
            l = math.hypot(c - a, d - b) or 1; nx, ny = -(d - b) / l * width / 2, (c - a) / l * width / 2; ex, ey = (c - a) / l * width * 0.3, (d - b) / l * width * 0.3
            self.cut([(a + nx - ex, b + ny - ey), (c + nx + ex, d + ny + ey), (c - nx + ex, d - ny + ey), (a - nx - ex, b - ny - ey)], name, view, both)

    def object(self, name):
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        for n in self.names: me.materials.append(material(n))
        return ob

def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    colour, metal, rough = MATERIALS[name]; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*colour, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m

def finish(bm, name, mat, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    me.materials.append(material(mat)); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    return ob

def block(mat, centre, size, round_=0.02, turn=(0, 0, 0), segments=2):
    """A box with rounded edges. `turn` is (pitch, yaw, roll) in the authoring frame."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1]))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(round_, min(size) * 0.49), segments=segments, affect='EDGES', profile=0.5)
    ob = finish(bm, 'block', mat); ob.location = B(*centre); ob.rotation_euler = (turn[0], turn[2], turn[1])
    return ob

def lathe(profile, mat, segments=48, close=False):
    """Revolves (radius, x) points around the axle."""
    bm = bmesh.new(); rings = [[bm.verts.new((x, r * math.cos(a), r * math.sin(a))) for r, x in profile] for a in (2 * math.pi * i / segments for i in range(segments))]
    for i in range(segments):
        a, b = rings[i], rings[(i + 1) % segments]
        for k in range(len(profile) - (0 if close else 1)): bm.faces.new((a[k], a[(k + 1) % len(profile)], b[(k + 1) % len(profile)], b[k]))
    return finish(bm, 'lathe', mat)

def wheel(radius, width, spokes=5, rim_radius=None):
    """Outer face towards +x. Twin spokes, brake disc, and a tyre with shoulder and tread grooves."""
    R, rr, w = radius, rim_radius or radius * 0.7, width / 2; made = []
    tyre = [(rr * 0.985, -w * 0.86), (rr * 1.05, -w * 0.96), (R * 0.88, -w * 1.02), (R * 0.965, -w * 0.9), (R * 0.995, -w * 0.72)]
    for g in (-0.42, 0, 0.42): tyre += [(R, w * (g - 0.05)), (R - 0.008, w * (g - 0.04)), (R - 0.008, w * (g + 0.04)), (R, w * (g + 0.05))]
    tyre += [(r, -x) for r, x in reversed(tyre[:5])]
    made.append(lathe(tyre, 'rubber'))
    made.append(lathe([(rr * 0.99, w * 0.84), (rr * 1.0, w * 0.9), (rr * 0.965, w * 0.88), (rr * 0.93, w * 0.7), (rr * 0.88, w * 0.1), (rr * 0.88, -w * 0.8)], 'rim'))
    made.append(lathe([(0.03, w * 0.05), (rr * 0.74, w * 0.05), (rr * 0.74, -w * 0.05), (0.03, -w * 0.05)], 'disc'))
    made.append(lathe([(0.0001, -w * 0.3), (rr * 0.9, -w * 0.3)], 'gap'))
    made.append(lathe([(0.0001, w * 0.8), (0.022, w * 0.8), (0.03, w * 0.76), (0.034, w * 0.5)], 'trim', 24)); made.append(lathe([(0.03, w * 0.74), (0.062, w * 0.68), (0.07, w * 0.4)], 'rim', 32))
    for i in range(spokes):
        for off in (-0.13, 0.13):
            bm = bmesh.new(); a0 = 2 * math.pi * i / spokes; rows = []
            for k in range(7):
                t = k / 6; r = 0.045 + (rr * 0.95 - 0.045) * t; a = a0 + off * (0.55 + 0.75 * t); half = 0.013 + 0.004 * (1 - t) + 0.006 * t * t; x = w * (0.66 + 0.16 * math.sin(math.pi * min(1, t * 1.02)) + 0.04 * t); c, s = math.cos(a), math.sin(a)
                rows.append([bm.verts.new((xx, r * c - o * s, r * s + o * c)) for xx, o in ((x - 0.03, -half * 1.25), (x - 0.004, -half), (x, -half * 0.6), (x, half * 0.6), (x - 0.004, half), (x - 0.03, half * 1.25))])
            for p, q in zip(rows, rows[1:]):
                for j in range(5): bm.faces.new((p[j], p[j + 1], q[j + 1], q[j]))
            made.append(finish(bm, 'spoke', 'rim'))
    return join(made, 'wheel')

def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]

def open_arches(ob, wheels, radius, y=0.33, half=0.9):
    """Cuts the wheel arches and lines them with dark inner arches."""
    liners = []
    for z in wheels:
        for side in (1, -1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=56, radius=radius, depth=0.62, location=B(side * (half - 0.05), y, z), rotation=(0, math.pi / 2, 0)); tool = bpy.context.object
            tool.data.materials.append(material('gap'))
            mod = ob.modifiers.new('arch', 'BOOLEAN'); mod.object = tool; mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'; mod.material_mode = 'TRANSFER'
            bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='arch'); bpy.data.objects.remove(tool)
    return liners

def seats(rows, x=0.37, h=0.4):
    made = []
    for z in rows:
        for s in (1, -1):
            made += [block('seat', (s * x, h, z), (0.5, 0.16, 0.52), 0.06, (-0.1, 0, 0)), block('seat', (s * x, h + 0.38, z - 0.3), (0.48, 0.66, 0.14), 0.06, (0.24, 0, 0)), block('seat', (s * x, h + 0.73, z - 0.39), (0.26, 0.17, 0.1), 0.045, (0.2, 0, 0))]
    return made

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def tidy(objects):
    """Merges the slivers left by the cuts, keeps material borders sharp, and drops unused materials."""
    for o in objects:
        bpy.context.view_layer.objects.active = o
        o.data.validate()
        if o.name.endswith('body'):
            m = o.modifiers.new('merge', 'DECIMATE'); m.decimate_type = 'DISSOLVE'; m.angle_limit = math.radians(0.9); m.delimit = {'MATERIAL'}
            bpy.ops.object.modifier_apply(modifier='merge')
            bpy.ops.object.modifier_apply(modifier=o.modifiers.new('faces', 'TRIANGULATE').name)
        if 'crisp' in o: o.data.set_sharp_from_angle(angle=math.radians(34))
        used = {p.material_index for p in o.data.polygons}
        for i in reversed(range(len(o.data.materials))):
            if i not in used: o.data.materials.pop(index=i)
    print('CAR', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in objects])

disc = lambda x, h, r, n=18: [(x + r * math.cos(2 * math.pi * i / n), h + r * math.sin(2 * math.pi * i / n)) for i in range(n)]

def rod(mat, centre, radius, length, axis='z', sides=20):
    turn = {'z': (math.pi / 2, 0, 0), 'x': (0, math.pi / 2, 0), 'h': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=length, location=B(*centre), rotation=turn); ob = bpy.context.object; ob.data.materials.append(material(mat))
    for p in ob.data.polygons: p.use_smooth = len(p.vertices) == 4
    return ob

def hoop(mat, centre, radius, thick, axis='z', segments=28):
    turn = {'z': (math.pi / 2, 0, 0), 'x': (0, math.pi / 2, 0), 'h': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thick, major_segments=segments, minor_segments=8, location=B(*centre), rotation=turn); ob = bpy.context.object; ob.data.materials.append(material(mat))
    for p in ob.data.polygons: p.use_smooth = True
    return ob

def loft(mat, sections, power=2.4, sides=28, x=0.0):
    """A smooth body through rings of (z, centre height, half width, half height), closed at both ends."""
    bm = bmesh.new(); rings = []
    for z, h, w, t in sections:
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides; c, q = math.cos(a), math.sin(a)
            ring.append(bm.verts.new(B(x + w * math.copysign(abs(c) ** (2 / power), c), h + t * math.copysign(abs(q) ** (2 / power), q), z)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(sides): bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i]))
    for ring in (rings[0], rings[-1]): bm.faces.new(ring)
    return finish(bm, 'loft', mat)

def beam(mat, a, b, radius, sides=12):
    """A round bar between two points."""
    p, q = B(*a), B(*b); bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius, depth=(q - p).length, location=(p + q) / 2); ob = bpy.context.object
    ob.rotation_euler = (q - p).to_track_quat('Z', 'Y').to_euler(); ob.data.materials.append(material(mat))
    for f in ob.data.polygons: f.use_smooth = len(f.vertices) == 4
    return ob
