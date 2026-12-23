"""Packs the Poly Haven models (CC0) into public/assets/props.glb. Run: Blender -b --factory-startup -P tools/assets/build-props.py"""
import bpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC, OUT = ROOT / 'assets-src' / 'polyhaven', ROOT / 'public' / 'assets'
MODELS = {'Sofa_01': ('sofa', 5000, 1024), 'namaqualand_boulder_02': ('boulder', 900, 1024), 'namaqualand_rocks_01': ('rocks', 260, 512), 'namaqualand_stones_01': ('stones', 120, 512), 'didelta_spinosa': ('shrub', 1500, 1024)}

bpy.ops.wm.read_factory_settings(use_empty=True)
for folder, (name, budget, size) in MODELS.items():
    before, seen = set(bpy.data.objects), set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=str(SRC / folder / f'{folder}.gltf'))
    new = [o for o in bpy.data.objects if o not in before]; meshes = [o for o in new if o.type == 'MESH']
    print('SOURCE', name, [(o.name, len(o.data.polygons), [round(d, 2) for d in o.dimensions]) for o in meshes][:12])
    bpy.ops.object.select_all(action='DESELECT')
    # Rock and plant sets hold several separate pieces laid side by side: one stone, or the lightest plant, is enough for scattering.
    if name in {'boulder', 'rocks', 'stones', 'shrub'}: meshes = [(min if name == 'shrub' else max)(meshes, key=lambda o: o.dimensions.length)]
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    if len(meshes) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    faces = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if faces > budget:
        m = ob.modifiers.new('less', 'DECIMATE'); m.ratio = budget / faces; bpy.ops.object.modifier_apply(modifier='less')
    xs, ys, zs = zip(*(v.co for v in ob.data.vertices)); cx, cy, low = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, min(zs)
    for v in ob.data.vertices: v.co.x -= cx; v.co.y -= cy; v.co.z -= low
    ob.name = ob.data.name = name
    for o in new:
        if o != ob and o.name in bpy.data.objects: bpy.data.objects.remove(o)
    for i in bpy.data.images:
        if i not in seen and i.size[0] > size: i.scale(size, size)
    print('PROP', name, sum(len(p.vertices) - 2 for p in ob.data.polygons), [round(d, 2) for d in ob.dimensions])
bpy.ops.export_scene.gltf(filepath=str(OUT / 'props.glb'), export_format='GLB', export_image_format='WEBP', export_image_quality=80, export_animations=False)
