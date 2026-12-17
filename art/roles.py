"""blender -b -P art/roles.py. Accesorios en coordenadas de reposo de Kasumi."""

import bpy, random, math, json
from pathlib import Path
from math import sin, cos, pi

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(24)
mat = bpy.data.materials.new("Kasumi · policromía")
mat.use_nodes = True
nodes = mat.node_tree.nodes
vc = nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Color"
mat.node_tree.links.new(vc.outputs[0], nodes.get("Principled BSDF").inputs[0])
V, F, C, B = [], [], [], []


def finish(name):
    m = bpy.data.meshes.new(name)
    m.from_pydata(V, [], F)
    m.update()
    attr = m.color_attributes.new(name="Color", type="BYTE_COLOR", domain="POINT")
    for v, c in zip(attr.data, C):
        v.color_srgb = (*bytes_rgb(c), 1)
    m.materials.append(mat)
    ob = bpy.data.objects.new(name, m)
    bpy.context.collection.objects.link(ob)
    if B:
        ob["solids"] = json.dumps(B)
    V.clear()
    F.clear()
    C.clear()
    B.clear()


def bytes_rgb(c):
    return tuple(i / 255 for i in bytes.fromhex(c))


def solid(x, z, w, h, d, y=0):
    B.append([x, y + h / 2, z, w, h, d])


def loft(x, y, z, w, h, d, c, t=1, n=4, a=0):
    k = len(V)
    for dy, s in [(0, 1), (h, t)]:
        for i in range(n):
            u = 2 * pi * (i + 0.5) / n
            X, Z = cos(u) * w * s * 0.5 / cos(pi / n), sin(u) * d * s * 0.5 / cos(
                pi / n
            )
            V.append(
                (x + X * cos(a) - Z * sin(a), -z - X * sin(a) - Z * cos(a), y + dy)
            )
            C.append(c)
    for i in range(n):
        j = (i + 1) % n
        F.append((k + i, k + i + n, k + j + n, k + j))
    F.extend([tuple(range(k, k + n)), tuple(reversed(range(k + n, k + n * 2)))])


ink = "273549"
wood = "743e35"
red = "c73f30"
gold = "f4ad41"
ivory = "ffedc9"
tile = "33566a"
mint = "328c87"

white = "eeeef6"
gray = "9895a6"
dark = "202033"
scarlet = "aa1832"


# Casco facial con contorno continuo y pigmento aplicado sobre la superficie curva.
def mask(c, mark):
    rings = [
        (1.553, 0.013, 0.093),
        (1.575, 0.048, 0.131),
        (1.613, 0.081, 0.147),
        (1.668, 0.096, 0.146),
        (1.717, 0.093, 0.142),
        (1.752, 0.077, 0.127),
        (1.781, 0.042, 0.087),
        (1.786, 0.012, 0.045),
    ]

    def point(u, y, pad=0):
        for (a, w, z), (b, r, d) in zip(rings, rings[1:]):
            if a <= y <= b:
                t = (y - a) / (b - a)
                x = u * (w + (r - w) * t)
                return (
                    x,
                    -(
                        0.016
                        + (z + (d - z) * t - 0.016) * math.sqrt(max(0, 1 - u * u))
                        + pad
                    ),
                    y,
                )

    def patch(points, col, pad):
        k = len(V)
        for u, y in points:
            V.append(point(u, y, pad))
            C.append(col)
        F.append(tuple(range(k, len(V))))

    for i in range(6 + 1):
        a, b = rings[i][0], rings[i + 1][0]
        for j in range(24):
            u, v = sin((j - 12) * pi / 24), sin((j - 11) * pi / 24)
            patch([(u, a), (v, a), (v, b), (u, b)], c, 0)
    for s in (-1, 1):
        for r, color, pad in [(1, "777888", 0.003), (0.82, dark, 0.006)]:
            for j in range(20):
                patch(
                    [(s * 0.395, 1.666)]
                    + [
                        (
                            s * 0.395 + r * 0.166 * cos(k * pi / 10),
                            1.666 + r * 0.016 * sin(k * pi / 10),
                        )
                        for k in (j, j + 1)
                    ],
                    color,
                    pad,
                )
        patch(
            [(0, 1.589), (0.55 * s, 1.612), (0.49 * s, 1.605), (0, 1.581)],
            "72717f",
            0.004,
        )
        patch([(0, 1.655), (0.16 * s, 1.629), (0, 1.626)], "c2c3cc", 0.004)
    for pts in [
        [(0.92, 1.75), (0.6, 1.761), (0.34, 1.724), (0.67, 1.71)],
        [(0.66, 1.73), (0.36, 1.729), (0.23, 1.704), (0.41, 1.699)],
        [(0.35, 1.715), (0.21, 1.714), (0.015, 1.684), (0.26, 1.696)],
    ]:
        patch(pts, mark, 0.008)


def tilted(x, y, z, w, h, d, c, ang):
    k = len(V)
    loft(x, y, z, w, h, d, c)
    for i in range(k, len(V)):
        u, v, t = V[i]
        V[i] = (u + (t - y) * ang, v, t)


