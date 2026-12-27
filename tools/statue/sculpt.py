# Sculpts the pillar's statue as one solid, from a posed Rocketbox body (MIT) plus cloth made here.
# python tools/statue/sculpt.py <posed-body.json> <out.glb> [voxel size, 0.013 for a quick look]   Faces +Z, feet at y = 0, metres, life size.
import json, struct, sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

STEP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0075
LOW, HIGH = np.array([-0.42, -0.02, -0.36]), np.array([0.42, 1.86, 0.40])
body = json.load(open(sys.argv[1]))
V = np.array(body["pos"]).reshape(-1, 3)
I = np.array(body["idx"]).reshape(-1, 3)
owner = np.array(body["names"])[np.array(body["bone"])]
axes = [np.arange(a, b, STEP) for a, b in zip(LOW, HIGH)]
P = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
x, y, z = P[..., 0], P[..., 1], P[..., 2]
rng = np.random.default_rng(4)

def smooth_min(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)

def scatter(T, count):
    """Even points on triangles, with their normals and triangle numbers."""
    A, B, C = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    n = np.cross(B - A, C - A)
    area = np.linalg.norm(n, axis=1)
    pick = rng.choice(len(T), count, p=area / area.sum())
    u, v = rng.random((2, count))
    flip = u + v > 1
    u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    return A[pick] + (B - A)[pick] * u[:, None] + (C - A)[pick] * v[:, None], (n / (area[:, None] + 1e-12))[pick], pick

def nearest(points, reach, count):
    """Nearest points for the voxels around them only; the rest is simply far away."""
    near = np.all((P > points.min(0) - reach) & (P < points.max(0) + reach), axis=-1)
    d, i = cKDTree(points).query(P[near], k=count, workers=4)
    return near, d, i

# Inside or outside is decided once, on the whole closed body. A part owns the inside nearest to it.
points, normals, source = scatter(I, 160000)
near, d, i = nearest(points, 0.03, 5)
votes = np.einsum("nkj,nkj->nk", P[near][:, None] - points[i], normals[i])
within = np.zeros(x.shape, bool)
within[near] = votes.sum(1) < 0
closest = np.full(x.shape, "", dtype=owner.dtype)
closest[near] = owner[I[source[i[:, 0]], 0]]

def part(test):
    names = [n for n in np.unique(owner) if test(n)]
    if not names: raise SystemExit("no bones match")
    points, _, _ = scatter(I[np.isin(owner[I], names).any(1)], 50000)
    near, d, _ = nearest(points, 0.14, 1)
    out = np.full(x.shape, 0.14)
    out[near] = np.where(within[near] & np.isin(closest[near], names), -d, d)
    return out

def limb(points):
    """Tapered round limb through (x, y, z, radius) points."""
    out = np.full(x.shape, 9.0)
    for a, b in zip(points, points[1:]):
        a, b = np.array(a, float), np.array(b, float)
        ab = b[:3] - a[:3]
        t = np.clip(((P - a[:3]) @ ab) / (ab @ ab), 0, 1)
        out = smooth_min(out, np.linalg.norm(P - a[:3] - t[..., None] * ab, axis=-1) - (a[3] + (b[3] - a[3]) * t), 0.02)
    return out

def egg(centre, size):
    q = (P - np.array(centre)) / np.array(size)
    r = np.linalg.norm(q, axis=-1)
    return (r - 1) * min(size)

def wander(scale, seed):
    field = gaussian_filter(np.random.default_rng(seed).standard_normal(x.shape), scale / STEP)
    return field / field.std()

def folds(phase):
    """Round valleys and narrow ridges, 0 to 1."""
    return 1 - np.abs(np.sin(phase)) ** 0.75

