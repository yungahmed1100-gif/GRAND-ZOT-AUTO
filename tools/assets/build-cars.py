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

MUSCLE = {  # a wide, square coupe in the manner of the big American seventies cars
    'nose': 2.5, 'tail': -2.5, 'wheels': (1.55, -1.42), 'radius': 0.36, 'tread': 0.27,
    'curves': {
        'width': [(-2.5, 0.8), (-2.46, 0.88), (-2.3, 0.925), (-1.9, 0.95), (-1.4, 0.968), (-0.7, 0.945), (0, 0.93), (0.8, 0.935), (1.55, 0.95), (2.1, 0.935), (2.38, 0.9), (2.47, 0.85), (2.5, 0.78)],
        'low': [(-2.5, 0.45), (-2.42, 0.32), (-2.1, 0.24), (-1.4, 0.2), (0, 0.185), (1.5, 0.19), (2.2, 0.2), (2.43, 0.25), (2.5, 0.36)],
        'belt': [(-2.5, 0.93), (-2.44, 1.0), (-2.0, 1.035), (-1.4, 1.04), (-0.7, 0.985), (0, 0.965), (0.9, 0.945), (1.7, 0.915), (2.2, 0.875), (2.44, 0.82), (2.5, 0.74)],
        'top': [(-2.5, 0.95), (-2.45, 1.05), (-2.2, 1.085), (-1.75, 1.1), (-1.5, 1.16), (-1.1, 1.32), (-0.65, 1.425), (-0.2, 1.45), (0.12, 1.435), (0.42, 1.33), (0.78, 1.12), (1.02, 1.0), (1.3, 0.985), (2.0, 0.945), (2.35, 0.9), (2.46, 0.84), (2.5, 0.76)],
        'inset': [(-2.5, 0.0), (-1.9, 0.03), (-1.4, 0.1), (-0.9, 0.12), (0.3, 0.11), (0.9, 0.06), (1.2, 0.02), (2.5, 0.0)],
        'power': [(-2.5, 3.2), (-1.8, 3.2), (-1.0, 3.2), (0, 3.4), (0.5, 3.0), (1.0, 3.0), (2.5, 3.4)],
        'lean': [(-2.5, 0.0), (-1.7, 0.08), (-1.0, 0.22), (0, 0.23), (0.5, 0.18), (1.0, 0.04), (1.2, 0.0), (2.5, 0.0)],
    },
    'surround': ((1.0, 0.98), (1.0, -1.12), (0.86, -1.02), (0.55, -0.7), (0.5, 0.1), (0.62, 0.58)), 'panes': [((0.95, 0.76), (0.95, -0.5), (0.58, -0.5), (0.56, 0.08), (0.68, 0.48)), ((0.95, -0.58), (0.95, -1.04), (0.64, -0.72), (0.6, -0.58))],
    'screen': ((0.98, 0.8), (0.3, 0.44)), 'back': ((-0.98, 0.42), (-1.46, 0.62)), 'door': (0.84, -0.62), 'roof': 1.44,
}
FASTBACK = {  # long bonnet, short tail, and a roof that runs down to the boot lid
    'nose': 2.4, 'tail': -2.38, 'wheels': (1.46, -1.3), 'radius': 0.35, 'tread': 0.265,
    'curves': {
        'width': [(-2.38, 0.74), (-2.33, 0.83), (-2.15, 0.89), (-1.8, 0.925), (-1.3, 0.95), (-0.6, 0.925), (0, 0.91), (0.8, 0.915), (1.45, 0.935), (1.95, 0.91), (2.2, 0.85), (2.34, 0.76), (2.4, 0.62)],
        'low': [(-2.38, 0.45), (-2.28, 0.31), (-2.0, 0.23), (-1.3, 0.19), (0, 0.175), (1.4, 0.18), (2.1, 0.19), (2.32, 0.23), (2.4, 0.34)],
        'belt': [(-2.38, 0.92), (-2.3, 0.985), (-1.9, 1.01), (-1.3, 1.0), (-0.6, 0.955), (0, 0.93), (0.9, 0.905), (1.6, 0.86), (2.1, 0.79), (2.32, 0.71), (2.4, 0.62)],
        'top': [(-2.38, 0.94), (-2.34, 1.045), (-2.15, 1.075), (-1.85, 1.115), (-1.4, 1.215), (-0.95, 1.31), (-0.5, 1.37), (-0.1, 1.385), (0.2, 1.36), (0.5, 1.25), (0.85, 1.055), (1.08, 0.955), (1.4, 0.93), (2.0, 0.855), (2.25, 0.775), (2.36, 0.7), (2.4, 0.64)],
        'inset': [(-2.38, 0.0), (-2.0, 0.05), (-1.4, 0.12), (-0.9, 0.13), (0.3, 0.12), (0.9, 0.06), (1.2, 0.02), (2.4, 0.0)],
        'power': [(-2.38, 2.8), (-1.8, 2.6), (-1.0, 2.8), (0, 3.1), (0.5, 2.8), (1.0, 2.7), (2.4, 2.7)],
        'lean': [(-2.38, 0.0), (-1.9, 0.12), (-1.0, 0.24), (0, 0.23), (0.5, 0.18), (1.0, 0.05), (1.2, 0.0), (2.4, 0.0)],
    },
    'surround': ((1.0, 1.0), (1.0, -0.98), (0.84, -1.1), (0.6, -0.86), (0.52, 0.1), (0.64, 0.62)), 'panes': [((0.95, 0.8), (0.95, -0.46), (0.6, -0.46), (0.58, 0.1), (0.7, 0.52)), ((0.95, -0.54), (0.95, -0.92), (0.84, -1.0), (0.66, -0.82), (0.63, -0.54))],
    'screen': ((1.04, 0.8), (0.36, 0.44)), 'back': ((-1.0, 0.44), (-1.86, 0.66)), 'door': (0.88, -0.56), 'roof': 1.37,
}
ECHO = {  # a small, tall family saloon from around 2001: short bonnet, big glass, high stubby boot
    'nose': 2.08, 'tail': -2.08, 'wheels': (1.22, -1.15), 'radius': 0.29, 'track': 0.71, 'length': 4.2,
    'curves': {
        'width': [(-2.08, 0.66), (-2.03, 0.75), (-1.85, 0.805), (-1.2, 0.83), (0, 0.838), (1.2, 0.832), (1.65, 0.8), (1.9, 0.735), (2.02, 0.65), (2.08, 0.5)],
        'low': [(-2.08, 0.46), (-2.0, 0.32), (-1.7, 0.24), (0, 0.205), (1.6, 0.215), (1.96, 0.26), (2.08, 0.38)],
        'belt': [(-2.08, 0.92), (-2.0, 1.0), (-1.4, 1.01), (0, 0.955), (0.9, 0.92), (1.4, 0.88), (1.8, 0.79), (2.0, 0.695), (2.08, 0.6)],
        'top': [(-2.08, 0.95), (-2.04, 1.06), (-1.88, 1.105), (-1.5, 1.125), (-1.2, 1.3), (-0.85, 1.45), (-0.4, 1.505), (0.05, 1.5), (0.4, 1.4), (0.8, 1.16), (1.06, 0.995), (1.3, 0.955), (1.7, 0.875), (1.94, 0.775), (2.04, 0.7), (2.08, 0.615)],
        'inset': [(-2.08, 0.0), (-1.7, 0.03), (-1.1, 0.07), (0.3, 0.07), (0.9, 0.04), (1.2, 0.02), (2.08, 0.0)],
        'power': [(-2.08, 3.0), (-1.4, 3.2), (0, 3.6), (0.5, 3.2), (1.0, 3.0), (2.08, 2.8)],
        'lean': [(-2.08, 0.0), (-1.6, 0.05), (-0.9, 0.16), (0, 0.17), (0.5, 0.13), (1.0, 0.04), (1.2, 0.0), (2.08, 0.0)],
    },
}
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

