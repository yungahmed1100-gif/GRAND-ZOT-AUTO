"""Builds public/assets/people-{m,f}.glb from the Rocketbox sources.

Run: Blender -b --factory-startup -P tools/assets/build-people.py
Every male avatar shares one skeleton, so bodies and heads become interchangeable parts. Face and finger bones are
folded into the head and hands, and the motions are copied over with their forward travel removed.
"""
import bmesh, bpy, math
import numpy as np
from pathlib import Path
from mathutils import Matrix, Vector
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

def fatten(obj):
    """A generous belly for Abboud: widens the torso and pushes the front out, leaving the arms alone."""
    for v in obj.data.vertices:
        x, y, z = v.co
        body = max(0.0, min(1.0, (0.27 - abs(x)) / 0.07))
        torso = max(0.0, 1 - ((z - 1.04) / 0.44) ** 2) * body
        lower = max(0.0, min(1.0, (1.0 - z) / 0.3)) * max(0.0, min(1.0, z / 0.25)) * 0.55 * body
        k = max(torso, lower)
        v.co = Vector((x * (1 + 0.38 * k), y * (1 + 0.5 * k) - (0.1 * torso if y < 0 else 0), z))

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

def strip_bones(arm):
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if b.name[len(PRE):] not in KEEP: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')

def copy_motion(arm, path, name, first, last):
    """Copies world rotations bone by bone, and keeps the hips over one spot. Returns the travel speed in m/s."""
    source, _, new = load(path)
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
    action = bpy.data.actions.new(name)
    arm.animation_data_create(); arm.animation_data.action = action
    for i, frame in enumerate(frames):
        done = {}
        for b in KEEP:
            bone, pose = arm.data.bones[PRE + b], arm.pose.bones[PRE + b]
            parent = bone.parent
            rest = parent.matrix_local.inverted() @ bone.matrix_local if parent else bone.matrix_local
            base = done[parent.name] @ rest if parent else rest
            world = (turn @ frame[b]).to_quaternion().to_matrix().to_4x4()
            if parent: world.translation = base.translation
            else:
                p = turn @ (hips[i] - drift * i - Vector((middle.x, middle.y, 0)))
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
    for folder, name in (('Male_Adult_19', 'head-stern'), ('Male_Adult_15', 'head-haidozo'), ('Male_Adult_17', 'head-slim'), ('Male_Adult_12', 'head-calm'), ('Male_Adult_05', 'head-old')): parts.append(part(others[folder], name, head, arm))
    # The thobe heads were made to sit under a headscarf and have no back, so they borrow this one.
    parts.append(part(kurta, 'scalp', lambda m, c: 'head' in m and c.z < CROWN and c.y > -0.05 and c.z > 1.56, arm))
    # Whole people in working clothes, with their own hair, helmets and tools.
    for folder, name in (('Construction_Male_01', 'builder'), ('Construction_Male_03', 'foreman'), ('Delivery_Male_01', 'courier'), ('Gardener_Male_01', 'gardener'), ('Male_Adult_01', 'tourist'), ('Male_Adult_08', 'office'), ('Male_Adult_10', 'sporty')):
        whole = prepare(folder, size=512)[1]
        parts.append(part(whole, f'man-{name}', lambda m, c: 'tools' not in m, arm))
        if name in ('office', 'sporty', 'courier', 'gardener'): parts.append(part(whole, f'head-{name}', head, arm))
    strip_bones(arm)
    for file, name, a, b in (('m_idle_breathe_01', 'idle', 1, 83), ('m_walk_neutral', 'walk', 1, 33), ('m_run_neutral', 'run', 1, 24), ('m_gestic_talk_neutral_01', 'talk', 1, 420), ('m_sit_chair_idle_neutral_01', 'sit', 1, 240), ('m_cell_phone_textmessage', 'phone', 1, 240)):
        copy_motion(arm, SRC / 'motions' / f'{file}.max.fbx', name, a, b)
    export('people-m.glb', [arm, *parts])

def women():
    reset()
    arm, abaya, _ = prepare('Female_Adult_10')
    parts = [part(abaya, 'woman-abaya', lambda m, c: True, arm)]
    _, tunic, _ = prepare('Female_Adult_06')
    parts.append(part(tunic, 'woman-tunic', lambda m, c: True, arm))
    strip_bones(arm)
    for file, name, a, b in (('f_idle_breathe_01', 'idle', 1, 81), ('f_walk_neutral', 'walk', 1, 38), ('f_gestic_talk_neutral_01', 'talk', 1, 300), ('f_cell_phone_textmessage', 'phone', 1, 240), ('f_sit_chair_breathe_01', 'sit', 1, 120)): copy_motion(arm, SRC / 'motions' / f'{file}.max.fbx', name, a, b)
    export('people-f.glb', [arm, *parts])

men(); women()