# Built with the bare arm on -x, then mirrored at the end, as on the real pillar.
head = part(lambda n: not any(k in n for k in ("Spine", "Clavicle", "Pelvis", "_L_", "_R_")))
torso = part(lambda n: any(k in n for k in ("Spine", "Clavicle", "Pelvis")))
right_upper = part(lambda n: "Bip01_R_UpperArm" in n)
hand = part(lambda n: "Bip01_R_Hand" in n or "Bip01_R_Finger" in n)
left = part(lambda n: "Bip01_L_" in n and any(k in n for k in ("UpperArm", "Forearm", "Hand")))
neck = limb([(0, 1.42, -0.03, 0.060), (0, 1.52, -0.010, 0.050), (0, 1.60, 0.005, 0.051)])
forearm = limb([(-0.235, 1.22, -0.035, 0.043), (-0.25, 1.13, -0.04, 0.041), (-0.262, 1.06, -0.022, 0.041), (-0.278, 0.93, 0.02, 0.027), (-0.28, 0.875, 0.04, 0.029)])

# Bare, thin legs in mid step.
FRONT, BACK = 0.085, -0.13
legs = np.minimum(
    limb([(0.085, 0.88, 0.0, 0.084), (0.09, 0.52, 0.085, 0.052), (0.092, 0.47, 0.085, 0.049), (0.093, 0.35, 0.055, 0.056), (0.095, 0.2, FRONT - 0.02, 0.036), (0.095, 0.075, FRONT - 0.025, 0.032)]),
    limb([(-0.085, 0.88, 0.0, 0.084), (-0.09, 0.52, 0.0, 0.052), (-0.092, 0.47, -0.015, 0.049), (-0.093, 0.35, -0.075, 0.056), (-0.095, 0.2, BACK + 0.012, 0.036), (-0.095, 0.075, BACK - 0.02, 0.032)]))
for fx, fz in ((0.097, FRONT - 0.03), (-0.097, BACK - 0.025)):
    foot = smooth_min(egg((fx, 0.035, fz + 0.06), (0.043, 0.036, 0.12)), egg((fx, 0.045, fz - 0.025), (0.034, 0.045, 0.045)), 0.03)
    for k in range(5):
        foot = smooth_min(foot, egg((fx + (k - 2) * 0.016, 0.017, fz + 0.168 - abs(k - 1.5) * 0.007), (0.0095, 0.014, 0.024)), 0.006)
    legs = smooth_min(legs, foot, 0.03)

warp, warp2, weight = wander(0.09, 1), wander(0.035, 2), np.clip(0.88 + 0.36 * wander(0.075, 3), 0.12, 1.35)

def uneven(at, count, seed):
    """Fold phase with random spacing: cloth never folds at even steps."""
    a, b, c = np.random.default_rng(seed).uniform(0, 6.28, 3)
    return at * count + 1.15 * np.sin(at * count * 0.37 + a) + 0.75 * np.sin(at * count * 0.71 + b) + 0.4 * np.sin(at * count * 1.13 + c)

# Lower cloth: wrapped round each thigh, folds sag between the hips and the gather in the middle.
def thigh(side, knee):
    return limb([(side * 0.08, 0.95, -0.005, 0.112), (side * 0.088, 0.74, knee * 0.5, 0.098), (side * 0.09, 0.54, knee, 0.079)])
seat = smooth_min(thigh(1, 0.075), thigh(-1, 0.0), 0.05)
pull = np.abs(x) - 0.09
sag = y - 5.5 * pull ** 2 + 0.22 * np.abs(x)
strength = np.clip((1.02 - y) / 0.2, 0.3, 1)
lower = seat - 0.006 - strength * weight * (0.016 * folds(uneven(sag, 46, 5) + warp * 1.1 + np.sign(x)) + 0.004 * folds(sag * 118 + warp2))
lower = np.maximum(lower, 0.585 - 0.05 * np.clip(np.abs(x) / 0.12, 0, 1) + 0.006 * warp2 - y)
for side in (1, -1):   # the gathered ends that hang between the legs, front and back
    gather = np.maximum(np.abs(x - 0.012 * side) - 0.03 - 0.055 * np.clip(0.95 - y, 0, 1),
                        np.maximum(np.abs(z - side * (0.085 + 0.02 * np.sin(x * 150 + warp * 0.5)) - 0.01) - 0.018, np.maximum(0.55 + 0.35 * np.abs(x) - y, y - 1.0)))
    lower = smooth_min(lower, gather, 0.02)

