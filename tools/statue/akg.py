# The golden standing figure of the north-west garden: shirt, long mundu, a cloth over the left shoulder and arm.
# Head and right hand from a posed Rocketbox body (MIT), the rest made here. Faces +Z, feet at y = 0, metres, life size.
#   node tools/statue/pose.mjs captures/body.json
#   python tools/statue/akg.py captures/body.json captures/akg.glb
#   gltf-transform simplify captures/akg.glb captures/akg-near.glb --ratio 0.02 --error 0.02
#   gltf-transform simplify captures/akg.glb captures/akg-far.glb --ratio 0.004 --error 0.08
#   python tools/statue/pack.py captures/akg-near.glb src/world/street/northwestNear.ts
#   python tools/statue/pack.py captures/akg-far.glb src/world/street/northwestFar.ts
import json, struct, sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

STEP = 0.007
LOW, HIGH = np.array([-0.40, -0.02, -0.26]), np.array([0.40, 1.86, 0.32])
body = json.load(open(sys.argv[1]))
V = np.array(body["pos"]).reshape(-1, 3)
I = np.array(body["idx"]).reshape(-1, 3)
owner = np.array(body["names"])[np.array(body["bone"])]
P = np.stack(np.meshgrid(*[np.arange(a, b, STEP) for a, b in zip(LOW, HIGH)], indexing="ij"), -1)
x, y, z = P[..., 0], P[..., 1], P[..., 2]
rng = np.random.default_rng(11)

