"""Builds public/assets/people-{m,f}.glb from the Rocketbox sources.

Run: Blender -b --factory-startup -P tools/assets/build-people.py
Every male avatar shares one skeleton, so bodies and heads become interchangeable parts. Face and finger bones are
folded into the head and hands, and the motions are copied over with their forward travel removed.
"""
import bmesh, bpy, math, sys
import numpy as np
from pathlib import Path
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'assets-src' / 'rocketbox', ROOT / 'public' / 'assets'
PRE = 'Bip01 '
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
CROWN = 1.752  # everything above this height is hidden by the kumma or massar
FPS = 30

def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)

def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=str(path))
    new = [o for o in bpy.data.objects if o not in before]
    return next(o for o in new if o.type == 'ARMATURE'), next((o for o in new if o.type == 'MESH'), None), new

def fold_weights(mesh, arm):
    """Moves the weights of dropped bones to their nearest kept ancestor."""
    target = {}
    for bone in arm.data.bones:
        b = bone
        while b and b.name[len(PRE):] not in KEEP: b = b.parent
        target[bone.name] = b.name if b else PRE + 'Pelvis'
    index = {g.index: g.name for g in mesh.vertex_groups}
    weights = [[(target.get(index[g.group], PRE + 'Pelvis'), g.weight) for g in v.groups] for v in mesh.data.vertices]
    mesh.vertex_groups.clear()
    groups = {PRE + b: mesh.vertex_groups.new(name=PRE + b) for b in KEEP}
    for i, pairs in enumerate(weights):
        merged = {}
        for name, w in pairs: merged[name] = merged.get(name, 0) + w
        top = sorted(merged.items(), key=lambda p: -p[1])[:4]
        total = sum(w for _, w in top) or 1
        for name, w in top: groups[name].add([i], w / total, 'REPLACE')

def paint(material, folder, size):
    base = material.name.split('.')[0]
    material.name = base
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    out, bsdf = tree.nodes.new('ShaderNodeOutputMaterial'), tree.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.55 if 'head' in base else 0.85
    tree.links.new(bsdf.outputs[0], out.inputs[0])
    def image(kind):
        path = folder / f'{base}_{kind}.tga'
        if not path.exists(): return None
        node = tree.nodes.new('ShaderNodeTexImage'); node.image = bpy.data.images.load(str(path)); node.image.scale(size, size)
        return node
    colour, normal = image('color'), image('normal')
    tree.links.new(colour.outputs[0], bsdf.inputs['Base Color'])
    if 'opacity' in base:
        tree.links.new(colour.outputs[1], bsdf.inputs['Alpha'])
    if normal:
        normal.image.colorspace_settings.name = 'Non-Color'
        bump = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(normal.outputs[0], bump.inputs['Color']); tree.links.new(bump.outputs[0], bsdf.inputs['Normal'])

def part(source, name, keep_face, arm):
    """Copies `source`, keeping only the faces that `keep_face(material name, centre)` accepts."""
    obj = source.copy(); obj.data = source.data.copy(); obj.name = obj.data.name = name
    bpy.context.collection.objects.link(obj)
    names = [m.name for m in obj.data.materials]
    bm = bmesh.new(); bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep_face(names[f.material_index], f.calc_center_median())], context='FACES')
    bm.to_mesh(obj.data); bm.free()
    used = sorted({p.material_index for p in obj.data.polygons})
    materials = [obj.data.materials[i] for i in used]
    slots = [used.index(p.material_index) for p in obj.data.polygons]
    obj.data.materials.clear()
    for m in materials: obj.data.materials.append(m)
    obj.data.polygons.foreach_set('material_index', slots)
    obj.parent = arm
    for m in obj.modifiers:
        if m.type == 'ARMATURE': m.object = arm
    return obj

