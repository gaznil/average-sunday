# People from MakeHuman (MPFB add-on) at game size, on today's Bip01 skeleton. A trial: nothing in the game reads them yet.
#   blender -b --factory-startup -P tools/people/make-body.py -- --data <unpacked asset packs> --rocketbox <public/assets/people>
#     --out <folder for the GLBs> --log <file> [--only name]
# BLENDER_USER_RESOURCES must hold the MPFB extension (extensions/user_default/mpfb). Numbers per person: bodies.json.
# Blender prints nothing when started through the Store's launcher: everything goes to the log, which ends with DONE or FAILED.
import bpy, addon_utils, bmesh, gzip, json, os, struct, subprocess, sys, traceback, glob, shutil
import numpy as np
from mathutils import Matrix, Quaternion, Vector

args = dict(zip(sys.argv[sys.argv.index('--') + 1::2], sys.argv[sys.argv.index('--') + 2::2]))
DATA, OUT = args['--data'], args['--out']
log = open(args['--log'], 'w', encoding='utf8')
def say(*a):
    log.write(' '.join(map(str, a)) + '\n'); log.flush()

SIZE = 2048
# x, y, width, height in the colour picture. The normal picture has the same places at half the size.
RECTS = {'skin': (0, 0, 1280, 1280), 'top': (1280, 0, 768, 768), 'bottom': (1280, 768, 768, 512), 'spare': (0, 1280, 768, 768),
         'shoes': (768, 1280, 384, 384), 'hair': (1152, 1280, 512, 768), 'eyes': (1664, 1280, 192, 192), 'brows': (1856, 1280, 192, 192),
         'lashes': (1664, 1472, 192, 192), 'moustache': (1856, 1472, 192, 192)}
CUT = {'hair', 'brows', 'lashes', 'moustache'}  # the parts whose pictures have see-through places
BONES = {'pelvis': 'Pelvis', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'spine_03': 'Spine2', 'neck_01': 'Neck', 'head': 'Head', 'Root': 'Pelvis'}
for side, s in (('L', 'l'), ('R', 'r')):
    for a, b in (('clavicle', 'Clavicle'), ('upperarm', 'UpperArm'), ('lowerarm', 'Forearm'), ('hand', 'Hand'), ('thigh', 'Thigh'), ('calf', 'Calf'), ('foot', 'Foot'), ('ball', 'Toe0')):
        BONES[f'{a}_{s}'] = f'{side} {b}'
    for n, finger in enumerate(('thumb', 'index', 'middle', 'ring', 'pinky')):
        for k in (1, 2, 3):
            BONES[f'{finger}_0{k}_{s}'] = f'{side} Finger{n}' + ('' if k == 1 else str(k - 1))
BONES = {k: ('Bip01 ' + v) for k, v in BONES.items()}

def pixels(path):
    image = bpy.data.images.load(path, check_existing=False)
    w, h = image.size
    a = np.empty(w * h * 4, np.float32); image.pixels.foreach_get(a)
    bpy.data.images.remove(image)
    return a.reshape(h, w, 4)[::-1].copy()

