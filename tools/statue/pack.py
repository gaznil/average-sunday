# Packs the simplified statue into a TypeScript file the game and the no-browser check can both read.
#   node tools/statue/pose.mjs captures/body.json
#   python tools/statue/sculpt.py <posed-body.json> captures/statue.glb
#   gltf-transform simplify captures/statue.glb captures/statue-small.glb --ratio 0.1 --error 0.004
#   python tools/statue/pack.py captures/statue-small.glb src/world/street/statueShape.ts
import base64, json, struct, sys
import numpy as np

data = open(sys.argv[1], "rb").read()
size = struct.unpack_from("<I", data, 12)[0]
doc, start = json.loads(data[20:20 + size]), 28 + size

def read(index):
    a = doc["accessors"][index]
    view = doc["bufferViews"][a["bufferView"]]
    kind = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "<u1", 5122: "<i2", 5120: "<i1"}[a["componentType"]]
    width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
    step = view.get("byteStride") or np.dtype(kind).itemsize * width
    at = start + view.get("byteOffset", 0) + a.get("byteOffset", 0)
    rows = np.lib.stride_tricks.as_strided(np.frombuffer(data, np.uint8, offset=at), (a["count"], np.dtype(kind).itemsize * width), (step, 1))
    out = np.frombuffer(rows.tobytes(), kind).reshape(a["count"], width).astype(float)
    if a.get("normalized"): out /= np.iinfo(kind).max
    return out

mesh = doc["meshes"][0]["primitives"][0]
place = read(mesh["attributes"]["POSITION"])
normal = read(mesh["attributes"]["NORMAL"])
shade = read(mesh["attributes"]["COLOR_0"])[:, 0]
index = read(mesh["indices"])[:, 0].astype("<u2")
assert len(place) < 65536
low, high = place.min(0), place.max(0)
text = lambda a: base64.b64encode(a.tobytes()).decode()
with open(sys.argv[2], "w", newline="\n") as f:
    f.write("// Made by tools/statue/pack.py. Do not edit by hand.\n")
    f.write(f"export const low = {np.round(low, 5).tolist()}, high = {np.round(high, 5).tolist()};\n")
    f.write(f"/** Positions, 16 bit between low and high. */\nexport const place = \"{text(np.round((place - low) / (high - low) * 65535).astype('<u2'))}\";\n")
    f.write(f"/** Normals, 8 bit. */\nexport const normal = \"{text(np.round(normal * 127).astype('i1'))}\";\n")
    f.write(f"/** Dirt and shadow in the folds, 100 = none. */\nexport const shade = \"{text(np.round(shade * 100).clip(0, 255).astype('u1'))}\";\n")
    f.write(f"export const index = \"{text(index)}\";\n")
print(len(place), "points", len(index) // 3, "triangles")