def clean_cloth(image):
    """Evens out the robe's colour. The scan has brown shade, and a bare patch, where a headscarf used to hang."""
    w, h = image.size
    px = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    rgb = px[..., :3]; hi, lo = rgb.max(2), rgb.min(2); sat = (hi - lo) / np.maximum(hi, 1e-3)
    cloth = ((hi > 0.42) & (sat < 0.24)).astype(np.float32)
    def blur(a, r):
        for axis in (0, 1):
            for _ in range(3):
                pad = [(0, 0)] * a.ndim; pad[axis] = (r + 1, r)
                c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64); n = a.shape[axis]
                a = ((np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis) - np.take(c, range(n), axis)) / (2 * r + 1)).astype(np.float32)
        return a
    r = w // 50; weight = blur(cloth, r); local = blur(rgb * cloth[..., None], r) / np.maximum(weight, 1e-3)[..., None]
    target = np.array([0.80, 0.79, 0.775], np.float32)
    brown = np.clip((blur(sat * cloth, r) / np.maximum(weight, 1e-3) - 0.03) / 0.05, 0.25, 1)[..., None]
    fixed = np.clip(rgb * (target / np.maximum(local, 0.05)) ** brown, 0, 1)
    out = np.where(cloth[..., None] > 0, fixed, rgb)
    v, u = np.mgrid[0:h, 0:w]; v, u = v / h, u / w
    bare = (cloth == 0) & (u > 0.33) & (u < 0.67) & (v > 0.5) & (v < 0.68)
    out[bare] = target
    px[..., :3] = out; image.pixels.foreach_set(px.ravel()); image.update(); image.pack()

