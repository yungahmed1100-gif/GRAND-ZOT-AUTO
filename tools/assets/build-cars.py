"""Models the cars and writes public/assets/cars.glb. Run: Blender -b --factory-startup -P tools/assets/build-cars.py [-- preview folder]

An original design: every car is one smooth shell skinned over a table of named curves. Windows, lamps, grilles and panel
gaps are polygons cut into that shell, so they always follow its surface.
Authoring frame: x right, h up, z towards the nose, in metres. Blender gets (x, -z, h), which glTF turns back into the game's frame.
"""
import bmesh, bpy, math, sys
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / 'public' / 'assets'
B = lambda x, h, z: Vector((x, -z, h))
MATERIALS = {  # name: colour, metal, roughness
    'paint': ((0.45, 0.01, 0.015), 0.3, 0.3), 'glass': ((0.02, 0.025, 0.03), 0, 0.04), 'trim': ((0.012, 0.012, 0.013), 0, 0.42), 'gap': ((0.004, 0.004, 0.004), 0, 0.9), 'chrome': ((0.75, 0.76, 0.78), 1, 0.14),
    'lamp': ((0.05, 0.052, 0.056), 0.7, 0.12), 'drl': ((0.9, 0.93, 1), 0, 0.2), 'tail': ((0.07, 0.003, 0.005), 0.1, 0.1), 'tailbar': ((0.85, 0.02, 0.025), 0, 0.2), 'inside': ((0.025, 0.024, 0.025), 0, 0.85), 'seat': ((0.05, 0.045, 0.042), 0, 0.7),
    'rubber': ((0.016, 0.016, 0.017), 0, 0.92), 'rim': ((0.6, 0.61, 0.63), 0.9, 0.26), 'disc': ((0.35, 0.34, 0.33), 0.9, 0.4), 'plate': ((0.9, 0.62, 0.05), 0, 0.5), 'amber': ((0.8, 0.25, 0.02), 0, 0.2),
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
        self.names = list(MATERIALS)
        self.flat, self.place = (self.bm.verts.layers.float_vector.new(n) for n in ('flat', 'place'))  # adding a layer later would invalidate the vertices
        self.flat = self.bm.verts.layers.float_vector['flat']
        nose, tail = spec['nose'], spec['tail']
        # Stations crowd towards both ends, where the curvature is.
        zs = [tail + (nose - tail) * (0.5 - 0.5 * math.cos(math.pi * i / 90)) for i in range(91)]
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
        dense = []
        for (x0, h0), (x1, h1) in zip(side, side[1:]):
            for k in range(3): dense.append((x0 + (x1 - x0) * k / 3, h0 + (h1 - h0) * k / 3))
        a, rise = w * 0.955 - inset * 0.5, max(0.012, top - belt)
        arch = []
        for k in range(ARCH_STEPS + 1):
            t = math.pi / 2 * k / ARCH_STEPS; c, sn = max(0.0, math.cos(t)), math.sin(t)
            up = sn ** (2 / power); arch.append(((a - inset * 0.5 * min(1, up * 6)) * c ** (2 / power) * (1 - lean * up), belt + rise * up))
        half = [(0.0, low + 0.0)] + [(w * 0.4, low)] + dense + arch
        half[-1] = (0.0, half[-1][1])
        return [(x, h, z) for x, h in half] + [(-x, h, z) for x, h in reversed(half[1:-1])] + []

    def cut(self, points, name, view='side', both=True, push=0.0):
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
                near = [f for f in self.bm.faces if f.normal.dot(facing) > limit and (view != 'side' or f.calc_center_median().x * mirror > 0) and (flat(f.calc_center_median()) - flat(centre)).length < reach]
                geom = list({e for f in near for e in f.edges} | {v for f in near for v in f.verts}) + near
                bmesh.ops.bisect_plane(self.bm, geom=geom, dist=1e-5, plane_co=p, plane_no=n)
            inside = []
            for f in self.bm.faces:
                c = f.calc_center_median()
                if f.normal.dot(facing) > limit and (view != 'side' or c.x * mirror > 0) and all((c - p).dot(n) < 1e-6 for p, n in planes): inside.append(f)
            for f in inside: f.material_index = self.names.index(name)
            if push and inside:
                walls = bmesh.ops.extrude_face_region(self.bm, geom=inside)
                moved = [v for v in walls['geom'] if isinstance(v, bmesh.types.BMVert)]
                bmesh.ops.translate(self.bm, vec=-facing * push, verts=moved)
                bmesh.ops.delete(self.bm, geom=[f for f in inside if f.is_valid], context='FACES')
                for f in walls['geom']:
                    if isinstance(f, bmesh.types.BMFace): f.material_index = self.names.index(name)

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
        used = {p.material_index for p in o.data.polygons}
        for i in reversed(range(len(o.data.materials))):
            if i not in used: o.data.materials.pop(index=i)
    print('CAR', [(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons)) for o in objects])