def coupe(name, spec):
    """The two muscle cars: same cabin and trim, their own shell and faces."""
    s = Shell(spec); nose, tail, square = spec['nose'], spec['tail'], name == 'muscle'
    s.glaze(spec['surround'], 'trim')
    for pane in spec['panes']: s.glaze(pane, 'glass')
    (z0, a0), (z1, a1) = spec['screen']; s.glaze([(0, z0 + 0.05), (a0 + 0.06, z0 + 0.05), (a1 + 0.03, z1 - 0.05), (0, z1 - 0.1)], 'trim'); s.glaze([(0, z0), (a0, z0), (a1, z1), (0, z1 - 0.05)], 'glass')
    (z0, a0), (z1, a1) = spec['back']; s.glaze([(0, z0 + 0.05), (a0 + 0.03, z0 + 0.03), (a1 + 0.05, z1 - 0.03), (0, z1 - 0.05)], 'trim'); s.glaze([(0, z0), (a0, z0), (a1, z1), (0, z1)], 'glass')
    # Twin stripes over the bonnet, roof and boot. They stop at the glass.
    front, back = spec['screen'][0][0] + 0.08, spec['back'][1][0] - 0.07
    for a, b in ((nose - 0.12, front), (spec['screen'][1][0] - 0.12, spec['back'][0][0] + 0.09), (back, tail + 0.1)): s.cut([(0.07, a), (0.3, a), (0.3, b), (0.07, b)], 'trim', 'top')
    if square:
        s.cut([(0.8, 0.79), (0.82, 0.6), (-0.82, 0.6), (-0.8, 0.79)], 'trim', 'front', both=False, push=0.07)
        s.cut([(0.62, 0.42), (0.66, 0.29), (-0.66, 0.29), (-0.62, 0.42)], 'trim', 'front', both=False, push=0.04); s.cut([(0.7, 0.44), (0.7, 0.35), (0.82, 0.37), (0.82, 0.46)], 'trim', 'front', push=0.02)
        s.cut([(0.82, 0.95), (0.84, 0.76), (-0.84, 0.76), (-0.82, 0.95)], 'trim', 'rear', both=False, push=0.012); s.cut([(0.12, 0.785), (0.12, 0.925), (0.79, 0.925), (0.8, 0.785)], 'tail', 'rear')
        s.cut([(0.15, 0.81), (0.15, 0.835), (0.77, 0.835), (0.77, 0.81)], 'tailbar', 'rear'); s.cut([(0.15, 0.878), (0.15, 0.9), (0.77, 0.9), (0.77, 0.878)], 'tailbar', 'rear')
    else:
        s.cut([(0.5, 0.63), (0.6, 0.55), (0.52, 0.42), (-0.52, 0.42), (-0.6, 0.55), (-0.5, 0.63)], 'trim', 'front', both=False, push=0.06)
        s.cut([(0.61, 0.59), (0.6, 0.645), (0.78, 0.7), (0.84, 0.69), (0.82, 0.62)], 'lamp', 'front')
        for x in (0.635, 0.69, 0.745): s.cut([(x, 0.605), (x + 0.012, 0.66 + (x - 0.635) * 0.25), (x + 0.03, 0.665 + (x - 0.635) * 0.25), (x + 0.018, 0.608)], 'drl', 'front')
        s.cut([(0.5, 0.345), (0.56, 0.265), (-0.56, 0.265), (-0.5, 0.345)], 'trim', 'front', both=False, push=0.03)
        s.cut([(0.8, 0.97), (0.8, 0.77), (-0.8, 0.77), (-0.8, 0.97)], 'trim', 'rear', both=False, push=0.012)
        for x in (0.36, 0.5, 0.64): s.cut([(x, 0.79), (x + 0.015, 0.95), (x + 0.1, 0.95), (x + 0.1, 0.79)], 'tail', 'rear')
        s.cut([(-0.74, 0.74), (-0.95, 0.79), (-0.93, 0.62), (-0.84, 0.56)], 'trim')
    s.cut([(0.62, 0.42), (0.7, 0.27), (-0.7, 0.27), (-0.62, 0.42)], 'trim', 'rear', both=False, push=0.02)
    z0, z1 = spec['door']; s.line([(z0, 0.93), (z0 + 0.02, 0.7), (z0 - 0.04, 0.4), (z0 - 0.1, 0.27)]); s.line([(z1, 0.98), (z1 - 0.02, 0.7), (z1 + 0.04, 0.4), (z1 + 0.1, 0.27)]); s.line([(z0 - 0.1, 0.27), (z1 + 0.1, 0.27)])
    s.line([(0.78, front), (0.8, 1.7), (0.74, nose - 0.2), (0, nose - 0.17)], 'top', 0.008); s.line([(0.72, back), (0.74, tail + 0.12)], 'top', 0.008)
    s.line([(1.0, 0.24), (-0.9, 0.24)], width=0.04, name='trim')
    if square: s.line([(nose - 0.3, 0.71), (0.4, 0.735), (-0.75, 0.72)], width=0.008)
    body = s.object(f'{name}-body'); s.bm.free(); open_arches(body, spec['wheels'], spec['radius'] + 0.055, spec['radius'], 0.96)
    extra = []
    if square:
        for x in (0.43, 0.68): extra += [rod('lamp', (side * x, 0.695, nose - 0.055), 0.078, 0.07) for side in (1, -1)] + [hoop('drl', (side * x, 0.695, nose - 0.018), 0.072, 0.009) for side in (1, -1)]
        extra += [block('chrome', (0, 0.695, nose - 0.05), (0.6, 0.012, 0.03), 0.004), block('trim', (0, 1.02, 1.55), (0.5, 0.06, 0.6), 0.03, (0.05, 0, 0)), block('gap', (0, 1.035, 1.845), (0.42, 0.032, 0.03), 0.006), block('trim', (0, 1.088, tail + 0.13), (1.66, 0.045, 0.16), 0.01, (-0.12, 0, 0)), block('trim', (0, 0.245, nose - 0.04), (1.5, 0.02, 0.2), 0.008)]
    else:
        extra += [block('trim', (0, 0.46 + i * 0.045, nose - 0.05), (1.0, 0.007, 0.02), 0.003) for i in range(4)]
        extra += [block('trim', (0, 1.2, tail + 0.16), (1.5, 0.022, 0.2), 0.009, (-0.1, 0, 0)), *[block('trim', (side * 0.6, 1.13, tail + 0.17), (0.025, 0.13, 0.1), 0.008) for side in (1, -1)], *[block('tailbar', (side * x, 0.865, tail + 0.004), (0.055, 0.145, 0.03), 0.01, (0.1, 0, side * 0.05)) for side in (1, -1) for x in (0.4, 0.54, 0.68)], block('trim', (0, 0.225, nose - 0.08), (1.35, 0.02, 0.22), 0.008), *[block('trim', (side * 0.42, 0.945, 1.5), (0.16, 0.015, 0.34), 0.006, (0.05, 0, 0)) for side in (1, -1)]]
    mirror = z0 - 0.1
    for side in (1, -1):
        extra += [block('paint', (side * 1.0, 1.03, mirror), (0.2, 0.12, 0.1), 0.045, (0, side * 0.2, 0), 4), block('trim', (side * 0.89, 0.985, mirror + 0.005), (0.16, 0.03, 0.06), 0.012), block('glass', (side * 1.0, 1.032, mirror - 0.048), (0.165, 0.09, 0.012), 0.005, (0, side * 0.2, 0))]
        extra += [block('chrome', (side * 0.93, 0.85, z1 + 0.18), (0.03, 0.024, 0.19), 0.01)] + [rod('chrome', (side * x, 0.33, tail - 0.01), 0.045, 0.16) for x in (0.5, 0.62)] + [rod('gap', (side * x, 0.33, tail - 0.085), 0.036, 0.02) for x in (0.5, 0.62)]
    extra += [block('plate', (0, 0.36 if square else 0.38, nose + 0.012), (0.5, 0.115, 0.012), 0.004), block('plate', (0, 0.6, tail - 0.012), (0.5, 0.115, 0.012), 0.004)]
    extra += [block('inside', (0, 0.26, -0.2), (1.66, 0.05, 2.3), 0.02), block('inside', (0, 0.84, 0.76), (1.5, 0.28, 0.4), 0.09), block('inside', (0, 0.52, 0.15), (0.26, 0.34, 1.1), 0.05), block('inside', (0, 0.95, -1.1), (1.3, 0.05, 0.5), 0.02)]
    extra += [block('inside', (side * 0.82, 0.62, -0.1), (0.06, 0.62, 1.7), 0.02) for side in (1, -1)] + seats((0.0, -0.72), 0.38, 0.36)
    ring = hoop('trim', (0.38, 0.9, 0.42), 0.18, 0.017); ring.rotation_euler = (math.pi / 2 - 0.4, 0, 0); extra.append(ring)
    w = wheel(spec['radius'], spec['tread'], 5 if square else 7, spec['radius'] * 0.74); w.name = f'{name}-wheel'
    return [body, join(extra, f'{name}-fittings'), w]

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