def sew_back(robe, donor):
    """Closes the open upper back of the robe with a smooth panel and a standing collar."""
    if 'custom_normal' in robe.data.attributes: robe.data.attributes.remove(robe.data.attributes['custom_normal'])
    bm = bmesh.new(); bm.from_mesh(robe.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    ragged = [f for f in bm.faces if (c := f.calc_center_median()).y > 0.045 and c.z > 1.385 and abs(c.x) < 0.165]
    bmesh.ops.delete(bm, geom=ragged, context='FACES')
    uv, deform = bm.loops.layers.uv.active, bm.verts.layers.deform.active
    border = {v: [e.other_vert(v) for e in v.link_edges if e.is_boundary] for v in bm.verts if v.is_boundary and v.co.z > 1.3}
    back = max((v for v in border if abs(v.co.x) < 0.06), key=lambda v: v.co.y)
    def walk(side):
        """From the middle of the back up over one shoulder to the collar."""
        path = [back]; goal = Vector((side * 0.08, 0.018, 1.545))
        options = [v for v in border[back] if v in border]
        path.append(max(options, key=lambda v: v.co.x * side))
        while (path[-1].co - goal).length > 0.026:
            onward = [v for v in border.get(path[-1], []) if v in border and v not in path]
            if not onward: break
            path.append(min(onward, key=lambda v: (v.co - goal).length))
        return path
    right, left = walk(1), walk(-1)
    outer = right[::-1] + left[1:]
    print('SEW border', len(outer), 'ends', [round(c, 3) for c in outer[0].co], [round(c, 3) for c in outer[-1].co])
    along = [0.0]
    for a, b in zip(outer, outer[1:]): along.append(along[-1] + (b.co - a.co).length)
    inner = [Vector((0.074 * math.cos(math.pi * s / along[-1]), 0.012 + 0.068 * math.sin(math.pi * s / along[-1]), 1.549)) for s in along]
    rows, steps = [outer], 8
    for k in range(1, steps + 1):
        t = k / steps; row = []
        for o, i in zip(outer, inner):
            swell = (i - o.co).length * 0.13 * math.sin(math.pi * t)
            row.append(bm.verts.new(o.co.lerp(i, t) + Vector((o.co.x * 0.8, 0.8, 0.6)).normalized() * swell))
        rows.append(row)
    for out, lift in ((0.003, 0.016), (0.002, 0.034), (-0.002, 0.034), (-0.003, 0.004)):
        rows.append([bm.verts.new(Vector((i.x * (1 + out * 12), i.y + out * max(0, i.y) * 12, i.z + lift))) for i in inner])
    known = [(1.36, 0.655), (1.38, 0.64), (1.404, 0.611), (1.481, 0.558), (1.506, 0.529), (1.536, 0.516), (1.6, 0.505)]
    def height(z):
        for (z0, v0), (z1, v1) in zip(known, known[1:]):
            if z <= z1: return v0 + (v1 - v0) * max(0, (z - z0) / (z1 - z0))
        return known[-1][1]
    made = []
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(len(outer) - 1):
            f = bm.faces.new((a[i], a[i + 1], b[i + 1], b[i])); f.smooth = True; f.normal_update(); made.append(f)
            if k < steps and f.normal.dot(Vector((0, 0.8, 0.6))) < 0: f.normal_flip()
            for loop in f.loops:
                c = loop.vert.co; loop[uv].uv = (0.5 + 0.65 * c.x, height(c.z)) if k < steps else (0.5 + 0.65 * c.x, 0.8 + (c.z - 1.549))
    fresh = [v for row in rows[1:steps] for v in row]
    for _ in range(6): bmesh.ops.smooth_vert(bm, verts=fresh, factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    lookup = KDTree(len(donor.data.vertices))
    for v in donor.data.vertices: lookup.insert(v.co, v.index)
    lookup.balance()
    for row in rows[1:]:
        for v in row:
            for g in donor.data.vertices[lookup.find(v.co)[1]].groups: v[deform][g.group] = g.weight
    bmesh.ops.remove_doubles(bm, verts=[v for row in rows for v in row], dist=3e-4)
    bm.to_mesh(robe.data); bm.free()

def blank_logo(image):
    """Covers the maker's name on the hoodie's chest with the black of the stripe around it."""
    w, h = image.size
    px = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    rows, cols = slice(int(h * 0.478), int(h * 0.504)), slice(int(w * 0.518), int(w * 0.563))
    patch = px[rows, cols, :3]; patch[patch.max(2) > 0.13] = np.median(patch.reshape(-1, 3), axis=0)
    image.pixels.foreach_set(px.ravel()); image.update(); image.pack()

def fatten(obj, more=1.0):
    """A generous belly for Abboud: widens the torso and pushes the front out, leaving the arms alone."""
    for v in obj.data.vertices:
        x, y, z = v.co
        body = max(0.0, min(1.0, (0.27 - abs(x)) / 0.07))
        torso = max(0.0, 1 - ((z - 1.04) / 0.44) ** 2) * body
        lower = max(0.0, min(1.0, (1.0 - z) / 0.3)) * max(0.0, min(1.0, z / 0.25)) * 0.55 * body
        k = max(torso, lower) * more
        v.co = Vector((x * (1 + 0.38 * k), y * (1 + 0.5 * k) - (0.1 * torso * more if y < 0 else 0), z))

def prepare(folder, size=1024):
    arm, mesh, new = load(SRC / 'avatars' / folder / f'{folder}.fbx')
    for o in new: o.animation_data_clear()
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in (arm, mesh): o.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    fold_weights(mesh, arm)
    for m in mesh.data.materials: paint(m, SRC / 'avatars' / folder, size)
    return arm, mesh, [o for o in new if o not in (arm, mesh)]

def hair_of(mesh, name, arm):
    """The hair of a scan without its face: dark faces above the ears and the hairline. Fitted over the cap that is part of the other scan."""
    images = {}
    for i, m in enumerate(mesh.data.materials):
        image = next((n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and '_color' in n.image.name), None)
        if image: images[i] = (image.size[0], image.size[1], image.pixels[:])
    uv, key, hair = mesh.data.uv_layers.active.data, lambda c: tuple(round(v, 4) for v in c), set()
    for p in mesh.data.polygons:
        c, angle = p.center, math.degrees(math.atan2(abs(p.center.x), -p.center.y))
        line = 1.752 if angle < 48 else 1.69 if angle < 75 else 1.665 if angle < 105 else 1.6
        if c.z < line or p.material_index not in images: continue
        w, h, px = images[p.material_index]
        at = [(int(uv[l].uv.y % 1 * (h - 1)) * w + int(uv[l].uv.x % 1 * (w - 1))) * 4 for l in p.loop_indices]
        if 'opacity' in mesh.data.materials[p.material_index].name or sum(sum(px[a:a + 3]) / 3 for a in at) / len(at) < 0.2: hair.add(key(c))
    piece = part(mesh, name, lambda m, c: 'body' not in m and key(c) in hair, arm)
    for v in piece.data.vertices:
        x, y, z = v.co.x, v.co.y + 0.018, v.co.z
        front = max(0, -y / max(0.001, math.hypot(x, y))) ** 0.6 * min(1, max(0, (1.835 - z) / 0.05)) # the hairline comes down to where the cap began
        v.co = Vector((x * 0.965, y * (0.93 if y > 0 else 1.06) - 0.018, z - 0.004 - front * 0.031))
    return piece

def unhat(mesh, bald):
    """Takes the woollen hat off the courier's scan. The hat is laid on a bald skull, and covered with the hair of his own beard from where its brim was. Returns the faces of the hair."""
    image = next(n.image for m in mesh.data.materials if 'head' in m.name for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and '_color' in n.image.name)
    (w, h), px, uv, middle = image.size, image.pixels[:], mesh.data.uv_layers.active.data, Vector((0, -0.02, 1.69))
    def wool(u, v):
        a = (min(h - 1, max(0, int(v * h))) * w + min(w - 1, max(0, int(u * w)))) * 4; r, g, b = px[a:a + 3]
        return v > 0.6 and max(r, g, b) - min(r, g, b) < 0.07 and max(r, g, b) < 0.4
    hat = [p for p in mesh.data.polygons if 'head' in mesh.data.materials[p.material_index].name and p.center.z > 1.6 and sum(wool(*uv[l].uv) for l in p.loop_indices) * 2 >= len(p.loop_indices)]
    under = {v for p in hat for v in p.vertices}
    tree = BVHTree.FromPolygons([v.co[:] for v in bald.data.vertices], [p.vertices[:] for p in bald.data.polygons if p.center.z > 1.5])
    verts, near = mesh.data.vertices, {}
    for v in under:
        out = verts[v].co - middle; hit = tree.ray_cast(middle, out.normalized(), 0.3)[0]
        if hit: verts[v].co = middle + out.normalized() * ((hit - middle).length + 0.005)
    for e in mesh.data.edges:
        a, b = e.vertices
        if a in under and b in under: near.setdefault(a, []).append(b); near.setdefault(b, []).append(a)
    for _ in range(4):
        smooth = {v: verts[v].co.lerp(sum((verts[n].co for n in ns), Vector()) / len(ns), 0.5) for v, ns in near.items()}
        for v, co in smooth.items(): verts[v].co = co
    fold = lambda t: abs((t % 2) - 1)
    for p in hat:
        for l in p.loop_indices:
            co = verts[mesh.data.loops[l].vertex_index].co; a = math.atan2(co.x, -co.y)
            uv[l].uv = (0.335 + 0.055 * fold(a * 1.3), 0.5 + 0.07 * fold(co.z * 9))
    mesh.data.update(); print('UNHAT', len(hat), 'faces'); return {tuple(round(x, 4) for x in p.center) for p in hat}

def strip_bones(arm):
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if b.name[len(PRE):] not in KEEP: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')

def copy_motion(arm, path, name, first, last, uneven=False):
    """Copies world rotations bone by bone, and keeps the hips over one spot. `uneven` is for starts, stops and turns, whose pace and direction change on the way."""
    source, _, new = load(path)
    last = min(last, int(source.animation_data.action.frame_range[1])) if source.animation_data and source.animation_data.action else last
    scene, frames = bpy.context.scene, []
    for f in range(first, last + 1):
        scene.frame_set(f)
        frames.append({b: (source.matrix_world @ source.pose.bones[PRE + b].matrix).copy() for b in KEEP})
    for o in new: bpy.data.objects.remove(o)
    hips = [f['Pelvis'].translation.copy() for f in frames]
    drift = (hips[-1] - hips[0]) / (len(frames) - 1); drift.z = 0
    travel = drift.length * FPS
    middle = sum((h - drift * i for i, h in enumerate(hips)), Vector()) / len(hips)
    turn = Matrix.Rotation(-math.pi / 2 - math.atan2(drift.y, drift.x), 4, 'Z') if travel > 0.2 else Matrix()
    if uneven: # every frame is brought back over the spot and turned to the front; the sway of the hips is lost, which nobody sees in half a second
        yaw = [math.atan2(f['Pelvis'].col[2].y, f['Pelvis'].col[2].x) for f in frames]
        yaw = [yaw[0]] + [yaw[0] + math.remainder(y - yaw[0], math.tau) for y in yaw[1:]] if travel < 0.6 else [0] * len(yaw)
        spin = [Matrix.Rotation(yaw[0] - y, 4, 'Z') for y in yaw]
    action = bpy.data.actions.new(name)
    arm.animation_data_create(); arm.animation_data.action = action
    for i, frame in enumerate(frames):
        done = {}
        for b in KEEP:
            bone, pose = arm.data.bones[PRE + b], arm.pose.bones[PRE + b]
            parent = bone.parent
            rest = parent.matrix_local.inverted() @ bone.matrix_local if parent else bone.matrix_local
            base = done[parent.name] @ rest if parent else rest
            world = ((spin[i] if uneven else Matrix()) @ turn @ frame[b]).to_quaternion().to_matrix().to_4x4()
            if parent: world.translation = base.translation
            else:
                p = turn @ (hips[i] - drift * i - Vector((middle.x, middle.y, 0)))
                if uneven: p = Vector((0, 0, p.z))
                world.translation = Vector((p.x, p.y + bone.head_local.y, p.z))
            local = base.inverted() @ world
            pose.rotation_mode = 'QUATERNION'
            q = local.to_quaternion()
            if i and q.dot(pose.rotation_quaternion) < 0: q.negate()
            pose.rotation_quaternion = q
            pose.keyframe_insert('rotation_quaternion', frame=i)
            if not parent: pose.location = local.translation; pose.keyframe_insert('location', frame=i)
            done[bone.name] = world
    track = arm.animation_data.nla_tracks.new(); track.name = name
    track.strips.new(name, 0, action); arm.animation_data.action = None
    for pb in arm.pose.bones: pb.matrix_basis = Matrix()
    print('MOTION', name, 'speed', round(travel, 3), 'seconds', round((len(frames) - 1) / FPS, 2))

def export(name, keep):
    for o in list(bpy.data.objects):
        if o not in keep: bpy.data.objects.remove(o)
    bpy.context.scene.render.fps = FPS
    bpy.context.scene.frame_set(0)
    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / name), export_format='GLB', export_image_format='WEBP', export_image_quality=82, export_animation_mode='NLA_TRACKS', export_skins=True, export_def_bones=False, export_tangents=False, export_optimize_animation_size=True)