mask(white, scarlet)
finish("AnbuFace")
for y, w, h, d, c, t in [
    (1.009, 0.358, 0.05, 0.273, gray, 1),
    (1.055, 0.359, 0.22, 0.279, "a4a1b2", 1.08),
    (1.274, 0.387, 0.112, 0.301, gray, 0.91),
]:
    loft(0, y, 0, w, h, d, c, t, 12)
loft(0, 1.048, 0.15, 0.008, 0.34, 0.013, "66627a")
for s in [-1, 1]:
    tilted(s * 0.127, 1.348, 0.12, 0.046, 0.14, 0.046, gray, s * 0.28)
    loft(s * 0.13, 1.34, 0.145, 0.05, 0.034, 0.019, "787785")
for y, h, w, c in [
    (1, 0.56, 0.055, dark),
    (1.56, 0.04, 0.122, gray),
    (1.6, 0.229, 0.039, dark),
    (1.829, 0.025, 0.046, gray),
]:
    tilted(0.175 - (y - 1) * 0.57, y, -0.179, w, h, 0.043, c, -0.57)
finish("AnbuVest")
for i in range(2):
    loft(0, -0.1 - i * 0.041, 0, 0.151, 0.024, 0.158, scarlet, n=12)
finish("Armband")
for j in range(2):
    loft(0, -0.14 - j * 0.046, 0, 0.208, 0.036, 0.24, white, n=12)
for j in range(2):
    loft(-0.106, -0.32, 0.05 - j * 0.075, 0.04, 0.21, 0.052, dark)
    loft(-0.106, -0.109, 0.05 - j * 0.075, 0.026, 0.1, 0.026, gray)
finish("Sheath")
for name, col, trim in [
    ("Kage", red, ivory),
    ("Scout", wood, gold),
    ("Chief", dark, scarlet),
]:
    loft(0, 1.78, 0, 0.66, 0.17, 0.66, col, 0.2, 18)
    loft(0, 1.76, 0, 0.674, 0.024, 0.674, trim, n=18)
    loft(0, 1.946, 0, 0.15, 0.028, 0.15, trim, n=18)
    for s in [-1, 1]:
        loft(s * 0.17, 1.435, -0.03, 0.05, 0.34, 0.186, trim)
    finish(name)
for name, color in [("Medic", mint), ("Courier", gold), ("Sage", red)]:
    loft(0, 1.375, 0, 0.395, 0.123, 0.328, color, 0.89, 14)
    tilted(0.13, 1, 0.158, 0.08, 0.44, 0.03, color, -0.64)
    loft(0.152, 0.96, 0.144, 0.17, 0.143, 0.099, wood)
    loft(0.152, 1.02, 0.197, 0.16, 0.065, 0.02, color)
    for s in [-1, 1]:
        loft(s * 0.095, 1, -0.21, 0.14, 0.49, 0.14, ivory, n=10)
        for y in [1, 1.22, 1.46]:
            loft(s * 0.095, y, -0.21, 0.154, 0.044, 0.154, color, n=10)
    if name == "Medic":
        for w, h in [(0.1, 0.027), (0.027, 0.1)]:
            loft(-0.109, 1.31 - h / 2, 0.197, w, h, 0.02, white)
    finish(name)
mask("342e49", gold)
finish("Shadow")
for y, w, h, c in [
    (0, 0.33, 0.63, ivory),
    (0, 0.39, 0.07, red),
    (0.58, 0.39, 0.07, red),
    (0.267, 0.35, 0.115, gold),
]:
    loft(0, y, 0, w, h, w, c, n=16)
finish("Parcel")


# Volúmenes y detalles adaptados de las vistas facilitadas para la fase 2.6.
def lock(p, q, r, c, bend=0):
    from mathutils import Vector

    start, end = Vector(p), Vector(q)
    axis = (end - start).normalized()
    tangent = axis.cross(
        Vector((0, 0, 1)) if abs(axis.z) < 0.92 else Vector((1, 0, 0))
    ).normalized()
    normal = axis.cross(tangent)
    k = len(V)
    for t, w in [(0, 0.76), (0.34, 1), (0.7, 0.55), (1, 0.014)]:
        mid = start.lerp(end, t) + Vector((bend * sin(t * pi), 0, 0))
        for j in range(7):
            a = j * 2 * pi / 7
            x, y, z = mid + r * w * (cos(a) * tangent + 0.69 * sin(a) * normal)
            V.append((x, -z, y))
            C.append(c)
    for i in range(3):
        for j in range(7):
            a = k + i * 7 + j
            b = k + i * 7 + (j + 1) % 7
            F.append((a, b, b + 7, a + 7))


def band():
    loft(0, 1.702, 0.005, 0.257, 0.056, 0.286, ink, n=20)
    loft(0, 1.707, 0.147, 0.152, 0.045, 0.009, "b0bbc1")
    for x in [-0.065, 0.065]:
        for y in [1.715, 1.743]:
            loft(x, y, 0.153, 0.006, 0.006, 0.004, dark)
    for j in range(14):
        a = j * pi / 6
        loft(0.013 * cos(a), 1.726 + 0.013 * sin(a), 0.154, 0.006, 0.005, 0.005, ink)