def smooth_min(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def scatter(T, count):
    A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    n = np.cross(B - A, C - A)
    area = np.linalg.norm(n, axis=1)
    pick = rng.choice(len(T), count, p=area / area.sum())
    u, v = rng.random((2, count))
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    return A[pick] + (B - A)[pick] * u[:, None] + (C - A)[pick] * v[:, None], (n / (area[:, None] + 1e-12))[pick], pick

def nearest(points, reach, count):
    near = np.all((P > points.min(0) - reach) & (P < points.max(0) + reach), axis=-1)
    d, i = cKDTree(points).query(P[near], k=count, workers=4)
    return near, d, i

points, normals, source = scatter(I, 160000)
near, d, i = nearest(points, 0.03, 5)
within = np.zeros(x.shape, bool)
within[near] = np.einsum("nkj,nkj->nk", P[near][:, None] - points[i], normals[i]).sum(1) < 0
closest = np.full(x.shape, "", dtype=owner.dtype)
closest[near] = owner[I[source[i[:, 0]], 0]]

def part(test):
    names = [n for n in np.unique(owner) if test(n)]
    points, _, _ = scatter(I[np.isin(owner[I], names).any(1)], 50000)
    near, d, _ = nearest(points, 0.14, 1)
    out = np.full(x.shape, 0.14)
    out[near] = np.where(within[near] & np.isin(closest[near], names), -d, d)
    return out

def limb(points):
    out = np.full(x.shape, 9.0)
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        ab = b[:3] - a[:3]
        t = np.clip(((P - a[:3]) @ ab) / (ab @ ab), 0, 1)
        out = smooth_min(out, np.linalg.norm(P - a[:3] - t[..., None] * ab, axis=-1) - (a[3] + (b[3] - a[3]) * t), 0.02)
    return out

def egg(centre, size):
    q = (P - np.array(centre)) / np.array(size)
    return (np.linalg.norm(q, axis=-1) - 1) * min(size)

def wander(scale, seed):
    field = gaussian_filter(np.random.default_rng(seed).standard_normal(x.shape), scale / STEP)
    return field / field.std()

def folds(phase):
    return 1 - np.abs(np.sin(phase)) ** 0.75

warp, warp2 = wander(0.09, 1), wander(0.035, 2)

# Head, a full crown of combed-back hair, neck.
head = part(lambda n: not any(k in n for k in ("Spine", "Clavicle", "Pelvis", "_L_", "_R_")))
hair = np.maximum(egg((0, 1.718, 0.022), (0.094, 0.090, 0.105)), np.minimum(z - 0.098 + 1.9 * np.maximum(1.755 - y, 0), y - 1.665) * -1)
hair = hair - 0.0022 * folds(x * 210 + warp2 * 1.3)
neck = limb([(0, 1.47, -0.02, 0.066), (0, 1.56, 0.0, 0.056), (0, 1.62, 0.012, 0.056)])
skin = smooth_min(smooth_min(head, neck, 0.02), hair, 0.006)

# Shirt: the body's trunk made fuller, hanging loose over the waist, with a collar, an opening down the front and soft creases.
torso = part(lambda n: any(k in n for k in ("Spine", "Clavicle")))
chest = limb([(0, 1.02, 0.0, 0.135), (0, 1.20, 0.012, 0.135), (0, 1.34, 0.01, 0.142), (0, 1.42, -0.01, 0.12)])
shoulders = limb([(-0.165, 1.43, -0.02, 0.068), (0, 1.47, -0.02, 0.085), (0.165, 1.43, -0.02, 0.068)])
shirt = smooth_min(smooth_min(torso - 0.012, chest, 0.06), shoulders, 0.06)
shirt = np.maximum(shirt, 0.93 + 0.012 * warp2 - y)
shirt -= 0.0075 * folds((y * 1.3 - np.abs(x)) * 62 + warp * 1.4) * np.clip((1.33 - y) / 0.12, 0, 1)
shirt += 0.007 * np.exp(-(x / 0.006) ** 2) * (z > 0) * (y < 1.47)
v_neck = np.abs(x) - 0.62 * np.clip(y - 1.40, 0, 0.12)
shirt = np.maximum(shirt, np.minimum(np.minimum(-v_neck, z - 0.04), 0.05))
for s in (1, -1):
    shirt = smooth_min(shirt, limb([(s * 0.008, 1.405, 0.125, 0.008), (s * 0.062, 1.475, 0.095, 0.014), (s * 0.062, 1.52, 0.03, 0.012), (0, 1.53, -0.055, 0.012)]), 0.008)
for k in range(4):
    shirt = smooth_min(shirt, egg((0.014, 1.05 + 0.095 * k, 0.152), (0.009, 0.009, 0.009)), 0.004)

# Arms: the right one hangs easy, the left is bent across the waist and carries the cloth.
right = limb([(-0.185, 1.43, -0.02, 0.064), (-0.235, 1.28, -0.02, 0.050), (-0.252, 1.17, -0.02, 0.046)])
right_fore = limb([(-0.252, 1.17, -0.02, 0.040), (-0.272, 1.03, 0.0, 0.035), (-0.277, 0.89, 0.033, 0.026)])
hand = part(lambda n: "Bip01_R_Hand" in n or "Bip01_R_Finger" in n)
left = limb([(0.185, 1.43, -0.02, 0.064), (0.252, 1.29, -0.02, 0.052), (0.268, 1.17, 0.0, 0.047)])
left_fore = limb([(0.268, 1.165, 0.0, 0.042), (0.20, 1.155, 0.115, 0.036), (0.085, 1.185, 0.170, 0.027)])
fist = smooth_min(egg((0.055, 1.195, 0.172), (0.040, 0.034, 0.028)), limb([(0.06, 1.225, 0.17, 0.011), (0.02, 1.215, 0.18, 0.009)]), 0.012)
for k in range(3):
    fist = smooth_min(fist, limb([(0.07, 1.215 - 0.019 * k, 0.185, 0.0095), (0.025, 1.21 - 0.019 * k, 0.188, 0.008)]), 0.004)

# Mundu: one straight wrap to the ankles, an overlap down the front and folds drawn up towards the left hip.
down = np.clip((1.0 - y) / 0.9, 0, 1)
rx, rz = 0.180 - 0.052 * down, 0.130 - 0.030 * down
round_ = np.sqrt((x / rx) ** 2 + (z / rz) ** 2)
mundu = (round_ - 1) * np.minimum(rx, rz)
angle = np.arctan2(x, z)
drawn = y - 0.85 * np.clip(x + 0.05, 0, 0.3)
mundu -= 0.014 * folds(drawn * 36 + warp * 1.1) * np.clip((y - 0.45) / 0.2, 0, 1) * np.clip((angle + 1.0) / 0.8, 0.2, 1)
mundu -= 0.011 * folds(angle * 8.5 + warp * 0.9) * np.clip((0.75 - y) / 0.3, 0.15, 1)
flap = -0.035 + 0.075 * down
mundu -= 0.012 * np.clip((flap - x) / 0.008 + 0.5, 0, 1) * np.clip(z / 0.04, 0, 1) * (y < 0.9)
mundu -= 0.008 * np.exp(-((y - 0.135) / 0.012) ** 2)
mundu = np.maximum(np.maximum(mundu, 0.105 + 0.005 * warp2 - y), y - 1.02)

# The cloth: a long folded strip over the left shoulder, down to the bent arm, then hanging from it.
def strip(path, width, thick):
    out = np.full(x.shape, 9.0)
    for off in np.linspace(-width, width, 6):
        out = smooth_min(out, limb([(px + off, py, pz, thick) for px, py, pz in path]), 0.012)
    return out
over = strip([(0.115, 1.30, -0.13), (0.12, 1.45, -0.11), (0.125, 1.525, -0.035), (0.125, 1.49, 0.055), (0.13, 1.38, 0.150), (0.14, 1.27, 0.165), (0.155, 1.17, 0.175)], 0.042, 0.016)
over -= 0.004 * folds(x * 190 + warp2)
spread = np.clip((1.17 - y) / 0.4, 0, 1)
cx = 0.175 + 0.030 * spread
hang = np.maximum(np.maximum(np.abs(x - cx) - (0.052 + 0.040 * spread), np.abs(z - 0.158 + 0.022 * spread - 0.013 * np.sin((x - cx) * 140 + 2.2 * spread)) - 0.015),
                  np.maximum(0.70 - 0.55 * (x - cx) + 0.006 * warp - y, y - 1.19))
cloth = smooth_min(over, hang, 0.02)

feet = np.full(x.shape, 9.0)
for s in (1, -1):
    feet = np.minimum(feet, smooth_min(egg((s * 0.075, 0.038, 0.055), (0.050, 0.038, 0.125)), egg((s * 0.072, 0.07, -0.005), (0.038, 0.07, 0.045)), 0.03))
    feet = np.minimum(feet, egg((s * 0.075, 0.008, 0.052), (0.058, 0.014, 0.140)))

arms = smooth_min(np.minimum(smooth_min(right_fore, hand, 0.012), smooth_min(left_fore, fist, 0.012)), smooth_min(right, left, 0.01), 0.008)
solid = smooth_min(np.minimum(shirt, mundu), arms, 0.006)
solid = smooth_min(solid, cloth, 0.005)
solid = np.minimum(np.minimum(solid, skin), feet)
solid = gaussian_filter(solid, 0.55)
solid = np.maximum(solid, 0.001 - y)

verts, faces, _, _ = marching_cubes(solid, 0.0)
def sample(field, at): return map_coordinates(field, at.T, order=1, mode="nearest")
grad = np.stack([sample(g, verts) for g in np.gradient(gaussian_filter(solid, 0.7))], 1)
normals = grad / (np.linalg.norm(grad, axis=1, keepdims=True) + 1e-9)
hollow = sum(sample(gaussian_filter(solid, s), verts) / (s * STEP) for s in (2, 5)) / 2
shade = np.clip(1.02 - 1.5 * np.clip(hollow, -0.35, 1), 0.35, 1.25)
position = verts * STEP + LOW
cut = position[faces]
if np.einsum("ij,ij->", np.cross(cut[:, 1] - cut[:, 0], cut[:, 2] - cut[:, 0]), normals[faces[:, 0]]) < 0: faces = faces[:, ::-1]
print(len(verts), "points", len(faces), "triangles", "height", position[:, 1].max().round(3))

arrays = [position.astype("<f4"), normals.astype("<f4"), np.repeat(shade[:, None], 3, 1).astype("<f4"), faces.astype("<u4").reshape(-1)]
blob, views, access = b"", [], []
for a, (kind, part_type) in zip(arrays, (("VEC3", 5126), ("VEC3", 5126), ("VEC3", 5126), ("SCALAR", 5125))):
    views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes})
    access.append({"bufferView": len(views) - 1, "componentType": part_type, "count": len(a), "type": kind})
    blob += a.tobytes()
access[0].update(min=position.min(0).tolist(), max=position.max(0).tolist())
doc = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}], "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": access,
       "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1, "COLOR_0": 2}, "indices": 3}]}]}
text = json.dumps(doc).encode()
text += b" " * (-len(text) % 4)
with open(sys.argv[2], "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(text) + len(blob)) + struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + blob)