GESTURES = {'laugh': 'gestic_laugh_loud', 'shrug': 'gestic_shrug_01', 'sad': 'gestic_talk_sad_01', 'wave': 'wave_01', 'clap': 'claphands_01', 'drink': 'drink_drinking', 'think': 'gestic_thoughtful_01'}
def gestures(arm, sex):
    """Short expressive motions, cut at eight seconds."""
    for name, file in {**GESTURES, 'angry': 'gestic_talk_angry_01' if sex == 'f' else 'gestic_listen_angry_01'}.items(): copy_motion(arm, SRC / 'motions' / f'{sex}_{file}.max.fbx', name, 1, 240)

CASUAL = {'sporty': 'track', 'tourist': 'polo', 'office': 'shirt'}
def men():
    reset()
    arm, thobe, _ = prepare('Male_Adult_21')
    head = lambda m, c: 'head' in m and c.z < CROWN
    others = {folder: prepare(folder)[1] for folder in ('Male_Adult_19', 'Male_Adult_15', 'Male_Adult_17', 'Male_Adult_12', 'Male_Adult_05')}
    kurta = others['Male_Adult_15']
    clean_cloth(next(i for i in bpy.data.images if 'm251_body_color' in i.name))
    robe = part(thobe, 'body-dishdasha', lambda m, c: 'body' in m, arm)
    sew_back(robe, kurta)
    big = part(robe, 'body-big', lambda m, c: True, arm); fatten(big)
    parts = [robe, big, part(kurta, 'body-kurta', lambda m, c: 'body' in m, arm), part(thobe, 'head-young', head, arm)]
    for folder, name in (('Male_Adult_19', 'head-stern'), ('Male_Adult_15', 'head-haidozo'), ('Male_Adult_17', 'head-slim'), ('Male_Adult_12', 'head-calm'), ('Male_Adult_05', 'head-old')): parts.append(part(others[folder], name, (lambda m, c: head(m, c) and c.z < 1.738) if name == 'head-haidozo' else head, arm))
    for folder, name in (('Business_Male_04', 'head-broad'), ('Business_Male_05', 'head-sharp'), ('Business_Male_07', 'head-uncle'), ('Medical_Male_01', 'head-soft')): parts.append(part(prepare(folder, size=512)[1], name, head, arm))
    # The thobe heads were made to sit under a headscarf and have no back, so they borrow this one.
    parts.append(part(kurta, 'scalp', lambda m, c: 'head' in m and c.z < CROWN and c.y > -0.05 and c.z > 1.56, arm))
    # Whole people in working clothes, with their own hair, helmets and tools.
    for folder, name in (('Construction_Male_01', 'builder'), ('Construction_Male_03', 'foreman'), ('Delivery_Male_01', 'courier'), ('Gardener_Male_01', 'gardener'), ('Male_Adult_01', 'tourist'), ('Male_Adult_08', 'office'), ('Male_Adult_10', 'sporty')):
        whole = prepare(folder, size=512)[1]
        parts.append(part(whole, f'man-{name}', lambda m, c: 'tools' not in m, arm))
        if name == 'courier': hair = unhat(whole, prepare('Business_Male_04', size=512)[1]); parts.append(part(whole, 'crown-courier', lambda m, c: tuple(round(x, 4) for x in c) in hair, arm)) # Abboud goes bareheaded
        if name in ('office', 'sporty', 'courier', 'gardener'): parts.append(part(whole, f'head-{name}', head, arm))
        if name == 'sporty': parts.append(hair_of(whole, 'crown-haidozo', arm)) # Haidozo's own scan wears a cap
        # Clothes without the person: any head can wear them.
        if name in CASUAL: parts.append(part(whole, f'body-{CASUAL[name]}', lambda m, c: 'body' in m, arm))
    parts.append(part(others['Male_Adult_12'], 'body-denim', lambda m, c: 'body' in m, arm))
    hoodie = part(others['Male_Adult_17'], 'body-hoodie', lambda m, c: 'body' in m, arm); fatten(hoodie, 1.45); parts.append(hoodie) # only Abboud wears it
    blank_logo(next(i for i in bpy.data.images if 'm022_body_color' in i.name))
    # Tannah goes without a hat, so he needs the top of his head.
    parts.append(part(others['Male_Adult_17'], 'crown-slim', lambda m, c: 'body' not in m and not head(m, c), arm))
    strip_bones(arm)
    for file, name, a, b in (('m_idle_breathe_01', 'idle', 1, 83), ('m_walk_neutral', 'walk', 1, 33), ('m_run_neutral', 'run', 1, 24), ('m_gestic_talk_neutral_01', 'talk', 1, 420), ('m_sit_chair_idle_neutral_01', 'sit', 1, 240), ('m_cell_phone_textmessage', 'phone', 1, 240)):
        copy_motion(arm, SRC / 'motions' / f'{file}.max.fbx', name, a, b)
    # Getting going, coming to a stop, and turning on the spot. `gait.ts` knows how fast each of them moves.
    for file, name, a, b in (('m_walk_start', 'start', 10, 30), ('m_walk_stop', 'stop', 18, 52), ('m_run_start', 'runStart', 3, 20), ('m_run_stop', 'runStop', 1, 38), ('m_turn_left_90', 'turnLeft', 11, 53), ('m_turn_right_90', 'turnRight', 4, 50)):
        copy_motion(arm, SRC / 'motions' / f'{file}.max.fbx', name, a, b, uneven=True)
    gestures(arm, 'm')
    export('people-m.glb', [arm, *parts])