def resize(a, w, h):
    while a.shape[0] >= 2 * h and a.shape[1] >= 2 * w:
        a = a[:a.shape[0] // 2 * 2, :a.shape[1] // 2 * 2]
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    y = np.clip((np.arange(h) + .5) * a.shape[0] / h - .5, 0, a.shape[0] - 1); x = np.clip((np.arange(w) + .5) * a.shape[1] / w - .5, 0, a.shape[1] - 1)
    y0, x0 = y.astype(int), x.astype(int); y1, x1 = np.minimum(y0 + 1, a.shape[0] - 1), np.minimum(x0 + 1, a.shape[1] - 1)
    fy, fx = (y - y0)[:, None, None], (x - x0)[None, :, None]
    return (a[y0][:, x0] * (1 - fx) + a[y0][:, x1] * fx) * (1 - fy) + (a[y1][:, x0] * (1 - fx) + a[y1][:, x1] * fx) * fy

def save_png(a, path):
    h, w = a.shape[:2]
    image = bpy.data.images.new('atlas', w, h, alpha=True)
    image.pixels.foreach_set(np.ascontiguousarray(np.clip(a[::-1], 0, 1), np.float32).ravel())
    image.filepath_raw, image.file_format = path, 'PNG'
    image.save(); bpy.data.images.remove(image)

def rgb(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)

def mhmat(path):
    """The pictures a material names, with full paths."""
    found = {}
    for line in open(path, encoding='utf8', errors='ignore'):
        parts = line.split(None, 1)
        if len(parts) == 2 and parts[0] in ('diffuseTexture', 'normalmapTexture'):
            file = os.path.join(os.path.dirname(path), parts[1].strip())
            if os.path.exists(file): found[parts[0]] = file
    return found

def material_of(mhclo, variant=None):
    if variant:
        folder = os.path.join(DATA, variant)
        return mhmat(glob.glob(folder + '/*.mhmat')[0] if os.path.isdir(folder) else folder)
    for line in open(mhclo, encoding='utf8', errors='ignore'):
        if line.startswith('material '):
            return mhmat(os.path.join(os.path.dirname(mhclo), line.split(None, 1)[1].strip()))
    return {}

def rocketbox(path):
    """Names, parents and rest places of today's skeleton, from one of the game's own bodies."""
    data = open(path, 'rb').read()
    doc = json.loads(data[20:20 + struct.unpack('<I', data[12:16])[0]])
    nodes = doc['nodes']
    parent = {c: i for i, n in enumerate(nodes) for c in n.get('children', [])}
    bones = [i for i in doc['skins'][0]['joints']]
    out = []
    def world(i):
        n = nodes[i]
        x, y, z, w = n.get('rotation', (0, 0, 0, 1))
        q, p = Quaternion((w, x, y, z)), Vector(n.get('translation', (0, 0, 0)))
        if i in parent:
            pq, pp = world(parent[i])
            return pq @ q, pp + pq @ p
        return q, p
    order = sorted(set(bones), key=lambda i: depth(i, parent))
    for i in order:
        q, p = world(i)
        above = parent.get(i)
        while above is not None and above not in bones: above = parent.get(above)
        out.append({'name': nodes[i]['name'], 'parent': nodes[above]['name'] if above is not None else None, 'q': q, 'p': p})
    return out

def depth(i, parent):
    n = 0
    while i in parent: i, n = parent[i], n + 1
    return n

def frame(a, b):
    x = a.normalized(); z = x.cross(b).normalized()
    return Matrix((x, z.cross(x), z)).transposed()

def skeleton(bones, mh):
    """Today's skeleton moved to this body's joints. Each bone keeps the old rest turn, turned by what it takes to lay it along the new limb,
    so that today's clips (turns per bone) give the same directions on the new body."""
    by = {b['name']: b for b in bones}
    place, turn = {}, {}
    old = lambda n: by[n]['p']
    new = {BONES[k]: v for k, v in mh.items() if k != 'Root'}
    for b in bones:
        name, up = b['name'], b['parent']
        if name in new: place[name] = new[name]
        elif up is None: place[name] = Vector((0, 0, 0))
        else:
            k = new['Bip01 Head'].y / old('Bip01 Head').y
            place[name] = place[up] + (b['p'] - old(up)) * k
    for b in bones:
        name = b['name']
        side = name[6] if len(name) > 7 and name[7] == ' ' else ''
        short = name[8:] if side in 'LR' and side else ''
        R = turn.get(b['parent'], Quaternion())
        if short in ('Clavicle', 'UpperArm', 'Thigh', 'Calf', 'Foot'):
            child = f'Bip01 {side} ' + {'Clavicle': 'UpperArm', 'UpperArm': 'Forearm', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0'}[short]
            R = (old(child) - old(name)).rotation_difference(place[child] - place[name])
        elif short in ('Forearm', 'Hand'):
            tip = f'Bip01 {side} ' + ('Hand' if short == 'Forearm' else 'Finger2')
            one, two = f'Bip01 {side} Finger1', f'Bip01 {side} Finger4'
            R = (frame(place[tip] - place[name], place[one] - place[two]) @ frame(old(tip) - old(name), old(one) - old(two)).transposed()).to_quaternion()
        elif short.startswith('Finger'):
            number = short[6:]
            if len(number) == 1: child = name + '1'
            elif number[1] == '1': child = name[:-1] + '2'
            else: child = None
            if child: R = (old(child) - old(name)).rotation_difference(place[child] - place[name])
        elif side == '' or name in ('Bip01 Head', 'Bip01 Neck'):
            R = Quaternion()
        if name in ('Bip01 Neck', 'Bip01 Head', 'Bip01 Pelvis') or name.startswith('Bip01 Spine'): R = Quaternion()
        turn[name] = R
    return [{'name': b['name'], 'parent': b['parent'], 'p': place[b['name']], 'q': turn[b['name']] @ b['q']} for b in bones]

def convert(v):  # Blender (z up, facing -y) to the game (y up, facing +z)
    return Vector((v.x, v.z, -v.y))

def evaluated(o):
    for m in o.modifiers:
        if m.type == 'ARMATURE': m.show_viewport = False
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    copy = bpy.data.objects.new(o.name + '.game', mesh)
    bpy.context.scene.collection.objects.link(copy)
    for g in o.vertex_groups: copy.vertex_groups.new(name=g.name)
    return copy

def select_only(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def triangles(o, chosen=None):
    return sum(len(f.vertices) - 2 for f in o.data.polygons if chosen is None or all(v in chosen for v in f.vertices))

def decimate(o, chosen, target):
    """Fewer triangles among the chosen vertices (None: all)."""
    have = triangles(o, chosen)
    if have <= target: return
    select_only(o)
    bpy.ops.object.mode_set(mode='EDIT')
    mesh = bmesh.from_edit_mesh(o.data)
    bpy.context.tool_settings.mesh_select_mode = (True, False, False)
    mesh.verts.ensure_lookup_table()
    for f in mesh.faces: f.select = False
    for e in mesh.edges: e.select = False
    for v in mesh.verts: v.select = chosen is None or v.index in chosen
    mesh.select_flush_mode()
    bmesh.update_edit_mesh(o.data)
    bpy.ops.mesh.decimate(ratio=target / have)
    bpy.ops.object.mode_set(mode='OBJECT')

def region(o, names):
    wanted = {g.index for g in o.vertex_groups if g.name in names}
    return {v.index for v in o.data.vertices if sum(x.weight for x in v.groups if x.group in wanted) > .5}

def arrays(o, joint_of, rect):
    mesh = o.data
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    names = [g.name for g in o.vertex_groups]
    normals = mesh.vertex_normals
    weights = []
    for v in mesh.vertices:
        found = {}
        for g in v.groups:
            j = joint_of.get(names[g.group])
            if j is not None and g.weight > 0: found[j] = found.get(j, 0) + g.weight
        best = sorted(found.items(), key=lambda x: -x[1])[:4] or [(joint_of['Root'], 1)]
        total = sum(w for _, w in best)
        weights.append(([j for j, _ in best] + [0] * (4 - len(best)), [w / total for _, w in best] + [0] * (4 - len(best))))
    x0, y0, w, h = rect
    seen, P, N, T, J, W, I = {}, [], [], [], [], [], []
    for tri in mesh.loop_triangles:
        for loop in tri.loops:
            v = mesh.loops[loop].vertex_index
            u, t = uv[loop].uv
            key = (v, round(u, 5), round(t, 5))
            i = seen.get(key)
            if i is None:
                i = seen[key] = len(P)
                P.append(convert(o.matrix_world @ mesh.vertices[v].co)); N.append(convert(normals[v].vector))
                u, t = u % 1 if not 0 <= u <= 1 else u, t % 1 if not 0 <= t <= 1 else t
                T.append(((x0 + 1.5 + u * (w - 3)) / SIZE, (y0 + 1.5 + (1 - t) * (h - 3)) / SIZE))
                J.append(weights[v][0]); W.append(weights[v][1])
            I.append(i)
    return P, N, T, J, W, I

def write_glb(path, bones, part, colour, normal):
    blobs, views, accessors = [], [], []
    def view(data, target=None):
        offset = sum(len(b) for b in blobs)
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(data), **({'target': target} if target else {})})
        blobs.append(data + b'\0' * (-len(data) % 4))
        return len(views) - 1
    def accessor(a, kind, ctype, target=34962, bounds=False):
        entry = {'bufferView': view(a.tobytes(), target), 'componentType': ctype, 'count': len(a), 'type': kind}
        if bounds: entry['min'], entry['max'] = a.min(0).tolist(), a.max(0).tolist()
        accessors.append(entry)
        return len(accessors) - 1
    P, N, T, J, W, I = part
    attributes = {'POSITION': accessor(np.array(P, np.float32), 'VEC3', 5126, bounds=True), 'NORMAL': accessor(np.array(N, np.float32), 'VEC3', 5126),
                  'TEXCOORD_0': accessor(np.array(T, np.float32), 'VEC2', 5126), 'JOINTS_0': accessor(np.array(J, np.uint8), 'VEC4', 5121),
                  'WEIGHTS_0': accessor(np.array(W, np.float32), 'VEC4', 5126)}
    indices = accessor(np.array(I, np.uint16), 'SCALAR', 5123, 34963)
    index = {b['name']: i for i, b in enumerate(bones)}
    nodes, inverse = [], []
    for b in bones:
        up = bones[index[b['parent']]] if b['parent'] else None
        q = up['q'].inverted() @ b['q'] if up else b['q']
        p = up['q'].inverted() @ (b['p'] - up['p']) if up else b['p']
        nodes.append({'name': b['name'], 'translation': list(p), 'rotation': [q.x, q.y, q.z, q.w]})
        world = Matrix.LocRotScale(b['p'], b['q'], None).inverted()
        inverse.append([world[r][c] for c in range(4) for r in range(4)])
    for i, b in enumerate(bones):
        if b['parent']: nodes[index[b['parent']]].setdefault('children', []).append(i)
    skin_matrices = accessor(np.array(inverse, np.float32), 'MAT4', 5126, None)
    roots = [i for i, b in enumerate(bones) if not b['parent']]
    nodes.append({'name': 'body', 'mesh': 0, 'skin': 0})
    images = [{'bufferView': view(open(f, 'rb').read()), 'mimeType': 'image/png', 'name': n} for f, n in ((colour, 'body_color'), (normal, 'body_normal'))]
    doc = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': roots + [len(nodes) - 1]}], 'nodes': nodes,
           'meshes': [{'primitives': [{'attributes': attributes, 'indices': indices, 'material': 0}]}],
           'skins': [{'joints': list(range(len(bones))), 'inverseBindMatrices': skin_matrices}],
           'materials': [{'name': 'body', 'doubleSided': True, 'alphaMode': 'MASK', 'alphaCutoff': .35, 'normalTexture': {'index': 1},
                          'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': .82}}],
           'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
           'textures': [{'source': 0, 'sampler': 0}, {'source': 1, 'sampler': 0}], 'images': images, 'accessors': accessors,
           'bufferViews': views, 'buffers': [{'byteLength': sum(len(b) for b in blobs)}]}
    text = json.dumps(doc, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    binary = b''.join(blobs)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(binary)))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(binary), b'BIN\0') + binary)