BIKES = {'bike': {'wheels': (0.68, -0.62), 'radius': 0.3, 'track': 0, 'length': 2.1}, 'sportbike': {'wheels': (0.74, -0.7), 'radius': 0.31, 'track': 0, 'length': 2.1}}
def motorcycle(name, spec):
    """`bike` carries parcels and karak; `sportbike` carries regrets."""
    sport = name == 'sportbike'; (f, k), R = spec['wheels'], spec['radius']; both = (1, -1); made = []
    if sport:
        body = [loft('paint', [(0.98, 0.86, 0.03, 0.05), (0.92, 0.87, 0.11, 0.1), (0.78, 0.87, 0.18, 0.17), (0.55, 0.82, 0.215, 0.25), (0.3, 0.72, 0.2, 0.32), (0.08, 0.62, 0.17, 0.3), (-0.12, 0.52, 0.13, 0.2), (-0.2, 0.47, 0.06, 0.1)], 2.6),
                loft('paint', [(0.4, 0.92, 0.08, 0.06), (0.28, 0.96, 0.15, 0.11), (0.08, 0.96, 0.17, 0.12), (-0.12, 0.9, 0.12, 0.09), (-0.24, 0.86, 0.07, 0.04)]), loft('paint', [(-0.42, 0.86, 0.13, 0.05), (-0.62, 0.93, 0.13, 0.055), (-0.85, 1.0, 0.09, 0.045), (-1.0, 1.04, 0.03, 0.02)]),
                loft('paint', [(f + 0.2, R + 0.24, 0.05, 0.02), (f + 0.05, R + 0.33, 0.075, 0.03), (f - 0.16, R + 0.31, 0.07, 0.03), (f - 0.27, R + 0.2, 0.05, 0.02)])]
        made += [loft('seat', [(-0.14, 0.86, 0.1, 0.03), (-0.3, 0.86, 0.15, 0.045), (-0.46, 0.9, 0.13, 0.04)]), loft('glass', [(0.88, 0.98, 0.07, 0.02), (0.7, 1.06, 0.14, 0.05), (0.5, 1.12, 0.12, 0.03)]), block('gap', (0, 0.83, 0.94), (0.14, 0.03, 0.04), 0.01)]
        made += [block('drl', (side * 0.1, 0.875, 0.905), (0.09, 0.028, 0.05), 0.01, (0, side * 0.5, side * 0.2)) for side in both] + [block('tailbar', (0, 1.0, -0.96), (0.13, 0.03, 0.05), 0.01), rod('chrome', (0.17, 0.5, -0.62), 0.06, 0.42), rod('gap', (0.17, 0.5, -0.835), 0.045, 0.02), block('dark', (0, 0.42, 0.02), (0.26, 0.3, 0.44), 0.06), block('plate', (0, 0.78, -0.99), (0.2, 0.13, 0.01), 0.004, (0.2, 0, 0)), beam('dark', (0, 0.93, -0.82), (0, 0.76, -0.985), 0.02), beam('dark', (0, 0.72, -0.55), (0, 0.9, -0.75), 0.022)]
        bar, grip = (0.98, 0.46), 0.3
        made += [beam('trim', (side * 0.05, 0.98, 0.46), (side * grip, 0.96, 0.4), 0.014) for side in both]
        made += [block('paint', (side * 0.27, 1.12, 0.62), (0.13, 0.07, 0.05), 0.02) for side in both] + [beam('trim', (side * 0.14, 1.02, 0.7), (side * 0.25, 1.11, 0.63), 0.008) for side in both]
    else:
        body = [loft('paint', [(0.4, 0.8, 0.08, 0.05), (0.3, 0.83, 0.14, 0.1), (0.1, 0.83, 0.16, 0.115), (-0.08, 0.79, 0.11, 0.07)]), block('paint', (0, 1.03, -0.72), (0.5, 0.46, 0.48), 0.035, (0, 0, 0), 3), loft('paint', [(f + 0.24, R + 0.2, 0.045, 0.015), (f + 0.06, R + 0.33, 0.065, 0.02), (f - 0.14, R + 0.32, 0.065, 0.02), (f - 0.3, R + 0.16, 0.045, 0.015)])]
        body += [block('paint', (side * 0.11, 0.6, -0.2), (0.05, 0.2, 0.26), 0.03) for side in both]
        made += [loft('seat', [(-0.02, 0.8, 0.1, 0.04), (-0.18, 0.79, 0.14, 0.055), (-0.44, 0.8, 0.13, 0.05)]), block('white', (0, 1.07, -0.963), (0.4, 0.14, 0.006), 0.002), block('dark', (0, 1.27, -0.72), (0.52, 0.03, 0.5), 0.01), rod('chrome', (0, 0.93, 0.5), 0.095, 0.1), rod('drl', (0, 0.93, 0.553), 0.078, 0.012), block('dark', (0, 0.36, 0.0), (0.24, 0.24, 0.36), 0.05), rod('steel', (0, 0.54, 0.08), 0.085, 0.2, 'h'), *[rod('dark', (0, 0.48 + i * 0.035, 0.08), 0.105, 0.012, 'h') for i in range(5)]]
        made += [beam('chrome', (0.09, 0.5, 0.17), (0.13, 0.26, 0.14), 0.02), beam('chrome', (0.13, 0.26, 0.14), (0.15, 0.27, -0.3), 0.02), beam('chrome', (0.15, 0.27, -0.28), (0.16, 0.34, -0.85), 0.036), block('tailbar', (0, 0.74, -0.97), (0.14, 0.05, 0.03), 0.01), block('dark', (0, 0.66, -0.8), (0.12, 0.03, 0.4), 0.01, (0.3, 0, 0)), block('plate', (0, 0.62, -0.99), (0.2, 0.13, 0.01), 0.004), beam('dark', (0.12, 0.72, -0.5), (0.12, 0.72, -0.95), 0.012), beam('dark', (-0.12, 0.72, -0.5), (-0.12, 0.72, -0.95), 0.012)]
        bar, grip = (1.08, 0.36), 0.36
        made += [beam('chrome', (0, 1.0, 0.42), (side * 0.2, 1.07, 0.38), 0.012) for side in both] + [beam('chrome', (side * 0.2, 1.07, 0.38), (side * grip, 1.06, 0.3), 0.012) for side in both] + [beam('trim', (side * 0.22, 1.07, 0.38), (side * 0.26, 1.24, 0.34), 0.007) for side in both] + [loft('trim', [(0.36, 1.26, 0.055, 0.035), (0.33, 1.26, 0.06, 0.04)], x=side * 0.28) for side in both]
    ends = bar[1] - (0.06 if sport else 0.06)
    made += [beam('rubber', (side * (grip - 0.03), bar[0] - 0.02, ends), (side * (grip + 0.09), bar[0] - 0.03, ends - 0.02), 0.019) for side in both]
    made += [beam('steel', (side * 0.095, R, f), (side * 0.085, bar[0] - 0.08, bar[1] + 0.02), 0.024) for side in both] + [beam('dark', (side * 0.1, R, k), (side * 0.09, 0.42, -0.05), 0.026) for side in both] + [beam('dark', (0, 0.84, 0.36), (0, 0.45, 0.24), 0.028), beam('dark', (0, 0.74, 0.0), (0, 0.72, -0.6), 0.025), beam('trim', (-0.24, 0.32, -0.08), (0.24, 0.32, -0.08), 0.014), beam('steel', (-0.1, 0.62, -0.42), (-0.1, 0.36, k + 0.1), 0.03), beam('steel', (0.1, 0.62, -0.42), (0.1, 0.36, k + 0.1), 0.03)]
    w = wheel(R, 0.15 if sport else 0.11, 5 if sport else 8, R * (0.72 if sport else 0.78)); w.name = f'{name}-wheel'
    return [join(body, f'{name}-body'), join(made, f'{name}-fittings'), w]