# Every woman has the same skeleton and the same eye positions, so faces, scarves and outfits are interchangeable.
FACES = {'layla': 'Female_Adult_10', 'salma': 'Female_Adult_06', 'hind': 'Business_Female_01', 'mona': 'Business_Female_04', 'zain': 'Medical_Female_01', 'ruqa': 'Female_Adult_09'}
OUTFITS = {'coat': 'Medical_Female_02', 'suit': 'Business_Female_01', 'cardigan': 'Female_Adult_09', 'site': 'Construction_Female_01'}
CHIN, BROW, EARS = 1.472, 1.7, 0.012  # the part of a head that shows inside a scarf

def in_scarf(c): return CHIN < c.z < BROW and c.y < EARS + max(0, 1.56 - c.z) * 0.3

def tuck_head(obj):
    """Draws the crown and temples in, so that no hair comes through the scarf. The game paints them as an under-scarf."""
    for v in obj.data.vertices:
        x, y, z = v.co
        k = max(0.0, min(1.0, (z - 1.648) / 0.02), min(1.0, (abs(x) - 0.054) / 0.012), min(1.0, (y + 0.005) / 0.02))
        if z > 1.5: v.co = Vector((x * (1 - 0.1 * k), 0.03 + (y - 0.03) * (1 - 0.07 * k), z - 0.012 * k * max(0.0, min(1.0, (z - 1.64) / 0.03))))