def build(spec, defaults):
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    macro = TargetService.get_default_macro_info_dict(); macro.update(spec['macro'])
    base = HumanService.create_human(macro_detail_dict=macro)
    targets = os.path.join(os.path.dirname(sys.modules['bl_ext.user_default.mpfb'].__file__), 'data', 'targets')
    for name, weight in spec['face'].items():
        TargetService.load_target(base, os.path.join(targets, name + '.target.gz'), weight=weight)
    rig = HumanService.add_builtin_rig(base, 'game_engine')
    def add(file, kind):
        return HumanService.add_mhclo_asset(os.path.join(DATA, file), base, asset_type=kind, subdiv_levels=0, material_type='NONE')
    skin_dir = os.path.join(DATA, 'skins', spec['skin'])
    things = [('eyes', defaults['eyes'], 'Eyes'), ('lashes', defaults['lashes'], 'Eyelashes'), ('brows', defaults['brows'], 'Eyebrows'),
              ('hair', spec['hair'], 'Hair'), ('shoes', spec['shoes'], 'Clothes'), ('top', spec['top']['clothes'], 'Clothes')]
    if 'bottom' in spec: things.append(('bottom', spec['bottom']['clothes'], 'Clothes'))
    if 'moustache' in spec: things.append(('moustache', spec['moustache'], 'Clothes'))
    objects = {}
    for slot, file, kind in things: objects[slot] = add(file, kind)
    TargetService.bake_targets(base)
    joints = {b.name: convert(rig.matrix_world @ b.head_local) for b in rig.data.bones}
    objects = {'skin': evaluated(base), **{k: evaluated(o) for k, o in objects.items()}}

    want = {**defaults['triangles'], **spec.get('triangles', {})}
    skin = objects['skin']
    hand_bones = {k for k in BONES if k.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')}
    decimate(skin, region(skin, {'head'}), want['head'])
    decimate(skin, region(skin, hand_bones), want['hands'])
    head_and_hands = region(skin, hand_bones | {'head'})
    decimate(skin, set(range(len(skin.data.vertices))) - head_and_hands, want['skin'])
    for slot, o in objects.items():
        if slot in want and slot != 'skin':
            # One suit holds shirt and trousers: it gets the room of both.
            decimate(o, None, want[slot] + (want['bottom'] if slot == 'top' and 'bottom' not in objects else 0))

    # Still over today's budget (region edges keep more than asked): the head and skin give up the rest.
    for _ in range(2):
        over = sum(triangles(o) for o in objects.values()) - want['all']
        if over > 0: decimate(skin, None, triangles(skin) - over)

    # Fewer triangles cut corners, and skin or the other garment shows through: the cloth is let out a little, the upper one more.
    for slot, out_by in (('top', .009), ('bottom', .004), ('shoes', .002)):
        if slot not in objects: continue
        mesh = objects[slot].data
        normals = [n.vector.copy() for n in mesh.vertex_normals]
        for v, n in zip(mesh.vertices, normals): v.co += n * out_by

    # The hair cards lie close to the head and look like a cap: a little room between them.
    mesh = objects['hair'].data
    for v, n in zip(mesh.vertices, [n.vector.copy() for n in mesh.vertex_normals]): v.co += n * .004

    # Pictures.
    colour = np.zeros((SIZE, SIZE, 4), np.float32); colour[..., 3] = 1
    normal = np.ones((SIZE // 2, SIZE // 2, 4), np.float32); normal[..., :2] = .5
    def put(slot, picture, normals=None):
        x, y, w, h = RECTS[slot]
        a = resize(picture, w, h)
        if slot in CUT:
            solid = a[..., 3] > .5
            if solid.any(): a[..., :3][~(a[..., 3] > .15)] = a[..., :3][solid].mean(0)
        else: a[..., 3] = 1
        colour[y:y + h, x:x + w] = a
        if normals is not None:
            normal[y // 2:(y + h) // 2, x // 2:(x + w) // 2] = resize(normals, w // 2, h // 2)

    a = pixels(mhmat(glob.glob(skin_dir + '/*.mhmat')[0])['diffuseTexture'])
    # The tone is measured where the head lies in the picture: skins have different, often dark, backgrounds.
    mesh, head = objects['skin'].data, region(objects['skin'], {'head'})
    at = np.array([mesh.uv_layers.active.data[l.index].uv for l in mesh.loops if l.vertex_index in head])
    face = a[((1 - at[:, 1] % 1) * (a.shape[0] - 1)).astype(int), ((at[:, 0] % 1) * (a.shape[1] - 1)).astype(int), :3]
    # The head's part holds the painted scalp too, which is darker: the face is among its lighter places.
    gain = rgb(spec['tone']) / np.percentile(face, 68, 0)
    # A gain keeps the shading; lips and lids stay a step redder than the skin round them.
    a[..., :3] = np.clip(a[..., :3] * gain, 0, 1)
    # A light unsharp mask: at this size lips, lids and creases go soft.
    soft = resize(resize(a, a.shape[1] // 6, a.shape[0] // 6), a.shape[1], a.shape[0])
    a[..., :3] = np.clip(a[..., :3] + (a[..., :3] - soft[..., :3]) * .45, 0, 1)
    put('skin', a)
    dark = rgb(spec['hairColour'])
    def as_hair(path, strength=1.0):
        a = pixels(path)
        tone = a[..., :3] @ np.array([.3, .59, .11], np.float32)
        mean = max(float(tone[a[..., 3] > .5].mean()), .03)
        # Half the picture's own light and dark: in full, black turns glossy and grey turns white.
        k = .8 if dark.mean() < .2 else .45
        a[..., :3] = np.clip(dark * ((1 + (tone / mean - 1) * k) * strength)[..., None], 0, 1)
        return a
    for slot, file, kind in things:
        mhclo = os.path.join(DATA, file)
        if slot == 'eyes':
            a = pixels(os.path.join(DATA, defaults['eyeTexture']))
            # The white stays; the iris, redder and lighter than most eyes here, is darkened towards a near black brown.
            tone = a[..., :3] @ np.array([.3, .59, .11], np.float32)
            iris = (a[..., :3].max(2) - a[..., :3].min(2) > .12) & (tone < .55)
            a[..., :3][iris] = tone[iris][:, None] * np.array([.62, .5, .44], np.float32)
            put(slot, a)
        elif slot in CUT:
            put(slot, as_hair(material_of(mhclo)['diffuseTexture'], .75 if slot in ('brows', 'lashes') else 1))
        else:
            worn = spec.get(slot, {}) if slot in ('top', 'bottom') else {}
            found = material_of(mhclo, worn.get('material') if isinstance(worn, dict) else None)
            if 'normalmapTexture' not in found: found = {**{k: v for k, v in material_of(mhclo).items() if k == 'normalmapTexture'}, **found}
            a = pixels(found['diffuseTexture'])
            if slot == 'shoes' and 'shoesTint' in spec: worn = {'tint': spec['shoesTint']}
            if isinstance(worn, dict) and 'tint' in worn:
                tone = a[..., :3] @ np.array([.3, .59, .11], np.float32)
                shade = tone / max(float(np.median(tone[tone > .03])), .05)
                shade = 1 + (shade - 1) * (1 - worn.get('flat', 0))
                a[..., :3] = np.clip(rgb(worn['tint']) * shade[..., None], 0, 1)
            put(slot, a, pixels(found['normalmapTexture']) if 'normalmapTexture' in found else None)

    bones = skeleton(skeletons[spec['rig']], joints)
    index = {b['name']: i for i, b in enumerate(bones)}
    joint_of = {k: index[v] for k, v in BONES.items() if v in index}
    merged = [[], [], [], [], [], []]
    counts = {}
    for slot, o in objects.items():
        part = arrays(o, joint_of, RECTS[slot])
        start = len(merged[0])
        for k in range(5): merged[k] += part[k]
        merged[5] += [i + start for i in part[5]]
        counts[slot] = len(part[5]) // 3
    # Exact height, feet on the ground.
    low = min(p.y for p in merged[0]); high = max(p.y for p in merged[0])
    k = spec['height'] / (high - low)
    merged[0] = [Vector((p.x * k, (p.y - low) * k, p.z * k)) for p in merged[0]]
    for b in bones:
        if b['parent']: b['p'] = Vector((b['p'].x * k, (b['p'].y - low) * k, b['p'].z * k))
    work = os.path.join(OUT, 'work'); os.makedirs(work, exist_ok=True)
    cf, nf, raw = (os.path.join(work, spec['name'] + s) for s in ('-colour.png', '-normal.png', '.glb'))
    save_png(colour, cf); save_png(normal, nf)
    write_glb(raw, bones, merged, cf, nf)
    out = os.path.join(OUT, spec['name'] + '.glb')
    small = raw + '.webp.glb'
    tool = shutil.which('gltf-transform.cmd') or shutil.which('gltf-transform')
    for command in (['webp', raw, small, '--quality', '86'], ['meshopt', small, out]):
        done = subprocess.run([tool] + command, capture_output=True, text=True, encoding='utf8', errors='replace')
        if done.returncode: raise RuntimeError(done.stderr[-800:])
    total = sum(counts.values())
    say(spec['name'], 'triangles', total, counts, 'vertices', len(merged[0]), 'bytes', os.path.getsize(out))
    return {'name': spec['name'], 'rig': spec['rig'], 'height': spec['height'], 'triangles': total, 'parts': counts, 'bytes': os.path.getsize(out)}

try:
    addon_utils.enable('bl_ext.user_default.mpfb', default_set=True, handle_error=lambda e: say('add-on', e))
    config = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bodies.json'), encoding='utf8'))
    skeletons = {'male': rocketbox(os.path.join(args['--rocketbox'], 'Male_Adult_08.mid.glb')),
                 'female': rocketbox(os.path.join(args['--rocketbox'], 'Female_Adult_06.mid.glb'))}
    os.makedirs(OUT, exist_ok=True)
    made = []
    for spec in config['people']:
        if args.get('--only', spec['name']) != spec['name']: continue
        made.append(build(spec, config['defaults']))
    if '--only' not in args: json.dump(made, open(os.path.join(OUT, 'bodies.json'), 'w'), indent=1)
    say('DONE')
except Exception:
    say(traceback.format_exc()); say('FAILED')