CAB = {
    'nose': 4.25, 'tail': 2.2, 'wheels': (3.15,),
    'curves': {
        'width': [(2.2, 1.17), (2.28, 1.22), (3.0, 1.235), (3.9, 1.225), (4.15, 1.18), (4.25, 1.06)], 'low': [(2.2, 0.72), (3.4, 0.7), (4.1, 0.5), (4.25, 0.55)], 'belt': [(2.2, 1.72), (3.6, 1.72), (4.1, 1.68), (4.25, 1.6)],
        'top': [(2.2, 2.82), (2.3, 2.95), (3.0, 3.02), (3.5, 2.98), (3.78, 2.82), (3.98, 2.25), (4.14, 1.78), (4.25, 1.64)], 'inset': [(2.2, 0.03), (4.25, 0.03)], 'power': [(2.2, 6.0), (3.5, 5.4), (4.25, 3.4)], 'lean': [(2.2, 0.05), (3.6, 0.07), (4.25, 0.0)],
    },
}
TRUCKS = {name: {'wheels': (3.15, -2.0, -3.15), 'radius': 0.5, 'track': 1.04, 'length': 9.0} for name in ('tanker', 'tipper')}
def truck(name, spec):
    """A flat-nosed lorry with a water tank or a tipping bed."""
    s = Shell(CAB); both = (1, -1); R = spec['radius']; tank = name == 'tanker'
    s.glaze([(1.0, 3.92), (1.0, 2.5), (0.72, 2.5), (0.72, 3.7)], 'trim'); s.glaze([(0.97, 3.84), (0.97, 2.6), (0.74, 2.6), (0.74, 3.62)], 'glass'); s.glaze([(0, 4.12), (0.86, 4.12), (0.66, 3.8), (0, 3.8)], 'trim'); s.glaze([(0, 4.08), (0.82, 4.08), (0.64, 3.83), (0, 3.83)], 'glass')
    s.cut([(0.8, 1.45), (0.84, 0.98), (-0.84, 0.98), (-0.8, 1.45)], 'trim', 'front', both=False, push=0.03); s.cut([(1.02, 0.86), (1.02, 0.6), (-1.02, 0.6), (-1.02, 0.86)], 'trim', 'front', both=False)
    for a, b in (((3.85, 1.7), (3.78, 0.85)), ((2.5, 1.7), (2.5, 0.85))): s.line([a, b], width=0.012)
    cab = s.object('cab'); s.bm.free(); open_arches(cab, (3.15,), R + 0.12, R, 1.22); made, painted = [], [cab]
    made += [block('drl', (side * 0.86, 0.76, 4.22), (0.3, 0.14, 0.07), 0.03) for side in both] + [block('amber', (side * 1.1, 1.2, 4.1), (0.1, 0.16, 0.12), 0.03) for side in both] + [block('chrome', (0, 1.06 + i * 0.09, 4.22), (1.5, 0.018, 0.03), 0.005) for i in range(4)] + [block('dark', (0, 0.5, 4.2), (2.3, 0.2, 0.16), 0.05), block('plate', (0, 0.5, 4.29), (0.5, 0.115, 0.012), 0.004)]
    made += [block('trim', (side * 1.42, 2.15, 3.9), (0.2, 0.5, 0.09), 0.03) for side in both] + [beam('trim', (side * 1.18, 2.45, 3.85), (side * 1.4, 2.35, 3.9), 0.018) for side in both] + [block('dark', (side * 1.1, 0.62, 2.6), (0.28, 0.06, 0.4), 0.015) for side in both] + [block('amber', (side * x, 2.985 if x < 0.5 else 2.95, 3.5), (0.12, 0.07, 0.07), 0.015) for side in both for x in (0.35, 0.95)]
    made += [block('inside', (0, 1.25, 3.0), (2.2, 0.1, 1.5), 0.02), block('inside', (0, 1.62, 3.85), (2.1, 0.3, 0.35), 0.08), block('inside', (0, 2.1, 2.3), (2.2, 1.4, 0.05), 0.01)] + [block('seat', (side * 0.6, 1.5, 2.85), (0.6, 0.18, 0.55), 0.06) for side in both] + [block('seat', (side * 0.6, 1.95, 2.56), (0.58, 0.8, 0.15), 0.06) for side in both]
    made += [block('dark', (side * 0.42, 0.78, -1.05), (0.12, 0.24, 6.6), 0.02) for side in both] + [block('dark', (0, 0.72, z), (0.9, 0.14, 0.14), 0.03) for z in (1.9, -2.0, -3.15, -4.2)] + [rod('steel', (0, R, z), 0.1, 2.0, 'x') for z in spec['wheels']] + [rod('steel', (1.0, 0.8, 0.9), 0.27, 1.1), rod('dark', (-1.0, 0.8, 1.2), 0.22, 0.5), rod('dark', (-1.0, 0.8, 0.55), 0.22, 0.5)]
    made += [block('dark', (side * 1.04, 1.13, -2.58), (0.42, 0.03, 2.5), 0.01) for side in both] + [block('rubber', (side * 1.04, 0.72, -3.86), (0.44, 0.62, 0.02), 0.005) for side in both] + [block('dark', (0, 0.62, -4.3), (2.3, 0.16, 0.1), 0.03)] + [block('tailbar', (side * 0.95, 0.88, -4.32), (0.34, 0.13, 0.04), 0.015) for side in both] + [block('plate', (0, 0.88, -4.35), (0.5, 0.115, 0.012), 0.004)]
    if tank:
        painted.append(loft('paint', [(1.95, 2.0, 0.95, 0.62), (1.88, 2.0, 1.1, 0.76), (1.7, 2.0, 1.17, 0.83), (-3.95, 2.0, 1.17, 0.83), (-4.12, 2.0, 1.1, 0.76), (-4.2, 2.0, 0.95, 0.62)], 2.5, 48))
        made += [loft('white', [(z + 0.03, 2.0, 1.185, 0.845), (z - 0.03, 2.0, 1.185, 0.845)], 2.5, 48) for z in (1.4, -0.2, -1.8, -3.6)] + [block('white', (0, 2.86, -1.1), (0.5, 0.03, 5.0), 0.01)] + [rod('steel', (0, 2.93, z), 0.26, 0.12, 'h') for z in (0.7, -2.5)] + [block('dark', (side * 0.5, 1.14, z), (0.16, 0.3, 0.3), 0.03) for side in both for z in (1.2, -0.6, -2.4, -3.8)]
        made += [beam('steel', (side * 0.2 + 0.5, 0.9, -4.28), (side * 0.2 + 0.5, 2.85, -4.26), 0.018) for side in both] + [beam('steel', (0.3, 1.1 + i * 0.28, -4.275), (0.7, 1.1 + i * 0.28, -4.275), 0.013) for i in range(7)] + [rod('steel', (-0.45, 1.25, -4.3), 0.09, 0.3), hoop('dark', (-0.45, 1.25, -4.42), 0.12, 0.018), *[hoop('dark', (-1.13, 1.38, z), 0.2, 0.045, 'x') for z in (0.2, 0.3)]]
    else:
        painted += [block('paint', (side * 1.17, 1.88, -1.12), (0.07, 1.15, 6.1), 0.02) for side in both] + [block('paint', (0, 1.95, 1.93), (2.4, 1.3, 0.07), 0.02), block('paint', (0, 1.85, -4.17), (2.3, 1.05, 0.07), 0.02), block('paint', (0, 2.62, 2.35), (2.3, 0.06, 0.9), 0.02)]
        painted += [block('paint', (side * 1.225, 1.88, z), (0.06, 1.1, 0.12), 0.015) for side in both for z in (1.5, 0.5, -0.5, -1.5, -2.5, -3.6)]
        made += [block('dark', (0, 1.28, -1.12), (2.36, 0.1, 6.1), 0.02), block('steel', (0, 1.08, -1.2), (0.7, 0.22, 5.6), 0.03), loft('sand', [(1.8, 1.7, 1.05, 0.2), (1.2, 1.85, 1.12, 0.45), (0.2, 1.95, 1.12, 0.66), (-1.0, 1.9, 1.12, 0.6), (-2.2, 1.95, 1.12, 0.68), (-3.4, 1.8, 1.12, 0.4), (-4.05, 1.65, 1.05, 0.15)], 2.2)]
    w = wheel(R, 0.34, 8, R * 0.56); w.name = f'{name}-wheel'
    return [join(painted, f'{name}-body'), join(made, f'{name}-fittings'), w]