def tuck_under(obj, shawl, gap=0.012):
    """Pushes clothes back under the shawl wherever they would come through it."""
    tree = BVHTree.FromPolygons([v.co[:] for v in shawl.data.vertices], [p.vertices[:] for p in shawl.data.polygons])
    moved = 0
    for v in obj.data.vertices:
        x, y, z = v.co
        if z < 1.12 or abs(x) > 0.21: continue
        axis = Vector((x * 0.55, 0.05, z)); out = v.co - axis; far = out.length
        if far < 0.01: continue
        hit = tree.ray_cast(axis + out * (0.35), out / far, 0.3)
        if hit[0] is None: continue
        room = (hit[0] - axis).length - gap
        if far > room: v.co = axis + out / far * max(0.02, room); moved += 1
    print('TUCK', obj.name, moved)

def cloth_faces(mesh):
    """Which polygons of the shawl model are cloth: they share a texture with the face, but are nearly white."""
    material = next(i for i, m in enumerate(mesh.data.materials) if 'head' in m.name)
    image = next(n.image for n in mesh.data.materials[material].node_tree.nodes if n.type == 'TEX_IMAGE' and 'color' in n.image.name)
    w, h = image.size; px = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    uv, found = mesh.data.uv_layers.active.data, set()
    for p in mesh.data.polygons:
        if p.material_index != material: continue
        u, v = np.mean([uv[i].uv[:] for i in p.loop_indices], axis=0)
        if u < 0.345 and v < 0.4 and p.center.y < 0.02 and p.center.z > 1.5: continue  # eyeballs and mouth
        c = px[int(v % 1 * h) % h, int(u % 1 * w) % w, :3]
        if c.max() > 0.25 and (c.max() - c.min()) / c.max() < 0.16: found.add(tuple(round(x, 4) for x in p.center))
    return found