SALOON = {
    'nose': 2.29, 'tail': -2.29, 'wheels': (1.36, -1.34),
    'curves': {
        'width': [(-2.29, 0.66), (-2.24, 0.75), (-2.1, 0.822), (-1.8, 0.868), (-1.2, 0.892), (0, 0.9), (1.2, 0.893), (1.75, 0.868), (2.05, 0.8), (2.2, 0.71), (2.29, 0.56)],
        'low': [(-2.29, 0.42), (-2.2, 0.31), (-1.95, 0.24), (-1.3, 0.19), (0, 0.175), (1.4, 0.185), (2.0, 0.2), (2.2, 0.235), (2.29, 0.33)],
        'belt': [(-2.29, 0.84), (-2.2, 0.93), (-1.9, 0.975), (-1.2, 0.965), (0, 0.925), (0.9, 0.885), (1.5, 0.82), (2.0, 0.715), (2.2, 0.635), (2.29, 0.55)],
        'top': [(-2.29, 0.875), (-2.22, 1.0), (-2.08, 1.035), (-1.86, 1.052), (-1.6, 1.15), (-1.2, 1.318), (-0.75, 1.418), (-0.3, 1.452), (0.0, 1.438), (0.3, 1.355), (0.7, 1.15), (1.02, 0.972), (1.3, 0.94), (1.8, 0.856), (2.1, 0.76), (2.24, 0.66), (2.29, 0.575)],
        'inset': [(-2.29, 0.0), (-2.0, 0.02), (-1.6, 0.07), (-1.1, 0.11), (0.3, 0.11), (0.9, 0.07), (1.2, 0.02), (2.29, 0.0)],
        'power': [(-2.29, 2.2), (-2.0, 2.7), (-1.6, 2.7), (-1.0, 3.1), (0, 3.3), (0.5, 2.9), (1.0, 2.5), (2.29, 2.2)],
        'lean': [(-2.29, 0.0), (-1.7, 0.08), (-1.0, 0.2), (0, 0.215), (0.5, 0.18), (1.0, 0.05), (1.2, 0.0), (2.29, 0.0)],
    },
}

