# blender -b -P tools/cloth/drape.py -- scene.json result.json [preview.png]
import bpy, json, sys, math
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
d = json.load(open(args[0]))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
B = lambda p: (p[0], -p[2], p[1])
cols, rows = d['cols'], d['rows']

def mesh(name, verts, faces):
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    m.update()
    o = bpy.data.objects.new(name, m)
    scene.collection.objects.link(o)
    return o

end = 110
scene.frame_start, scene.frame_end = 1, end
body = mesh('body', [B(p) for p in d['collide']], d['faces'])

def collider(o, friction):
    o.modifiers.new('c', 'COLLISION')
    c = o.collision
    c.thickness_outer, c.thickness_inner, c.cloth_friction = .007, .05, friction
    c.use_culling = False

collider(body, 8)
quads = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
if d['bench']:
    collider(mesh('bench', [B(p) for p in d['bench']], quads), 15)
collider(mesh('floor', [(-3, -3, -.004), (3, -3, -.004), (3, 3, -.004), (-3, 3, -.004)], [[0, 1, 2, 3]]), 15)

n = cols + 1
faces = [[r * n + j, (r + 1) * n + j, (r + 1) * n + j + 1, r * n + j + 1] for r in range(rows) for j in range(cols)]
cloth = mesh('cloth', [B(p) for p in (d['rest'] or d['cloth'])], faces)
rest = None
if d['rest']:
    # The lengths come from the straight sheet; the sim starts from the sheet already laid over his knees.
    rest = cloth.shape_key_add(name='Basis', from_mix=False)
    start = cloth.shape_key_add(name='worn', from_mix=False)
    for i, p in enumerate(d['cloth']):
        start.data[i].co = B(p)
    start.value = 1.0
pin = cloth.vertex_groups.new(name='pin')
pin.add(list(range(n)), 1.0, 'REPLACE')
mod = cloth.modifiers.new('cloth', 'CLOTH')
s = mod.settings
s.quality = 10
s.mass = .25 / ((cols + 1) * (rows + 1))
s.air_damping = 4
s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = 15, 4, 3, .12
s.tension_damping, s.compression_damping, s.shear_damping, s.bending_damping = 8, 8, 8, .5
s.vertex_group_mass = 'pin'
s.pin_stiffness = 1
if rest:
    s.rest_shape_key = rest
c = mod.collision_settings
c.use_collision, c.use_self_collision = True, True
c.distance_min, c.self_distance_min = .006, .003
c.collision_quality, c.self_friction = 5, 5
mod.point_cache.frame_start, mod.point_cache.frame_end = 1, end

for f in range(1, end + 1):
    scene.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get()
done = cloth.evaluated_get(dg).to_mesh()
out = [[v.co.x, v.co.z, -v.co.y] for v in done.vertices]
json.dump({'cols': cols, 'rows': rows, 'verts': [[round(c, 5) for c in p] for p in out]}, open(args[1], 'w'))

if len(args) > 2:
    # Blender's own pictures, before any browser: front three quarter and side.
    frozen = bpy.data.meshes.new_from_object(cloth.evaluated_get(dg))
    shown = bpy.data.objects.new('shown', frozen)
    scene.collection.objects.link(shown)
    cloth.hide_render = True
    for poly in frozen.polygons:
        poly.use_smooth = True
    def paint(o, rgb):
        m = bpy.data.materials.new(o.name)
        m.diffuse_color = (*rgb, 1)
        o.data.materials.clear()
        o.data.materials.append(m)
    paint(shown, (.82, .8, .72))
    paint(body, (.18, .09, .06))
    for o in scene.objects:
        if o.name == 'bench': paint(o, (.3, .3, .28))
        if o.name == 'floor': paint(o, (.2, .2, .2))
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.show_shadows = True
    scene.render.resolution_x, scene.render.resolution_y = 500, 700
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = 1.55
    camera = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(camera)
    scene.camera = camera
    for i, angle in enumerate([0, 40, 90, 180]):
        a = math.radians(angle)
        target = Vector((0, -.15, .62))
        camera.location = target + Vector((math.sin(a) * 3, -math.cos(a) * 3, .7))
        camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = args[2].replace('.png', f'-{i}.png')
        bpy.ops.render.render(write_still=True)
print('DRAPED', args[1])
