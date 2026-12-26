"""Models the cars and writes public/assets/cars.glb. Run: Blender -b --factory-startup -P tools/assets/build-cars.py [-- preview folder [names]]

The shapes are in tools/assets/cars: `core` cuts panels out of a smooth shell, `kit` adds what is bolted on, `town` has the everyday
cars and `specials` the rare ones. With names, only those are built and rendered, and cars.glb is left alone.
"""
import bpy, math, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cars.core import B, OUT, material, reset, tidy
from cars.specials import BIKES, FASTBACK, MUSCLE, TRUCKS, coupe, motorcycle, truck
from cars.town import TOWN, build

# How much of the body, the fittings and the wheels is left for the distance.
LITE_TOWN, LITE_RARE = (0.3, 0.16, 0.2), (0, 0, 0.24)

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
    if 'lens' in bpy.data.materials: next(n for n in material('lens').node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Alpha'].default_value = 0.12
    world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; tree = world.node_tree; sky = tree.nodes.new('ShaderNodeTexEnvironment'); sky.image = bpy.data.images.load(str(OUT.parents[1] / 'assets-src/polyhaven/hdri/qwantani_noon.hdr')); tree.links.new(sky.outputs[0], tree.nodes['Background'].inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 58
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.render.image_settings.file_format = 'JPEG'
    for view, eye in (('front', (4.6, 1.8, 6.4)), ('rear', (4.4, 2.0, -6.6))):
        size = spec.get('length', 4.8) / 4.8; cam.location = B(*(e * size for e in eye)); cam.rotation_euler = (B(0, 0.68 * size, 0) - cam.location).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{folder}/{name}-{view}.jpg'; bpy.ops.render.render(write_still=True)

folder, *only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [None]
reset()
MAKERS = {**{n: (build, spec) for n, spec in TOWN.items()}, 'muscle': (coupe, MUSCLE), 'fastback': (coupe, FASTBACK), **{n: (motorcycle, spec) for n, spec in BIKES.items()}, **{n: (truck, spec) for n, spec in TRUCKS.items()}}
fleet = {name: (make(name, spec), spec) for name, (make, spec) in MAKERS.items() if not only or name in only}
for made, _ in fleet.values(): tidy(made)
if folder:
    for name, (made, spec) in fleet.items(): preview(made, spec, folder, name)
if not only:
    for name, (made, _) in fleet.items():  # what is seen from further away can be much lighter
        for part, share in zip(made, LITE_TOWN if name in TOWN else LITE_RARE):
            if not share: continue
            lite = part.copy(); lite.data = part.data.copy(); lite.name = part.name + '-lite'; bpy.context.collection.objects.link(lite)
            bpy.context.view_layer.objects.active = lite; m = lite.modifiers.new('less', 'DECIMATE'); m.ratio = share; bpy.ops.object.modifier_apply(modifier='less')
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'cars.glb'), export_format='GLB', export_apply=True, export_texcoords=False, export_animations=False)