for name, palette in [
    ("Naruto", ["f8b923", "ffd146", "f8a118"]),
    ("Kakashi", ["c1c3ce", "e1e2eb", "9ca5be"]),
    ("Sasuke", ["181827", "212237", "111522"]),
    ("Sakura", ["f3a3ae", "ffd1cc", "da757f"]),
]:
    for row in range(2):
        for j in range(17):
            a = 2 * pi * (j + 0.34 * row) / 17
            dx, dz = sin(a), cos(a)
            start = (dx * 0.047, 1.734 + row * 0.039, dz * 0.065)
            r = 0.15 - 0.05 * row
            tip = (r * dx, 1.78 + row * 0.076 + 0.043 * random.random(), r * dz)
            if name == "Kakashi":
                tip = (
                    dx * r + 0.09,
                    1.858 + row * 0.074 + 0.055 * random.random(),
                    r * dz - 0.047,
                )
            if name in ("Sasuke", "Sakura"):
                length = 1.54 if name == "Sakura" else 1.6
                tip = (
                    dx * (0.15 - 0.04 * row),
                    length + 0.14 * max(0, dz) + 0.085 * row + 0.047 * random.random(),
                    0.146 * dz,
                )
                if dz > 0.71:
                    tip = (
                        dx * 0.131 + 0.03,
                        1.683 + row * 0.065 + random.random() * 0.051,
                        0.139,
                    )
            lock(start, tip, 0.046 if row == 0 else 0.037, palette[j % 3], dx * 0.026)
    if name in ("Naruto", "Kakashi"):
        band()
    if name == "Naruto":
        for s in [-1, 1]:
            for j in range(3):
                tilted(
                    s * 0.052,
                    1.612 + j * 0.012,
                    0.086,
                    0.028,
                    0.003,
                    0.005,
                    wood,
                    s * 0.25,
                )
    if name == "Kakashi":
        loft(-0.039, 1.649, 0.131, 0.08, 0.07, 0.02, ink)
    if name == "Sakura":
        lock((0, 1.702, 0.102), (0, 1.679, 0.102), 0.008, "744083")
    finish(name)
for col, title in [("33573e", "Flak"), ("858aa6", "Collar"), ("f16d18", "Sun")]:
    loft(0, 1.043, 0.002, 0.443, 0.353, 0.36, col, 1.06, 16)
    loft(0, 1.394, 0.002, 0.471, 0.082, 0.382, col, 0.67, 16)
    loft(0, 1.04, 0.194, 0.011, 0.408, 0.012, ink)
    if title == "Flak":
        for s in [-1, 1]:
            for i in range(3):
                u = s * (0.049 + i * 0.052)
                loft(u, 1.159, 0.181, 0.045, 0.171, 0.052, "254330")
                loft(u, 1.283, 0.21, 0.049, 0.049, 0.018, "447454")
            tilted(0.12 * s, 1.37, 0.145, 0.075, 0.117, 0.065, "244936", s * 0.41)
    if title == "Collar":
        loft(0, 1.41, 0, 0.372, 0.163, 0.34, col, 1.08, 16)
        for j in range(3):
            loft(0, 0.956 + j * 0.052, 0, 0.512, 0.054, 0.439, "503672", n=22)
        for j in range(24):
            a = j * pi / 12
            loft(
                -0.132 + 0.067 * cos(a),
                0.884 + 0.158 * sin(a),
                0.204,
                0.044,
                0.051,
                0.058,
                "644686",
                n=8,
            )
        tilted(-0.365, 1, -0.24, 0.048, 0.25, 0.051, ink, 3.35)
    if title == "Sun":
        loft(0, 1.319, 0.003, 0.495, 0.138, 0.39, dark, 0.83, 16)
        loft(0, 1.448, 0, 0.328, 0.093, 0.312, dark, n=14)
    finish(title)
loft(0, 0.42, 0, 0.686, 0.974, 0.523, "191a26", 0.74, 18)
loft(0, 1.394, 0, 0.512, 0.178, 0.389, "191a26", 0.86, 16)
loft(0, 0.433, 0.255, 0.013, 0.974, 0.02, red)
for x, y, z in [
    (-0.1, 1.205, 0.226),
    (0.12, 0.69, 0.247),
    (0.088, 1.191, -0.22),
    (-0.145, 0.65, -0.246),
]:
    for dx, dy, r in [(-0.055, 0, 0.082), (0.049, 0.01, 0.087), (0, 0.03, 0.109)]:
        for w, offset, c in [(r, 0, white), (r - 0.014, 0.009, scarlet)]:
            loft(
                x + dx,
                y + dy - w / 2,
                z + offset * (1 if z > 0 else -1),
                w,
                w,
                0.022,
                c,
                n=8,
            )
finish("Cloud")

# Las piezas se distribuyen en el archivo editable. El cargador recupera su origen común.
for j, o in enumerate(bpy.context.scene.objects):
    o.location.x = (j - 5) * 1.12
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/Guardia.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "public/models/roles.glb"),
    export_format="GLB",
    export_animations=False,
    export_vertex_color="ACTIVE",
)