def echo(name, spec):
    s = Shell(spec); nose, tail = spec['nose'], spec['tail']
    s.glaze([(1.0, 0.9), (1.0, -1.42), (0.84, -1.3), (0.5, -0.98), (0.47, 0.12), (0.6, 0.55)], 'trim')
    s.glaze([(0.95, 0.72), (0.95, -0.2), (0.53, -0.2), (0.53, 0.12), (0.65, 0.45)], 'glass'); s.glaze([(0.95, -0.3), (0.95, -0.98), (0.6, -0.9), (0.53, -0.8), (0.53, -0.3)], 'glass'); s.glaze([(0.95, -1.03), (0.95, -1.28), (0.84, -1.2), (0.66, -0.97)], 'glass')
    s.glaze([(0.0, 1.0), (0.84, 1.0), (0.44, 0.3), (0.0, 0.24)], 'trim'); s.glaze([(0.0, 0.95), (0.77, 0.95), (0.42, 0.34), (0.0, 0.28)], 'glass')
    s.glaze([(0.0, -0.93), (0.42, -0.96), (0.68, -1.44), (0.0, -1.49)], 'trim'); s.glaze([(0.0, -0.97), (0.39, -1.0), (0.63, -1.41), (0.0, -1.46)], 'glass')
    # Face: big almond lamps, a small mouth with one bar across it, a plain bumper.
    s.cut([(0.33, 0.622), (0.35, 0.7), (0.5, 0.762), (0.66, 0.792), (0.745, 0.76), (0.72, 0.68), (0.56, 0.622)], 'disc', 'front'); s.cut([(0.4, 0.645), (0.41, 0.7), (0.52, 0.735), (0.54, 0.65)], 'drl', 'front'); s.cut([(0.66, 0.7), (0.665, 0.765), (0.72, 0.762), (0.715, 0.71)], 'amber', 'front')
    s.cut([(0.27, 0.688), (0.23, 0.605), (-0.23, 0.605), (-0.27, 0.688)], 'trim', 'front', both=False, push=0.03)
    s.cut([(0.5, 0.42), (0.46, 0.3), (-0.46, 0.3), (-0.5, 0.42)], 'trim', 'front', both=False, push=0.03); s.line([(0.72, 0.57), (0.4, 0.545), (0, 0.54)], 'front', 0.007)
    # Tail: upright lamps in the corners, the plate in the boot lid.
    s.cut([(0.53, 0.74), (0.5, 0.985), (0.74, 0.985), (0.79, 0.74)], 'tail', 'rear'); s.cut([(0.55, 0.86), (0.535, 0.96), (0.72, 0.96), (0.74, 0.86)], 'tailbar', 'rear'); s.cut([(0.56, 0.765), (0.555, 0.825), (0.745, 0.825), (0.755, 0.765)], 'chrome', 'rear')
    s.line([(0.47, 1.02), (0.46, 0.68), (0, 0.67)], 'rear', 0.007); s.line([(0.78, 0.62), (0.4, 0.6), (0, 0.6)], 'rear', 0.007)
    # Doors, wheel-arch joints, bonnet and boot gaps, and the rubbing strip every one of them had.
    s.line([(0.74, 0.92), (0.74, 0.6), (0.68, 0.27)]); s.line([(-0.25, 0.955), (-0.25, 0.27)]); s.line([(-1.0, 0.99), (-1.02, 0.86), (-0.86, 0.6), (-0.74, 0.27)]); s.line([(0.68, 0.27), (-0.74, 0.27)])
    s.line([(0.72, 0.93), (0.7, 1.3), (0.62, 1.7), (0.42, 1.92), (0, 1.97)], 'top', 0.007); s.line([(0.68, -1.5), (0.69, -1.8), (0.66, -2.0)], 'top', 0.007)
    s.line([(tail + 0.3, 0.56), (-1.55, 0.555)], width=0.03, name='trim'); s.line([(-0.74, 0.55), (0.76, 0.545)], width=0.032, name='trim')
    body = s.object(f'{name}-body'); s.bm.free(); open_arches(body, spec['wheels'], 0.342, spec['radius'], 0.86)
    extra = [block('chrome', (0, 0.648, 2.058), (0.46, 0.012, 0.02), 0.004), block('plate', (0, 0.47, 2.09), (0.5, 0.115, 0.012), 0.004), block('plate', (0, 0.79, -2.088), (0.5, 0.115, 0.012), 0.004), block('chrome', (0.42, 0.3, -2.02), (0.05, 0.05, 0.12), 0.018)]
    for side in (1, -1):
        extra += [block('trim', (side * 0.905, 0.99, 0.62), (0.17, 0.12, 0.1), 0.04, (0, side * 0.2, 0), 4), block('trim', (side * 0.82, 0.955, 0.63), (0.12, 0.03, 0.06), 0.012), block('glass', (side * 0.905, 0.992, 0.572), (0.14, 0.09, 0.012), 0.005, (0, side * 0.2, 0))]
        extra += [block('trim', (side * 0.838, 0.83, z), (0.03, 0.03, 0.17), 0.01) for z in (-0.1, -0.84)]
        extra += [block('inside', (side * 0.74, 0.62, -0.15), (0.05, 0.6, 1.8), 0.02)]
    extra += [block('inside', (0, 0.27, -0.2), (1.44, 0.05, 2.1), 0.02), block('inside', (0, 0.82, 0.72), (1.36, 0.28, 0.36), 0.08), block('inside', (0, 0.96, -1.22), (1.2, 0.05, 0.42), 0.02)] + seats((0.02, -0.72), 0.34)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.18, minor_radius=0.017, major_segments=36, minor_segments=10, location=B(0.34, 0.92, 0.44), rotation=(math.pi / 2 - 0.4, 0, 0)); ring = bpy.context.object; ring.data.materials.append(material('trim')); extra.append(ring)
    w = wheel(spec['radius'], 0.185, 7); w.name = f'{name}-wheel'
    return [body, join(extra, f'{name}-fittings'), w]