# Shawl: its folds leave the bare arm close together and level, and fan out down to the other hip.
inner = smooth_min(torso + 0.012, left + 0.004, 0.08)
inner = smooth_min(inner, right_upper + 0.004, 0.05)
inner = gaussian_filter(inner, 0.012 / STEP)
across = np.clip(x + 0.24, 0, 0.52)
level = (y + 1.47 * 2.0 * across) / (1 + 2.0 * across) - 0.03 * np.sin(across / 0.52 * np.pi)
rise = np.clip((1.50 - level) / 0.10, 0.15, 1)
wrap = inner - 0.010 - rise * weight * (0.023 * folds(uneven(level, 56, 6) + warp * 1.25) + 0.006 * folds(uneven(level, 128, 7) + warp2 * 1.1))
wrap -= 0.016 * np.exp(-((level - 1.10) / 0.016) ** 2)   # the rolled lower edge
wrap = np.maximum(wrap, 1.085 + 0.006 * warp - level)
collar = 1.495 + 0.13 * np.clip(np.abs(x) - 0.06, -0.06, 0.14) + np.where(z > 0, -0.045, 0.025) * np.clip(1 - np.abs(x) / 0.13, 0, 1)
wrap = np.maximum(wrap, y - collar)

# The loose end, thrown back over the covered shoulder, with its own long hanging folds.
drop = np.clip((1.50 - y) / 0.75, 0, 1)
cx = 0.135 + 0.020 * drop
under = gaussian_filter(np.minimum(wrap, lower), 0.03 / STEP)
flat = np.maximum(np.abs(x - cx) - (0.060 + 0.032 * drop), np.maximum(under - 0.030 - 0.012 * np.sin((x - cx) * 125 + warp * 0.8 + 1.5 * drop), z + 0.02))
tail = np.maximum(flat, np.maximum(0.70 - 1.3 * (x - cx) * np.where(x > cx, 1, -0.5) + 0.006 * warp - y, y - 1.49))
roll = limb([(0.150, 1.43, -0.13, 0.034), (0.150, 1.475, -0.045, 0.036), (0.130, 1.43, 0.07, 0.030), (0.06, 1.28, 0.115, 0.016)])
wrap = smooth_min(wrap, smooth_min(tail, roll - 0.008 * folds((x - 0.3 * z) * 105 + warp), 0.03), 0.03)

skin = np.minimum(smooth_min(head, neck, 0.02), np.minimum(smooth_min(forearm, hand, 0.012), legs))
solid = smooth_min(smooth_min(wrap, lower, 0.008), skin, 0.004)
solid = gaussian_filter(solid, 0.55)
solid = np.maximum(solid, 0.001 - y)

verts, faces, _, _ = marching_cubes(solid, 0.0)
def sample(field, at): return map_coordinates(field, at.T, order=1, mode="nearest")
grad = np.stack([sample(g, verts) for g in np.gradient(gaussian_filter(solid, 0.7))], 1)
normals = grad / (np.linalg.norm(grad, axis=1, keepdims=True) + 1e-9)
# Dirt and shadow sit in the folds: compare the surface with a softened copy of itself.
hollow = sum(sample(gaussian_filter(solid, s), verts) / (s * STEP) for s in (2, 5)) / 2
shade = np.clip(1.02 + 1.5 * np.clip(hollow, -1, 0.35) * -1, 0.35, 1.25)
position = verts * STEP + LOW
# An old man walking: the back bends forward from the hips, the neck a little more. Then the mirror.
bend = np.clip((position[:, 1] - 0.95) / 0.6, 0, 1.4)
position[:, 2] += 0.075 * bend ** 1.6 + 0.10 * np.clip(position[:, 1] - 1.50, 0, 1)
position[:, 1] -= 0.02 * bend ** 2
position[:, 0] *= -0.93; normals[:, 0] *= -1
cut = position[faces]
if np.einsum("ij,ij->", np.cross(cut[:, 1] - cut[:, 0], cut[:, 2] - cut[:, 0]), normals[faces[:, 0]]) < 0: faces = faces[:, ::-1]
print(len(verts), "points", len(faces), "triangles", "height", position[:, 1].max().round(3))
np.savez_compressed(sys.argv[2] + ".npz", v=position, n=normals, s=shade, f=faces)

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