def saloon():
    s = Shell(SALOON)
    # Glasshouse: a black surround, then the panes inside it. Pillars stay body colour.
    s.glaze([(1.0, 0.98), (1.0, -1.62), (0.86, -1.5), (0.52, -1.05), (0.5, 0.1), (0.62, 0.62)], 'trim')
    s.glaze([(0.96, 0.80), (0.96, -0.32), (0.56, -0.32), (0.56, 0.1), (0.68, 0.52)], 'glass'); s.glaze([(0.96, -0.42), (0.96, -1.14), (0.62, -1.02), (0.56, -0.9), (0.56, -0.42)], 'glass'); s.glaze([(0.96, -1.19), (0.96, -1.5), (0.88, -1.42), (0.68, -1.12)], 'glass')
    s.glaze([(0.0, 1.03), (0.86, 1.03), (0.42, 0.26), (0.0, 0.2)], 'trim'); s.glaze([(0.0, 0.97), (0.78, 0.97), (0.40, 0.3), (0.0, 0.24)], 'glass')
    s.glaze([(0.0, -1.02), (0.4, -1.06), (0.66, -1.66), (0.0, -1.74)], 'trim'); s.glaze([(0.0, -1.06), (0.37, -1.1), (0.6, -1.62), (0.0, -1.7)], 'glass')
    # Face: a slim grille pinched in the middle that runs into swept lamps, over a wide lower intake.
    s.cut([(0.46, 0.652), (0.42, 0.548), (-0.42, 0.548), (-0.46, 0.652)], 'trim', 'front', both=False, push=0.035)
    s.cut([(0.455, 0.556), (0.475, 0.655), (0.66, 0.69), (0.775, 0.728), (0.79, 0.69), (0.7, 0.6)], 'lamp', 'front')
    s.cut([(0.47, 0.637), (0.476, 0.655), (0.66, 0.69), (0.775, 0.728), (0.775, 0.712), (0.66, 0.672)], 'drl', 'front'); s.cut([(0.53, 0.59), (0.54, 0.628), (0.585, 0.635), (0.58, 0.596)], 'drl', 'front'); s.cut([(0.62, 0.61), (0.625, 0.648), (0.67, 0.656), (0.665, 0.622)], 'drl', 'front')
    s.cut([(0.42, 0.43), (0.5, 0.31), (0.46, 0.285), (-0.46, 0.285), (-0.5, 0.31), (-0.42, 0.43)], 'trim', 'front', both=False, push=0.04); s.cut([(0.56, 0.33), (0.6, 0.47), (0.72, 0.5), (0.7, 0.36)], 'trim', 'front', push=0.02)
    s.cut([(0, 0.232), (0, 0.262), (0.62, 0.268), (0.68, 0.24)], 'trim', 'front')
    # Tail: lamps joined by a light bar, dark diffuser.
    s.cut([(0.42, 0.862), (0.42, 0.935), (0.7, 0.945), (0.79, 0.925), (0.79, 0.86), (0.68, 0.835)], 'tail', 'rear'); s.cut([(0, 0.893), (0, 0.913), (0.42, 0.917), (0.78, 0.926), (0.78, 0.908), (0.42, 0.897)], 'tailbar', 'rear')
    s.cut([(0.5, 0.858), (0.5, 0.872), (0.74, 0.88), (0.74, 0.866)], 'tailbar', 'rear'); s.cut([(0.5, 0.475), (0.62, 0.42), (0.6, 0.345), (-0.6, 0.345), (-0.62, 0.42), (-0.5, 0.475)], 'trim', 'rear', both=False, push=0.02)
    s.cut([(0.3, 0.74), (0.28, 0.6), (-0.28, 0.6), (-0.3, 0.74)], 'paint', 'rear', both=False, push=0.018)
    s.cut([(-1.98, 0.862), (-1.98, 0.915), (-2.14, 0.935), (-2.2, 0.86)], 'tail')
    # Panel gaps: doors, sill, bonnet, boot, bumpers, fuel flap.
    s.line([(0.78, 0.93), (0.8, 0.8), (0.78, 0.55), (0.72, 0.3), (0.66, 0.245)]); s.line([(-0.335, 0.965), (-0.33, 0.7), (-0.33, 0.245)]); s.line([(-1.12, 0.985), (-1.14, 0.86), (-1.02, 0.72), (-0.93, 0.55), (-0.88, 0.36), (-0.82, 0.245)]); s.line([(0.66, 0.245), (-0.82, 0.245)])
    s.line([(1.78, 0.8), (1.76, 0.68), (1.8, 0.62)]); s.line([(-1.8, 0.87), (-1.76, 0.7), (-1.78, 0.6)])
    s.line([(0.7, 0.955), (0.72, 1.2), (0.66, 1.7), (0.55, 2.06), (0.3, 2.13), (0, 2.15)], 'top', 0.007); s.line([(0.66, -1.72), (0.71, -1.9), (0.7, -2.12)], 'top', 0.007); s.line([(0.7, 0.99), (0.42, 0.952), (0.42, 0.83), (0.36, 0.8), (0, 0.8)], 'rear', 0.007)
    s.line([(0.795, 0.77), (0.6, 0.77), (0.4, 0.76)], 'rear', 0.006)
    body = s.object('saloon-body'); s.bm.free()
    open_arches(body, SALOON['wheels'], 0.392)
    extra = []
    for side in (1, -1):
        extra += [block('paint', (side * 0.94, 0.99, 0.66), (0.2, 0.125, 0.1), 0.045, (0, side * 0.2, 0), 4), block('trim', (side * 0.83, 0.945, 0.665), (0.16, 0.03, 0.06), 0.012), block('glass', (side * 0.94, 0.992, 0.612), (0.165, 0.095, 0.012), 0.005, (0, side * 0.2, 0))]
        extra += [block('chrome', (side * 0.892, 0.838, z), (0.03, 0.022, 0.19), 0.01) for z in (-0.16, -0.94)]
        extra += [block('chrome', (side * 0.4, 0.375, -2.215), (0.15, 0.05, 0.08), 0.02), block('amber', (side * 1.013, 0.985, 0.69), (0.012, 0.014, 0.07), 0.004)]
    for i in range(5): extra.append(block('chrome' if i in (0, 4) else 'trim', (0, 0.553 + i * 0.0225, 2.262 - abs(i - 2) * 0.006), (0.8, 0.007, 0.02), 0.003))
    extra += [block('trim', (0, 0.36, 2.235), (0.9, 0.012, 0.03), 0.004), block('plate', (0, 0.47, 2.292), (0.5, 0.115, 0.012), 0.004), block('plate', (0, 0.67, -2.288), (0.5, 0.115, 0.012), 0.004), block('paint', (0, 1.405, -0.88), (0.035, 0.06, 0.15), 0.015, (0.25, 0, 0))]
    # Cabin, seen through the glass.
    extra += [block('inside', (0, 0.26, -0.3), (1.6, 0.05, 2.5), 0.02), block('inside', (0, 0.8, 0.78), (1.48, 0.3, 0.42), 0.09), block('inside', (0, 0.55, 0.2), (0.24, 0.34, 1.1), 0.05), block('inside', (0, 0.93, -1.42), (1.35, 0.06, 0.6), 0.03)]
    extra += [block('inside', (side * 0.8, 0.62, -0.25), (0.06, 0.62, 2.1), 0.02) for side in (1, -1)] + seats((0.02, -0.78))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.18, minor_radius=0.017, major_segments=36, minor_segments=10, location=B(0.37, 0.9, 0.46), rotation=(math.pi / 2 - 0.4, 0, 0)); ring = bpy.context.object; ring.data.materials.append(material('trim')); extra.append(ring)
    for p in ring.data.polygons: p.use_smooth = True
    fittings = join(extra, 'saloon-fittings'); w = wheel(0.33, 0.215); w.name = 'saloon-wheel'
    return [body, fittings, w]