def preview(objects, spec, folder, name):
    sc = bpy.context.scene; radius = spec.get('radius', 0.33)
    for o in bpy.data.objects:
        if o.type in {'MESH', 'CAMERA'}: o.hide_render = o not in objects
    body, fittings, w = objects
    track = spec.get('track', 0.82 if 'tread' in spec else 0.79)
    for z in spec['wheels']:
        for side in (1, -1) if track else (1,):
            c = w.copy(); bpy.context.collection.objects.link(c); c.location = B(side * track, radius, z); c.rotation_euler = (0, 0, 0 if side > 0 else math.pi)
    w.hide_render = True
    g = material('glass'); next(n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = 0.45
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; tree = world.node_tree; sky = tree.nodes.new('ShaderNodeTexEnvironment'); sky.image = bpy.data.images.load(str(OUT.parents[1] / 'assets-src/polyhaven/hdri/qwantani_noon.hdr')); tree.links.new(sky.outputs[0], tree.nodes['Background'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 58
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.render.image_settings.file_format = 'JPEG'
    for view, eye in (('front', (4.6, 1.8, 6.4)), ('rear', (4.4, 2.0, -6.6))):
        size = spec.get('length', 4.8) / 4.8; cam.location = B(*(e * size for e in eye)); cam.rotation_euler = (B(0, 0.68 * size, 0) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{folder}/{name}-{view}.jpg'; bpy.ops.render.render(write_still=True)

# With a folder and names, only those models are built and rendered, and cars.glb is left alone.
folder, *only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [None]
reset()
MAKERS = {'saloon': (lambda name, spec: saloon(), SALOON), **{n: (workhorse, spec) for n, spec in (('suv', SUV), ('pickup', PICKUP), ('van', VAN))}, 'echo': (echo, ECHO), 'muscle': (coupe, MUSCLE), 'fastback': (coupe, FASTBACK), **{n: (motorcycle, spec) for n, spec in BIKES.items()}, **{n: (truck, spec) for n, spec in TRUCKS.items()}}
fleet = {name: (make(name, spec), spec) for name, (make, spec) in MAKERS.items() if not only or name in only}
for made, _ in fleet.values(): tidy(made)
if folder:
    for name, (made, spec) in fleet.items(): preview(made, spec, folder, name)
if not only:
    for made, _ in fleet.values():  # traffic is seen from further away, so its wheels can be much lighter
        lite = made[2].copy(); lite.data = made[2].data.copy(); lite.name = made[2].name + '-lite'; bpy.context.collection.objects.link(lite)
        bpy.context.view_layer.objects.active = lite; m = lite.modifiers.new('less', 'DECIMATE'); m.ratio = 0.24; bpy.ops.object.modifier_apply(modifier='less')
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'cars.glb'), export_format='GLB', export_apply=True, export_texcoords=False, export_animations=False)