def women():
    reset()
    arm, abaya, _ = prepare('Female_Adult_10')
    parts = [part(abaya, 'woman-abaya', lambda m, c: 'body' in m, arm)]
    loaded = {'Female_Adult_10': abaya}
    def source(folder, size=1024):
        if folder not in loaded: loaded[folder] = prepare(folder, size)[1]
        return loaded[folder]
    tunic = source('Female_Adult_06'); cloth = cloth_faces(tunic); is_cloth = lambda c: tuple(round(x, 4) for x in c) in cloth
    print('SHAWL', len(cloth), 'polygons')
    parts += [part(tunic, 'woman-tunic', lambda m, c: 'body' in m, arm), part(tunic, 'shawl', lambda m, c: is_cloth(c) or ('opacity' in m and c.z < 1.55), arm)]
    for name, folder in FACES.items():
        whole = folder in ('Female_Adult_10', 'Female_Adult_06')
        parts.append(part(source(folder), f'face-{name}', (lambda m, c: ('head' in m and not is_cloth(c)) or ('opacity' in m and c.z > 1.58)) if whole else (lambda m, c: ('head' in m and in_scarf(c)) or ('opacity' in m and 1.59 < c.z < 1.635 and c.y < -0.03 and abs(c.x) < 0.055)), arm))
        if not whole: tuck_head(parts[-1])
    for name, folder in OUTFITS.items(): parts.append(part(source(folder), f'woman-{name}', lambda m, c: 'body' in m, arm)); tuck_under(parts[-1], parts[2])
    parts.append(part(source('Construction_Female_01'), 'helmet', lambda m, c: 'helmet' in m, arm))
    strip_bones(arm)
    for file, name, a, b in (('f_idle_breathe_01', 'idle', 1, 81), ('f_walk_neutral', 'walk', 1, 38), ('f_gestic_talk_neutral_01', 'talk', 1, 300), ('f_cell_phone_textmessage', 'phone', 1, 240), ('f_sit_chair_breathe_01', 'sit', 1, 120)): copy_motion(arm, SRC / 'motions' / f'{file}.max.fbx', name, a, b)
    gestures(arm, 'f')
    export('people-f.glb', [arm, *parts])

if __name__ == '__main__':
    wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['men', 'women'] # e.g. -- men
    if 'men' in wanted: men()
    if 'women' in wanted: women()