TALL = {'inset': [(-2.6, 0.02), (2.6, 0.02)], 'power': [(-2.6, 4.2), (0.3, 4.0), (1.1, 2.8), (2.6, 2.4)], 'lean': [(-2.6, 0.1), (0.4, 0.12), (1.1, 0.02), (1.2, 0.0), (2.6, 0.0)]}
BOXY = [(-2.45, 0.78), (-2.4, 0.86), (-2.25, 0.92), (-1.5, 0.945), (0, 0.95), (1.5, 0.94), (2.0, 0.91), (2.25, 0.84), (2.4, 0.7)]
SUV = {
    'nose': 2.4, 'tail': -2.45, 'wheels': (1.45, -1.4), 'radius': 0.39, 'bumper': 0.4,
    'curves': {**TALL, 'width': BOXY,
        'low': [(-2.45, 0.55), (-2.3, 0.4), (-1.8, 0.33), (0, 0.31), (1.8, 0.33), (2.25, 0.4), (2.4, 0.5)],
        'belt': [(-2.45, 1.16), (-2.2, 1.21), (0, 1.17), (1.2, 1.12), (2.0, 1.06), (2.3, 0.98), (2.4, 0.86)],
        'top': [(-2.45, 1.24), (-2.41, 1.55), (-2.32, 1.76), (-2.1, 1.85), (-1.2, 1.9), (-0.2, 1.9), (0.25, 1.84), (0.6, 1.62), (1.05, 1.24), (1.3, 1.19), (2.0, 1.12), (2.3, 1.03), (2.4, 0.89)]},
    'panes': [((0.94, 0.72), (0.94, -0.2), (0.6, -0.2), (0.6, 0.28)), ((0.94, -0.32), (0.94, -1.2), (0.6, -1.2), (0.6, -0.32)), ((0.94, -1.32), (0.94, -2.16), (0.6, -2.1), (0.6, -1.32))],
    'surround': ((1.0, 0.92), (1.0, -2.24), (0.55, -2.16), (0.55, 0.3)), 'screen': ((1.02, 0.84), (0.45, 0.32)), 'rear': ((0.66, 1.3), (0.6, 1.7)), 'doors': ((0.92, -0.26, -1.26), 1.12), 'lamps': (0.78, 0.93), 'tails': (0.86, 1.18), 'rows': (0.05, -0.95), 'seat': 0.68,
}
PICKUP = {
    'nose': 2.45, 'tail': -2.6, 'wheels': (1.55, -1.5), 'radius': 0.39, 'bumper': 0.42,
    'curves': {**TALL, 'width': [(-2.6, 0.84), (-2.55, 0.89), (-2.3, 0.915), *BOXY[3:]],
        'low': [(-2.6, 0.62), (-2.45, 0.5), (-1.8, 0.4), (0, 0.33), (1.8, 0.35), (2.25, 0.42), (2.45, 0.52)],
        'belt': [(-2.6, 1.1), (-2.5, 1.13), (-0.95, 1.13), (0, 1.13), (1.2, 1.1), (2.0, 1.04), (2.3, 0.97), (2.45, 0.86)],
        'top': [(-2.6, 1.115), (-2.5, 1.145), (-1.02, 1.147), (-0.97, 1.2), (-0.9, 1.6), (-0.78, 1.74), (-0.4, 1.79), (0.1, 1.78), (0.45, 1.66), (1.05, 1.21), (1.3, 1.17), (2.0, 1.1), (2.3, 1.01), (2.45, 0.89)]},
    'panes': [((0.94, 0.72), (0.94, 0.0), (0.6, 0.0), (0.6, 0.3)), ((0.94, -0.12), (0.94, -0.76), (0.62, -0.72), (0.6, -0.12))],
    'surround': ((1.0, 0.92), (1.0, -0.84), (0.55, -0.78), (0.55, 0.32)), 'screen': ((1.02, 0.84), (0.45, 0.32)), 'rear': None, 'doors': ((0.92, -0.06, -0.86), 1.06), 'lamps': (0.76, 0.92), 'tails': (0.78, 1.08), 'rows': (0.2,), 'seat': 0.66,
}
VAN = {
    'nose': 2.5, 'tail': -2.6, 'wheels': (1.5, -1.45), 'radius': 0.34, 'bumper': 0.36,
    'curves': {**TALL, 'width': [(-2.6, 0.86), (-2.55, 0.92), (-2.3, 0.95), (0, 0.96), (1.6, 0.95), (2.1, 0.91), (2.35, 0.83), (2.5, 0.68)],
        'lean': [(-2.6, 0.12), (1.0, 0.14), (1.9, 0.06), (2.2, 0.0), (2.6, 0.0)], 'power': [(-2.6, 4.6), (1.0, 4.4), (1.9, 3.0), (2.6, 2.4)],
        'low': [(-2.6, 0.5), (-2.4, 0.34), (0, 0.27), (1.9, 0.29), (2.35, 0.36), (2.5, 0.46)],
        'belt': [(-2.6, 1.13), (-2.4, 1.18), (0, 1.16), (1.5, 1.12), (2.1, 1.04), (2.4, 0.92), (2.5, 0.8)],
        'top': [(-2.6, 1.3), (-2.56, 1.8), (-2.45, 2.0), (-2.1, 2.08), (0, 2.1), (0.8, 2.06), (1.15, 1.93), (1.55, 1.55), (1.95, 1.16), (2.2, 1.06), (2.4, 0.95), (2.5, 0.83)]},
    'panes': [((0.94, 1.55), (0.94, 0.72), (0.6, 0.72), (0.6, 1.1)), ((0.94, 0.6), (0.94, -0.55), (0.6, -0.55), (0.6, 0.6)), ((0.94, -0.67), (0.94, -2.3), (0.6, -2.26), (0.6, -0.67))],
    'surround': ((1.0, 1.78), (1.0, -2.4), (0.55, -2.34), (0.55, 1.12)), 'screen': ((1.93, 0.88), (1.08, 0.36)), 'rear': ((0.7, 1.3), (0.64, 1.86)), 'doors': ((1.72, 0.66, -0.6), 1.05), 'lamps': (0.72, 0.88), 'tails': (0.7, 1.14), 'rows': (0.75, -0.35, -1.4), 'seat': 0.66,
}

def workhorse(name, spec):
    """The upright vehicles of the town: same shell, squarer lines, plainer trim."""
    s = Shell(spec); nose, tail, bump = spec['nose'], spec['tail'], spec['bumper']
    s.glaze(spec['surround'], 'trim')
    for pane in spec['panes']: s.glaze(pane, 'glass')
    (z0, a0), (z1, a1) = spec['screen']
    s.glaze([(0, z0 + 0.05), (a0 + 0.05, z0 + 0.05), (a1 + 0.04, z1 - 0.05), (0, z1 - 0.08)], 'trim'); s.glaze([(0, z0), (a0, z0), (a1, z1), (0, z1 - 0.03)], 'glass')
    if spec['rear']:
        (x0, h0), (x1, h1) = spec['rear']; s.cut([(x0 + 0.03, h0 - 0.03), (x1 + 0.03, h1 + 0.03), (-x1 - 0.03, h1 + 0.03), (-x0 - 0.03, h0 - 0.03)], 'trim', 'rear', both=False); s.cut([(x0, h0), (x1, h1), (-x1, h1), (-x0, h0)], 'glass', 'rear', both=False)
    l0, l1 = spec['lamps']; t0, t1 = spec['tails']
    s.cut([(0.5, l1 - 0.01), (0.47, l0), (-0.47, l0), (-0.5, l1 - 0.01)], 'trim', 'front', push=0.03, both=False)
    s.cut([(0.52, l0), (0.52, l1), (0.8, l1 - 0.005), (0.82, l0 + 0.03)], 'lamp', 'front'); s.cut([(0.55, l0 + 0.035), (0.55, l1 - 0.03), (0.68, l1 - 0.03), (0.68, l0 + 0.035)], 'drl', 'front'); s.cut([(nose - 0.36, l0 + 0.04), (nose - 0.36, l1), (nose - 0.12, l1), (nose - 0.12, l0 + 0.02)], 'lamp')
    s.cut([(0.62, bump), (0.6, bump + 0.17), (-0.6, bump + 0.17), (-0.62, bump)], 'trim', 'front', push=0.03, both=False)
    s.cut([(0.74, t0), (0.74, t1), (0.93, t1), (0.93, t0)], 'tail', 'rear'); s.cut([(0.77, t0 + 0.05), (0.77, t1 - 0.12), (0.93, t1 - 0.12), (0.93, t0 + 0.05)], 'tailbar', 'rear'); s.cut([(tail + 0.05, t0), (tail + 0.05, t1), (tail + 0.17, t1), (tail + 0.17, t0)], 'tail')
    s.cut([(0.8, bump + 0.06), (0.8, bump + 0.2), (-0.8, bump + 0.2), (-0.8, bump + 0.06)], 'trim', 'rear', both=False)
    edges, waist = spec['doors']
    for z in edges: s.line([(z, waist + 0.02), (z, 0.42)], width=0.007)
    s.line([(edges[0], 0.42), (edges[-1], 0.42)], width=0.007); s.line([(tail + 0.02, 0.52), (nose - 0.02, 0.5)], width=0.035, name='trim')
    if name == 'pickup':
        s.cut([(0.76, -1.08), (0.76, -2.5), (-0.76, -2.5), (-0.76, -1.08)], 'trim', 'top', both=False, push=0.42); s.line([(-0.99, 1.1), (-0.99, 0.5)], width=0.02); s.line([(0.84, 1.08), (0.84, 0.72), (0, 0.72)], 'rear', 0.008)
    body = s.object(f'{name}-body'); s.bm.free(); open_arches(body, spec['wheels'], spec['radius'] + 0.075, spec['radius'], 0.94)
    extra, seat, mirror = [], spec['seat'], edges[0] - 0.12
    for side in (1, -1):
        extra += [block('trim', (side * 1.0, waist + 0.16, mirror), (0.17, 0.24, 0.1), 0.04), block('trim', (side * 0.9, waist + 0.1, mirror), (0.14, 0.04, 0.06), 0.012)]
        extra += [block('trim', (side * 0.955, waist - 0.09, z + 0.16), (0.03, 0.03, 0.19), 0.01) for z in edges[1:]]
        extra += [block('inside', (side * 0.86, 0.85, (edges[0] + edges[-1]) / 2), (0.05, 0.55, edges[0] - edges[-1]), 0.02)]
    extra += [block('plate', (0, bump + 0.23, nose + 0.012), (0.5, 0.115, 0.012), 0.004), block('plate', (0, 0.78, tail - 0.012), (0.5, 0.115, 0.012), 0.004)]
    extra += [block('inside', (0, seat - 0.16, (edges[0] + edges[-1]) / 2), (1.66, 0.05, edges[0] - edges[-1] + 0.3), 0.02), block('inside', (0, waist - 0.04, edges[0] - 0.1), (1.6, 0.26, 0.4), 0.08)] + seats(spec['rows'], 0.4, seat)
    if name == 'suv':
        extra += [block('trim', (side * 0.58, 1.862, -0.95), (0.035, 0.05, 1.9), 0.014) for side in (1, -1)]
        spare = wheel(0.36, 0.2, 6); spare.rotation_euler = (0, 0, math.pi / 2); spare.location = B(0.12, 1.0, tail - 0.1); extra.append(spare)
    w = wheel(spec['radius'], 0.25, 6); w.name = f'{name}-wheel'
    return [body, join(extra, f'{name}-fittings'), w]

def preview(objects, spec, folder, name):
    sc = bpy.context.scene; radius = spec.get('radius', 0.33)
    for o in bpy.data.objects:
        if o.type in {'MESH', 'CAMERA'}: o.hide_render = o not in objects
    body, fittings, w = objects
    for z in spec['wheels']:
        for side in (1, -1):
            c = w.copy(); bpy.context.collection.objects.link(c); c.location = B(side * 0.79, radius, z); c.rotation_euler = (0, 0, 0 if side > 0 else math.pi)
    w.hide_render = True
    g = material('glass'); next(n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = 0.45
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; tree = world.node_tree; sky = tree.nodes.new('ShaderNodeTexEnvironment'); sky.image = bpy.data.images.load(str(OUT.parents[1] / 'assets-src/polyhaven/hdri/qwantani_noon.hdr')); tree.links.new(sky.outputs[0], tree.nodes['Background'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 58
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.render.image_settings.file_format = 'JPEG'
    for view, eye in (('front', (4.6, 1.8, 6.4)), ('rear', (4.4, 2.0, -6.6))):
        cam.location = B(*eye); cam.rotation_euler = (B(0, 0.68, 0) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{folder}/{name}-{view}.jpg'; bpy.ops.render.render(write_still=True)

folder = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
reset()
fleet = {'saloon': (saloon(), SALOON), **{name: (workhorse(name, spec), spec) for name, spec in (('suv', SUV), ('pickup', PICKUP), ('van', VAN))}}
for made, _ in fleet.values(): tidy(made)
for made, _ in fleet.values():  # traffic is seen from further away, so its wheels can be much lighter
    lite = made[2].copy(); lite.data = made[2].data.copy(); lite.name = made[2].name + '-lite'; bpy.context.collection.objects.link(lite)
    bpy.context.view_layer.objects.active = lite; m = lite.modifiers.new('less', 'DECIMATE'); m.ratio = 0.24; bpy.ops.object.modifier_apply(modifier='less')
bpy.ops.export_scene.gltf(filepath=str(OUT / 'cars.glb'), export_format='GLB', export_apply=True, export_texcoords=False, export_animations=False)
if folder:
    for name, (made, spec) in fleet.items(): preview(made, spec, folder, name)
