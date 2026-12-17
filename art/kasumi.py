"""Blender 4.3.2: blender -b --factory-startup -P art/kasumi.py
Coordenadas del juego en metros, Y vertical, frente +Z. Conversión a Blender al crear los datos.
"""

import bpy, math, pathlib
from math import sin, cos, pi, sqrt, acos, atan2, radians
from mathutils import Vector, Quaternion, Euler, Matrix

root = pathlib.Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
sc.frame_start = 1
sc.frame_end = 61
bpy.context.preferences.filepaths.save_version = 0


def xyz(p):
    return Vector((p[0], -p[2], p[1]))


bones = {}


def joint(name, parent, start, end):
    bones[name] = (parent, start, end)


joint("Pelvis", None, (0, 0.905, 0), (0, 1.05, 0))
joint("Spine", "Pelvis", (0, 1.05, 0), (0, 1.26, 0))
joint("Chest", "Spine", (0, 1.26, 0), (0, 1.48, 0))
joint("Head", "Chest", (0, 1.48, 0), (0, 1.81, 0))
joint("Pony", "Head", (0, 1.79, -0.116), (0, 1.82, -0.328))
for s, k in [(-1, "R"), (1, "L")]:
    joint("Upper" + k, "Chest", (s * 0.232, 1.409, 0), (s * 0.232, 1.115, 0))
    joint("Fore" + k, "Upper" + k, (s * 0.232, 1.115, 0), (s * 0.232, 0.852, 0))
    joint("Hand" + k, "Fore" + k, (s * 0.232, 0.852, 0), (s * 0.232, 0.718, 0))
    joint("Thigh" + k, "Pelvis", (s * 0.097, 0.905, 0), (s * 0.097, 0.497, 0))
    joint("Shin" + k, "Thigh" + k, (s * 0.097, 0.497, 0), (s * 0.097, 0.089, 0))
    joint("Foot" + k, "Shin" + k, (s * 0.097, 0.089, 0), (s * 0.097, 0.05, 0.16))
    joint("Coat" + k, "Pelvis", (s * 0.103, 1, -0.127), (s * 0.157, 0.697, -0.22))
    for n in range(3):
        joint(
            "Silk" + k + str(n),
            "Chest" if n == 0 else "Silk" + k + str(n - 1),
            (s * (0.064 + 0.049 * n), 1.5 - 0.128 * n, -0.17 - 0.185 * n),
            (s * (0.113 + 0.049 * n), 1.372 - 0.128 * n, -0.355 - 0.185 * n),
        )
arm = bpy.data.armatures.new("Kasumi")
obj = bpy.data.objects.new("Kasumi", arm)
sc.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, (parent, a, b) in bones.items():
    bone = arm.edit_bones.new(name)
    bone.head = xyz(a)
    bone.tail = xyz(b)
    if parent:
        bone.parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
arm.display_type = "STICK"
# Paleta plana, una sola llamada de dibujo por malla.
ink = "111729"
shade = "192338"
navy = "263655"
steel = "485f80"
light = "675c51"
gold = "98754d"
bronze = "ad6132"
skin = "ffbc91"
wine = "932236"
red = "e43438"
sun = "ff7143"
hair = "17203e"
hair2 = "35476d"
gleam = "627ea5"
band = "827967"


def linear(h):
    def c(n):
        return n / 12.92 if n < 0.04045 else ((n + 0.055) / 1.055) ** 2.4

    return tuple(c(int(h[i : i + 2], 16) / 255) for i in [0, 2, 4]) + (1.0,)


mat = bpy.data.materials.new("Sumi")
mat.use_nodes = True
n = mat.node_tree.nodes.new("ShaderNodeVertexColor")
n.layer_name = "Color"
mat.node_tree.links.new(
    n.outputs[0], mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
)
verts = []
faces = []
colors = []
weights = []


def v(p, color, b):
    x, y, z = p
    # Escala alrededor del cuello y de los ejes de las extremidades.
    if isinstance(b, str) and b.startswith(("Upper", "Fore", "Hand")):
        pivot = 0.232 if x > 0 else -0.232
        x, z = pivot + (x - pivot) * 0.85, z * 0.88
    elif isinstance(b, str) and b.startswith(("Thigh", "Shin", "Foot")):
        pivot = 0.097 if x > 0 else -0.097
        x = pivot + (x - pivot) * 0.9
    verts.append(xyz((x, y, z)))
    colors.append(linear(color))
    weights.append({b: 1} if isinstance(b, str) else b)
    return len(verts) - 1


def bridge(prev, row):
    for j, a in enumerate(prev):
        i = (j + 1) % len(row)
        faces.append((a, row[j], row[i], prev[i]))


def loft(b, c, rows, N=12):
    # Filas desde abajo hacia arriba, con radios laterales y profundidad independientes
    prev = []
    cloth = (
        b == "Spine"
        and c == navy
        or b.startswith("Thigh")
        and c == shade
        or b.startswith("Upper")
        and c in (ink, navy)
        and len(rows) > 4
    )
    if cloth:
        N = 24
        original = rows
        rows = []
        for left, right in zip(original, original[1:]):
            n = max(1, round((right[0] - left[0]) / 0.014))
            for idx in range(n):
                t = idx / n
                rows.append(
                    [a + (d - a) * t for a, d in zip(left[:5], right[:5])]
                    + list((right if t > 0.5 else left)[5:])
                )
        rows.append(original[-1])
    for line in rows:
        y, w, d, x, z, *opts = line
        row = [
            v(
                (x + w * cos(j * 2 * pi / N), y, z + d * sin(j * 2 * pi / N)),
                c,
                opts[0] if opts else b,
            )
            for j in range(N)
        ]
        if cloth:
            for j, i in enumerate(row):
                angle = j * 2 * pi / N
                fold = (
                    0.003 * sin(115 * y + 2 * cos(angle))
                    + 0.002 * sin(243 * y + 3 * sin(angle * 2))
                    + 0.0018 * cos(9 * angle + y * 6)
                )
                verts[i] += xyz(
                    (
                        fold * cos(angle),
                        0.003 * sin(angle * 3 + y * 44),
                        fold * sin(angle),
                    )
                )
        if prev:
            bridge(prev, row)
        else:
            faces.append(tuple(row))
        prev = row
    faces.append(tuple(reversed(prev)))


def oval(b, c, x, y, z, w, h, d, N=10):
    loft(
        b,
        c,
        [
            (y + h * sin(t), w * cos(t), d * cos(t), x, z)
            for t in [-1.5, -0.86, 0, 0.86, 1.5]
        ],
        N,
    )


def cord(b, c, points, radii, N=7, flat=1):
    prev = []
    for j, p in enumerate(points):
        along = (
            Vector(points[min(j + 1, len(points) - 1)]) - Vector(points[max(0, j - 1)])
        ).normalized()
        axis = Vector((1, 0, 0)) if abs(along.x) < 0.91 else Vector((0, 0, 1))
        u = along.cross(axis).normalized()
        w = u.cross(along)
        if j and u.dot(old) < 0:
            u = -u
            w = -w
        old = u
        r = radii[j] if isinstance(radii, list) else radii
        row = [
            v(
                Vector(p)
                + r * (u * cos(i * 2 * pi / N) * flat + w * sin(i * 2 * pi / N)),
                c,
                b,
            )
            for i in range(N)
        ]
        if prev:
            bridge(prev, row)
        else:
            faces.append(tuple(row))
        prev = row
    faces.append(tuple(reversed(prev)))


def panel(b, c, pts):
    ids = [v(p, c, b) for p in pts]
    faces.append(tuple(ids))


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    assert not mesh.validate(verbose=True)
    for poly in mesh.polygons:
        poly.use_smooth = True
    attr = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    for i, x in enumerate(colors):
        attr.data[i].color = x
    ob = bpy.data.objects.new(name, mesh)
    sc.collection.objects.link(ob)
    ob.data.materials.append(mat)
    groups = {k: ob.vertex_groups.new(name=k) for k in bones}
    for i, mapping in enumerate(weights):
        for k, a in mapping.items():
            groups[k].add([i], a, "REPLACE")
    ob.parent = obj
    ob.modifiers.new("Skin", "ARMATURE").object = obj
    verts.clear()
    faces.clear()
    colors.clear()
    weights.clear()


P = "Pelvis"
B = "Chest"
H = "Head"
S = "Spine"
loft(
    P,
    shade,
    [
        (0.842, 0.168, 0.101, 0, 0),
        (0.935, 0.198, 0.132, 0, 0),
        (1.045, 0.169, 0.12, 0, 0),
    ],
)
loft(
    S,
    navy,
    [
        (0.96, 0.184, 0.131, 0, 0, P),
        (1.045, 0.166, 0.115, 0, 0, {P: 0.45, S: 0.55}),
        (1.142, 0.16, 0.103, 0, 0),
        (1.216, 0.19, 0.126, 0, 0, {S: 0.5, B: 0.5}),
        (1.334, 0.218, 0.146, 0, 0.009, B),
        (1.424, 0.228, 0.114, 0, 0, B),
        (1.483, 0.085, 0.083, 0, 0, B),
    ],
    16,
)
# Faja, cordones y nudo
for y, w, d, h, c in [
    (0.975, 0.217, 0.15, 0.075, ink),
    (1.012, 0.211, 0.154, 0.058, wine),
    (1.04, 0.205, 0.151, 0.033, red),
    (1.046, 0.208, 0.154, 0.008, gold),
]:
    loft(P, c, [(y - h / 2, w, d, 0, 0), (y + h / 2, w - 0.005, d, 0, 0)], 16)
oval(P, red, -0.133, 1, -0.126, 0.066, 0.05, 0.056)
cord(P, gold, [(-0.16, 1.032, -0.166), (-0.112, 0.968, -0.169)], 0.009)
for s, k in [(-1, "R"), (1, "L")]:
    # Faldones con borde bordado
    ct = "Coat" + k
    for t1, t2, col in [(0, 0.87, shade), (0.87, 0.9, gold), (0.9, 1, wine)]:

        def hem(t):
            return [
                (s * (0.013 + 0.088 * t), 1.005 - 0.383 * t, -0.134 - 0.095 * t),
                (s * (0.196 + 0.084 * t), 1.005 - 0.305 * t, -0.038 - 0.084 * t),
            ]

        panel(ct, col, hem(t1) + hem(t2)[::-1])
    cord(
        B,
        steel,
        [(s * 0.067, 1.46, 0.09), (s * 0.17, 1.423, 0.094), (s * 0.207, 1.36, 0.063)],
        0.023,
    )
    # Tirantes de cuero y costuras de la chaqueta.
    for j in (-1, 0, 1):
        cord(
            B,
            "45372f" if j == 0 else "8c745c",
            [
                (s * (0.148 + j * 0.018), 1.441, 0.096),
                (s * (0.13 + j * 0.018), 1.374, 0.136),
                (s * (0.117 + j * 0.018), 1.3, 0.136),
                (s * (0.102 + j * 0.018), 1.205, 0.104),
            ],
            0.021 if j == 0 else 0.0015,
            8,
            0.32,
        )
    for j in range(4):
        y = 1.067 + j * 0.034
        cord(
            S,
            shade,
            [
                (s * 0.023, y, 0.123),
                (s * 0.096, y + 0.016, 0.104),
                (s * 0.156, y + 0.033, 0.045),
            ],
            [0.003, 0.008, 0.001],
        )
    for j in range(2):
        x = s * (0.047 + j * 0.053)
        loft(
            S,
            "44382f",
            [
                (1.077, 0.026, 0.021, x, 0.129 - j * 0.011),
                (1.169, 0.027, 0.023, x, 0.13 - j * 0.011),
                (1.185, 0.024, 0.019, x, 0.125 - j * 0.011),
            ],
            8,
        )
        loft(
            S,
            "615044",
            [
                (1.14, 0.027, 0.024, x, 0.13 - j * 0.011),
                (1.18, 0.027, 0.023, x, 0.13 - j * 0.011),
            ],
            8,
        )
    # Mangas y guanteletes
    U = "Upper" + k
    F = "Fore" + k
    M = "Hand" + k
    x = s * 0.232
    loft(
        U,
        ink,
        [
            (1.064, 0.048, 0.051, x, 0, {U: 0.52, F: 0.48}),
            (1.14, 0.063, 0.068, x, 0),
            (1.28, 0.075, 0.076, x, 0),
            (1.405, 0.084, 0.086, x, 0),
            (1.469, 0.033, 0.034, x, 0),
        ],
    )
    loft(
        U,
        navy,
        [
            (1.218, 0.082, 0.085, x, 0),
            (1.243, 0.086, 0.091, x, 0),
            (1.265, 0.081, 0.086, x, 0),
            (1.31, 0.092, 0.096, x, 0),
            (1.38, 0.097, 0.095, x, 0),
            (1.445, 0.084, 0.081, x, 0),
            (1.476, 0.04, 0.053, x, 0),
        ],
        20,
    )
    loft(U, red, [(1.215, 0.084, 0.086, x, 0), (1.227, 0.085, 0.088, x, 0)], 20)
    loft(
        F,
        shade,
        [
            (0.831, 0.047, 0.043, x, 0),
            (0.944, 0.068, 0.062, x, 0),
            (1.061, 0.077, 0.064, x, 0),
            (1.13, 0.056, 0.056, x, 0, {U: 0.52, F: 0.48}),
        ],
    )
    for j in range(4):
        y = 0.85 + j * 0.051
        r = 0.052 + 0.007 * j
        loft(
            F,
            ["5f4937", "382e2a", "443831", "382e2a"][j],
            [(y, r, r, x, 0), (y + 0.043, r + 0.006, r + 0.006, x, 0)],
            8,
        )
    cord(F, gold, [(x + s * 0.059, 0.899, 0), (x + s * 0.079, 1.045, 0)], 0.007)
    loft(
        M,
        ink,
        [
            (0.745, 0.035, 0.043, x, 0),
            (0.772, 0.054, 0.059, x, 0),
            (0.817, 0.046, 0.053, x, 0),
            (0.861, 0.039, 0.046, x, 0),
        ],
    )
    for j in range(4):
        z = 0.039 - 0.026 * j
        cord(
            M,
            steel,
            [
                (x + s * 0.029, 0.813, z * 0.75),
                (x + s * 0.047, 0.776, z),
                (x + s * 0.033, 0.753, z),
            ],
            [0.006, 0.012, 0.008],
            6,
        )
        cord(
            M,
            skin,
            [
                (x - s * 0.034, 0.75, z),
                (x - s * 0.051, 0.767, z),
                (x - s * 0.049, 0.788, z),
            ],
            0.012,
            7,
        )
    for j in range(4):
        oval(M, navy, x - s * 0.014, 0.76, 0.039 - 0.025 * j, 0.043, 0.032, 0.015, 6)
    oval(M, ink, x - s * 0.041, 0.80, 0.038, 0.034, 0.046, 0.027, 7)
    # Pantalón amplio con pliegues y botas de dos capas
    T = "Thigh" + k
    K = "Shin" + k
    D = "Foot" + k
    x = s * 0.097
    loft(
        T,
        shade,
        [
            (0.467, 0.066, 0.069, x, 0, {T: 0.5, K: 0.5}),
            (0.535, 0.078, 0.082, x, 0),
            (0.568, 0.099, 0.106, x, -0.01),
            (0.605, 0.094, 0.095, x, 0),
            (0.658, 0.106, 0.124, x, 0.008),
            (0.805, 0.114, 0.131, x, 0),
            (0.9, 0.103, 0.115, x, 0),
            (0.958, 0.085, 0.1, x, 0, {P: 0.65, T: 0.35}),
        ],
    )
    for j in range(2):
        y = 0.695 + j * 0.065
        if s < 0:
            loft(T, ink, [(y, 0.116, 0.136, x, 0), (y + 0.034, 0.117, 0.137, x, 0)])
    if s < 0:
        oval(T, bronze, x - 0.109, 0.742, 0, 0.051, 0.087, 0.067)
    loft(
        K,
        ink,
        [
            (0.06, 0.054, 0.061, x, 0),
            (0.176, 0.052, 0.053, x, 0),
            (0.36, 0.077, 0.08, x, -0.006),
            (0.47, 0.069, 0.07, x, 0),
            (0.524, 0.062, 0.064, x, 0, {T: 0.5, K: 0.5}),
        ],
    )
    for j in range(5):
        y = 0.295 + j * 0.032
        loft(
            K,
            band if j % 2 else light,
            [(y, 0.077, 0.083, x, -0.005), (y + 0.028, 0.079, 0.084, x, -0.005)],
            9,
        )
    loft(
        K,
        navy,
        [
            (0.1, 0.066, 0.076, x, 0),
            (0.218, 0.065, 0.072, x, 0),
            (0.32, 0.083, 0.089, x, -0.008),
        ],
    )
    loft(K, gold, [(0.272, 0.076, 0.083, x, -0.004), (0.285, 0.078, 0.084, x, -0.004)])
    # Rodillera facetada y refuerzo del empeine
    loft(
        K,
        steel,
        [
            (0.402, 0.026, 0.015, x, 0.079),
            (0.456, 0.069, 0.028, x, 0.07),
            (0.503, 0.063, 0.025, x, 0.064),
            (0.523, 0.044, 0.017, x, 0.06),
        ],
        8,
    )
    cord(
        K,
        gold,
        [(x - s * 0.055, 0.49, 0.078), (x, 0.457, 0.102), (x + s * 0.055, 0.49, 0.078)],
        0.005,
    )
    for j in range(3):
        cord(
            D,
            steel,
            [
                (x - 0.058, 0.064, 0.144 - 0.032 * j),
                (x, 0.087 + 0.009 * j, 0.135 - 0.032 * j),
                (x + 0.058, 0.064, 0.127 - 0.032 * j),
            ],
            0.006,
        )
    loft(
        D,
        ink,
        [
            (0.005, 0.074, 0.15, x, 0.059),
            (0.046, 0.077, 0.156, x, 0.059),
            (0.081, 0.07, 0.129, x, 0.046),
            (0.113, 0.062, 0.079, x, 0.001),
        ],
    )
    loft(D, steel, [(0.01, 0.076, 0.152, x, 0.059), (0.029, 0.078, 0.157, x, 0.059)])
    loft(D, wine, [(0.095, 0.067, 0.084, x, 0.008), (0.123, 0.069, 0.082, x, 0.008)])
# Espalda: sol eclipsado, aro de cobre y tres rayos.
oval(B, ink, 0, 1.326, -0.137, 0.111, 0.111, 0.015, 16)
for r, col in [(0.094, gold), (0.068, red)]:
    cord(
        B,
        col,
        [
            (r * cos(i * pi / 12), 1.326 + r * sin(i * pi / 12), -0.156)
            for i in range(25)
        ],
        0.007,
        5,
    )
for s in [-1, 0, 1]:
    x = s * 0.032
    panel(
        B,
        gold,
        [
            (x - 0.012, 1.32, -0.161),
            (x, 1.38 - abs(x), -0.162),
            (x + 0.012, 1.32, -0.161),
            (x, 1.27 + abs(x), -0.162),
        ],
    )
# Cuello drapeado, sin aros rígidos
for j in range(22):
    t = j / 21
    row = []
    for i in range(36):
        a = 2 * pi * i / 36
        y = 1.415 + 0.128 * t - 0.047 * max(0, sin(a)) ** 2 + 0.012 * sin(a * 2 + 3 * t)
        radius = (
            0.165
            - 0.081 * t
            + 0.009 * sin(14 * t + a * 2)
            + 0.005 * sin(22 * t + 3 * a)
        )
        row.append(
            v(
                (radius * cos(a), y, radius * sin(a) + 0.028 * max(0, sin(a))),
                wine if j in (0, 6, 14) else red,
                B,
            )
        )
    if j:
        bridge(prev, row)
    prev = row
loft(
    B,
    shade,
    [
        (1.455, 0.09, 0.091, 0, 0),
        (1.481, 0.083, 0.09, 0, 0),
        (1.52, 0.062, 0.079, 0, 0),
    ],
    20,
)
# Dos cintas divididas en tres segmentos con pesos interpolados.
for s, k in [(-1, "R"), (1, "L")]:
    prev = []
    for i in range(10):
        t = i / 3
        b = min(2, int(t))
        mix = min(0.5, (t - b) * 0.5) if b < 2 else 0
        mapping = {"Silk" + k + str(b): 1 - mix}
        if mix:
            mapping["Silk" + k + str(b + 1)] = mix
        row = []
        for j in range(4):
            x = (j / 3 - 0.5) * (0.066 - 0.012 * t)
            row.append(
                v(
                    (
                        s * (0.064 + 0.049 * t) + x,
                        1.5 - 0.128 * t + x * 0.45,
                        -0.17 - 0.185 * t + x * 0.36,
                    ),
                    gold if i == 8 else red,
                    mapping,
                )
            )
        if prev:
            for j in range(3):
                face = (prev[j], row[j], row[j + 1], prev[j + 1])
                faces.append(face)
        prev = row
# Placa de cintura, hebilla y ribetes
for width, h, z, c in [
    (0.058, 0.041, 0.15, ink),
    (0.048, 0.034, 0.157, gold),
    (0.039, 0.023, 0.161, bronze),
]:
    loft(P, c, [(1.01 - h, width, 0.011, 0, z), (1.01 + h, width, 0.011, 0, z)], 8)
finish("Body")
# Retratos adultos con topología hm08. Posiciones relativas al centro de los ojos.
import json, random

anatomy = json.loads((root / "art/heads.json").read_text())


def shade_vertex(i, strength, tint=(1, 1, 1)):
    colors[i] = tuple(
        min(1, max(0.0001, c * k * strength)) for c, k in zip(colors[i], tint)
    ) + (1.0,)


def gaussian(x, y):
    return math.exp(-x * x - y * y)


def strand(b, points, width, depth, col, segments=7):
    # Mechón de sección lenticular que se afina en la punta.
    prev = []
    for j, p in enumerate(points):
        t = j / (len(points) - 1)
        tangent = Vector(points[min(j + 1, len(points) - 1)]) - Vector(
            points[max(j - 1, 0)]
        )
        axis = tangent.cross(Vector((0, 0, 1))).normalized()
        depthAxis = axis.cross(tangent).normalized()
        row = []
        for k in range(segments):
            a = 2 * pi * k / segments
            q = (
                Vector(p)
                + width * cos(a) * axis * (1 - t**3 * 0.99)
                + depth * sin(a) * depthAxis * (1 - t**2 * 0.99)
            )
            i = v(q, col, b)
            shade_vertex(i, (0.78 + 0.22 * sin(3 * a)) * (1 - 0.45 * t))
            row.append(i)
        if prev:
            bridge(prev, row)
        prev = row


for style, head in enumerate(anatomy["heads"]):
    rng = random.Random(782 + style)
    y0 = 1.668
    z0 = 0.065
    faceColor = ["dca07d", "d2a283", "955835", "c28a6c", "e4aa8d", "af7553"][style]
    hairColor = ["251d21", "635c57", "241813", "191c22", "492421", "1e1715"][style]
    iris = ["463426", "6e573a", "33221a", "364848", "452820", "56412b"][style]
    off = len(verts)
    for x, y, z in head:
        ax = abs(x)
        # Sombra de los párpados, pómulos, nariz, labios y barba corta.
        mouth = (
            gaussian((x / 0.022) ** 2, (y - head[464][1]) / 0.0068) if z > 0.016 else 0
        )
        line = (
            gaussian(x / 0.020, (y - head[464][1] + 0.0008) / 0.0015)
            if z > 0.021
            else 0
        )
        socket = gaussian((ax - 0.0325) / 0.022, y / 0.012)
        cheek = gaussian((ax - 0.044) / 0.025, (y + 0.025) / 0.019)
        beard = 0
        if style in (2, 5) and y < -0.034 and z > -0.04:
            beard = min(1, max(0, (-y - 0.081 + ax * 0.66) * 75)) * (
                0.33 if style == 2 else 0.65
            )
        i = v((x, y + y0, z + z0), faceColor, H)
        shade_vertex(
            i,
            (0.93 + 0.08 * rng.random())
            * (1 - 0.36 * socket - 0.29 * mouth - 0.46 * line - beard)
            * (1 - 0.32 * gaussian(x / 0.017, (y + 0.044) / 0.004)),
            (1, 0.99 - 0.19 * cheek - 0.57 * mouth, 0.97 - 0.11 * cheek - 0.25 * mouth),
        )
    faces.extend(tuple(off + j for j in f) for f in anatomy["faces"])
    for side in (-1, 1):
        # La abertura del párpado delimita el globo ocular.
        x = side * 0.0325
        oval(H, "c0b6a7", x, y0, z0 + 0.002, 0.016, 0.0145, 0.0155, 16)
        oval(H, "191716", x, y0, z0 + 0.0169, 0.0064, 0.0064, 0.0015, 14)
        oval(H, iris, x, y0, z0 + 0.01765, 0.0057, 0.0057, 0.0014, 14)
        oval(H, "0d0d0d", x, y0, z0 + 0.0184, 0.0029, 0.003, 0.0012, 12)
        oval(
            H,
            "faf9ec",
            x - 0.0016,
            y0 + 0.002,
            z0 + 0.0196,
            0.00085,
            0.00085,
            0.00035,
            7,
        )
        points = []
        for j in range(9):
            u = 0.014 + 0.005 * j
            y = (
                0.014
                + 0.007 * sin(j * 0.33)
                + [0, -0.002, 0.001, 0, 0.001, -0.001][style]
            )
            depth = max(
                (c for a, b, c in head if abs(a - u) < 0.005 and abs(b - y) < 0.006),
                default=0.014,
            )
            points.append((side * u, y + y0, z0 + depth + 0.0032))
        cord(
            H,
            hairColor,
            points,
            [0.001, 0.003, 0.0033, 0.0031, 0.0029, 0.0024, 0.002, 0.001, 0.0004],
            6,
            0.82,
        )
        if style in (0, 4):
            cord(
                H,
                "b38d53",
                [
                    (side * 0.081, 1.628, 0.014),
                    (side * 0.083, 1.608, 0.014),
                    (side * 0.081, 1.594, 0.014),
                ],
                [0.001, 0.002, 0.0005],
                6,
            )
    # Cabello peinado sobre la superficie del cráneo.
    thick = [0.009, 0.012, 0.005, 0.006, 0.013, 0.005][style]

    def scalp(a, t, extra=0):
        c = cos(a)
        u = sin(a)
        stop = 1.16 + 0.58 * (1 - c) + 0.098 * sin(3 * a) * c
        theta = t * stop
        rad = sin(theta)
        return Vector(
            (
                (0.085 + thick + extra) * rad * u,
                1.673 + (0.125 + thick + extra) * cos(theta),
                -0.008 + (0.105 + thick + extra) * rad * c,
            )
        )

    for j in range(15):
        row = []
        for k in range(60):
            a = k * pi / 30
            i = v(scalp(a, 0.001 + j / 14), hairColor, H)
            shade_vertex(i, 0.72 + 0.36 * rng.random())
            row.append(i)
        if j:
            bridge(row, prev)
        prev = row
    for j in range(76):
        a = j * pi / 38
        extra = 0.001 + 0.005 * rng.random()
        length = 0.96 + 0.17 * rng.random()
        points = [
            scalp(a + 0.35 * (1 - t), t * length, extra)
            for t in [0.08, 0.23, 0.45, 0.625, 0.77, 0.91, 1]
        ]
        if style == 1:
            points = [
                p
                + Vector(
                    (0.019 * (1 - t / 6), 0.026 * (1 - t / 6), -0.03 * (1 - t / 6))
                )
                for t, p in enumerate(points)
            ]
        if style == 4 and cos(a) < 0.63:
            points.extend(
                [
                    Vector((0.099 * sin(a), 1.521, -0.052 + 0.115 * cos(a))),
                    Vector(
                        (
                            0.133 * sin(a),
                            1.29 + rng.random() * 0.14,
                            -0.13 + 0.111 * cos(a),
                        )
                    ),
                ]
            )
        if style in (0, 4) and 0.48 < cos(a) < 0.76:
            points.append(Vector((0.099 * sin(a), 1.5 + 0.102 * rng.random(), 0.039)))
        strand(H, points, 0.006 + 0.004 * rng.random(), 0.005, hairColor, 5)
    if style in (0, 1, 4):
        for i in range(21):
            a = (i - 10) * 0.087
            hang = 0.016 + rng.random() * 0.033
            points = [
                scalp(a - 0.45, 0.33, 0.009),
                scalp(a - 0.28, 0.61, 0.012),
                scalp(a, 0.78, 0.012),
                scalp(a + 0.29, 0.94, 0.013),
                scalp(a + 0.54, 1, 0.011) + Vector((0.004, -hang, 0.003)),
            ]
            strand(H, points, 0.005, 0.003, hairColor, 5)
    if style in (0, 5):
        for i in range(19):
            a = i * 2 * pi / 19
            points = [
                (0, 1.773, -0.064),
                (0.024 * cos(a), 1.782 + 0.02 * sin(a), -0.113),
                (0.041 * cos(a), 1.79 + 0.03 * sin(a), -0.156),
            ]
            if style == 0:
                points += [
                    (0.045 * cos(a), 1.639, -0.18 + 0.026 * sin(a)),
                    (
                        0.035 * cos(a),
                        1.39 + 0.09 * rng.random(),
                        -0.243 + 0.043 * sin(a),
                    ),
                ]
            else:
                points += [
                    (0.03 * cos(a), 1.747, -0.13 + 0.023 * sin(a)),
                    (0, 1.751, -0.096),
                ]
            strand("Pony", points, 0.015, 0.014, hairColor)
    if style == 3:
        for j in range(18):
            t = j / 17
            row = []
            for k in range(30):
                a = 0.71 + (2 * pi - 1.42) * k / 29
                x = (0.135 - 0.019 * sin(t * pi)) * sin(a)
                z = -0.022 + 0.161 * cos(a)
                y = 1.422 + t * 0.409
                if t > 0.78:
                    q = max(0.01, 1 - ((t - 0.78) / 0.222) ** 2) ** 0.5
                    x *= q
                    z = z * q + (1 - q) * 0.064
                row.append(v((x, y, z), steel if k in (0, 29) else shade, H))
            if j:
                for k in range(29):
                    faces.append((prev[k], prev[k + 1], row[k + 1], row[k]))
            prev = row
    if style == 1:
        loft(
            H,
            ink,
            [
                (1.53, 0.055, 0.064, 0, 0.024),
                (1.576, 0.076, 0.092, 0, 0.024),
                (1.611, 0.083, 0.102, 0, 0.019),
                (1.637, 0.087, 0.101, 0, 0.018),
            ],
            24,
        )
    if style in (2, 5):
        for side, k in [(-1, "R"), (1, "L")]:
            for j in range(2):
                y = 1.265 + j * 0.052
                loft(
                    "Upper" + k,
                    [shade, navy][j],
                    [
                        (y, 0.099, 0.1, side * 0.243, 0),
                        (y + 0.043, 0.101, 0.103, side * 0.243, 0),
                        (y + 0.125, 0.05, 0.069, side * 0.229, 0),
                    ],
                    18,
                )
    finish("Style" + str(style))
# Animación en ejes del juego. Cada rotación se expresa en la base de reposo del hueso.
basis = {b.name: b.matrix_local.to_quaternion() for b in arm.bones}
conv = Quaternion((1, 0, 0), pi / 2)


def rotate(b, x=0, y=0, z=0, order="YXZ"):
    q = (
        conv
        @ Euler(tuple(map(radians, (x, y, z))), order).to_quaternion()
        @ conv.inverted()
    )
    pb = obj.pose.bones[b]
    pb.rotation_quaternion = basis[b].inverted() @ q @ basis[b]


def pulse(t, a, b, c):
    f = max(0, min(1, (t - a) / (b - a), (c - t) / (c - b)))
    return f * f * (3 - 2 * f)


def clamp(x):
    return min(1, max(-1, x))


def pose(name, t):
    theta = t * 2 * pi
    stride = sin(theta)
    wave = cos(theta)
    sprint = name in ("sprint", "waterRun")
    loc = name in ["run", "sprint", "climb", "waterRun"]
    kick = name in ("strike3", "strike6", "strike7")
    arm_side = -1 if name in ("strike1", "strike4", "strike6") else 1
    attack = name.startswith("strike")
    strike = pulse(t, 0.16, 0.46, 0.91)
    wind = pulse(t, 0, 0.21, 0.47)
    if kick:
        # Recoger, extender, mantener el contacto y volver a la guardia.
        strike = min(1, pulse(t, 0.19, 0.49, 0.97) * 1.16)
        wind = pulse(t, 0, 0.235, 0.43) + 0.68 * pulse(t, 0.57, 0.78, 1)
    forward = 0
    drop = 0.013
    side = 0.008 * stride
    yaw = 4
    pitch = 4
    lean = 0
    twist = -6
    if loc:
        pitch = 41 if sprint else (16 if name == "climb" else 22)
        twist = 10 * stride
        yaw = -6 * stride
        lean = 4 * stride
        drop = 0.028 + 0.052 * wave**2
        side = 0.022 * wave
        if name == "waterRun":
            pitch = 31 + 4 * wave**2
            lean = 9 * stride
            side = 0.063 * stride
            drop = 0.068 + 0.039 * wave**2
    elif name == "bound":
        pitch = 26 + 32 * sin(pi * t)
        twist = 14 * wave
        lean = 9 * stride
        drop = 0.08
    elif attack:
        a = arm_side
        pitch = 9 + strike * (9 if not kick else -18) - 5 * wind
        twist = a * (28 * wind - 20 * strike)
        yaw = a * (12 * wind - (38 if kick else 12) * strike)
        drop = 0.063 + 0.052 * wind - 0.036 * strike
        side = a * (-0.036 * wind + 0.042 * strike)
        forward = 0.084 * strike - 0.037 * wind
        if kick:
            lean = a * 29 * strike
            side = -a * (0.08 * strike + 0.053 * wind)
            if name == "strike7":
                drop += 0.137 * strike
                pitch += 22 * strike
                yaw -= a * 24 * strike
        if name == "strike4":
            drop += 0.105 * strike
            twist -= 15 * strike
            pitch += 9 * strike
        if name == "strike5":
            drop += 0.13 * wind
            pitch -= 16 * strike
        if name == "strike6":
            pitch += 23 * strike
            lean = -24 * strike
    elif name == "charge":
        pitch = 14 + 3 * wave
        drop = 0.146 + 0.018 * wave
        twist = 0
        yaw = 0
    elif name == "cast":
        out = pulse(t, 0.405, 0.605, 1)
        pitch = 6 + 23 * out
        drop = 0.097 - 0.04 * out
        forward = 0.08 * out
        twist = -6 * wind
    elif name == "throw":
        pitch = 10 + 21 * strike
        twist = 39 * strike - 46 * wind
        drop = 0.076
        forward = 0.095 * strike
    elif name == "hurt":
        hit = pulse(t, 0, 0.25, 1)
        pitch = 6 - 33 * hit
        twist = 25 * hit
        drop = 0.04 + 0.06 * hit
        forward = -0.08 * hit
    elif name == "dash":
        pitch = 61
        drop = 0.246
        forward = 0.1
    elif name == "air":
        pitch = 23 + 4 * stride
        drop = 0.07
    elif name == "land":
        drop = 0.016 + 0.224 * pulse(t, 0, 0.25, 1)
        pitch = 7 + 37 * pulse(t, 0, 0.25, 1)
    elif name in ("guard", "block"):
        pitch = 14
        twist = -18
        drop = 0.082 + 0.009 * wave
    else:
        drop = 0.022 + 0.009 * wave
        pitch = 3 + 1.5 * wave
    rotate(P, 0, yaw, 0)
    obj.pose.bones[P].location = basis[P].inverted() @ xyz((side, -drop, forward))
    rotate(S, pitch * 0.63, twist * 0.48, lean * 0.5)
    rotate(B, pitch * 0.37, twist * 0.52, lean * 0.5)
    rotate(H, -pitch * 0.76 + 2 * stride, -0.8 * (twist + yaw), -lean * 0.65)
    rotate(
        "Pony",
        (-18 if sprint else 0) + 7 * sin(theta - 0.63) + pitch * 0.2,
        9 * stride,
        0,
    )
    for s, k in [(-1, "R"), (1, "L")]:
        # Piernas: trayectoria del tobillo en el plano sagital y solución analítica a dos segmentos.
        footZ = s * 0.088 - forward
        spread = 5
        toe = 0
        if loc:
            cycle = (t + (0.5 if s < 0 else 0)) % 1
            footZ = 0.316 * cos(cycle * 2 * pi)
            rise = (0.32 if sprint else 0.255) * max(0, -sin(cycle * 2 * pi)) ** 1.2
            if name == "climb":
                rise *= 1.25
            if name == "waterRun":
                spread = 12 + 5 * s * stride
                rise *= 1.14
            toe = 48 * rise / 0.32
        else:
            rise = 0
        if attack or name in ["guard", "block", "charge", "cast", "land"]:
            spread = 14
        if name == "charge":
            footZ = 0
        if kick and s != arm_side and name != "strike6":
            spread = 14 - 10 * strike
            footZ *= 1 - 0.64 * strike
        down = 0.816 - drop - rise
        bend = acos(clamp(sqrt(down**2 + footZ**2) / 0.816))
        thigh = -math.degrees(atan2(footZ, down) + bend)
        shin = math.degrees(2 * bend)
        if name == "air":
            thigh, shin = (-89 + 6 * stride, 109) if s == 1 else (6, 68 + 6 * wave)
            toe = 30
        if name == "dash":
            thigh, shin = (-87, 99) if s == 1 else (39, 12)
        if name == "bound":
            thigh = -48 + s * 59 * cos(pi * t)
            shin = 62 - s * 40 * cos(pi * t)
            toe = 37
            spread = 14
        if name == "strike6" and s == 1:
            thigh, shin = -51, 98
        if kick and s == arm_side:
            high = name == "strike3"
            angle = -121 if high else (-86 if name == "strike6" else -66)
            thigh = thigh * (1 - strike) + angle * strike - 74 * wind
            shin = shin * (1 - strike) + 94 * wind + 8 * strike
            toe = -43 * strike
            spread = 8 + 24 * wind
            # Orientar la pierna ya extendida hacia el rival desde la cadera.
            sweep = s * (42 * wind - 8 * strike)
            rotate("Thigh" + k, thigh, sweep - yaw, s * spread, "ZXY")
        else:
            rotate(
                "Thigh" + k, thigh, -yaw * 0.86, s * spread, "ZXY" if kick else "YXZ"
            )
        rotate("Shin" + k, shin)
        rotate("Foot" + k, toe - thigh - shin, 0, -s * spread * 0.72)
        # Hombros, codos y muñecas
        upper = -9 + 3 * s * stride
        elbow = -19
        out = 12
        inward = 0
        wrist = 0
        if loc:
            upper = 25 + s * 6 * stride if sprint else -24 + s * 54 * wave
            elbow = -13 if sprint else -68 + s * 22 * wave
            out = 17 if sprint else 9
            if name == "climb":
                upper = -98 + 59 * s * wave
                elbow = -32
                out = 22
            if name == "waterRun":
                upper = 14 + 10 * s * wave
                out = 39 + 9 * s * stride
        elif name == "bound":
            upper = 16 - (90 + 58 * s) * t**2
            elbow = -18 - 25 * t
            out = 26 + 36 * sin(pi * t)
        elif name == "block":
            upper, elbow, inward, out = -58, -122, 26, 6
        elif name in ["guard", "throw"] or attack:
            upper = -32
            elbow = -113
            inward = 21
            out = 8
            if attack and not kick and s == arm_side:
                upper = -29 + 33 * wind - 80 * strike
                elbow = -108 + 104 * strike
                inward = 21 - 21 * strike
                out = 10 - 8 * strike
                if name == "strike4":
                    upper += 18 * strike
                    elbow -= 24 * strike
                    out += 33 * wind
                if name == "strike5":
                    upper += 25 * strike
                    elbow -= 53 * strike
                    inward -= 10 * strike
            if kick:
                upper += arm_side * s * 64 * strike
                out += 41 * strike
                elbow += 76 * strike
            if name == "throw" and s == -1:
                upper = -34 - 142 * wind - 93 * strike
                elbow = -107 + 98 * strike
                out += 31 * wind
        elif name in ["charge", "cast"]:
            openhand = pulse(t, 0.409, 0.591, 1) if name == "cast" else 0
            upper = -58 - 53 * openhand
            elbow = -107 + 99 * openhand
            out = 20 - 16 * openhand
            inward = 47 - 43 * openhand
            wrist = 19
        elif name == "dash":
            upper = 12
            out = 24
            elbow = -11
        elif name == "land":
            upper = -40
            out = 28
            elbow = -14
        elif name == "air":
            upper = 9 + 28 * s
            out = 63 + 6 * wave
            elbow = -30
        elif name == "hurt":
            upper += 18 * hit
            out += 34 * hit
            elbow -= 27 * hit
        rotate(
            "Upper" + k,
            upper,
            -0.77 * (yaw + twist) if attack or name == "throw" else 0,
            s * out,
        )
        rotate("Fore" + k, elbow, 0, -s * inward)
        rotate("Hand" + k, wrist)
        rotate(
            "Coat" + k,
            min(55, pitch * 0.9 + max(0, thigh) * 0.7) + 6 * sin(theta + s * 0.4),
            s * 9,
            s * 4,
        )
        for j in range(3):
            flap = sin(theta - j * 0.84 + s * 0.55)
            angle = (27 if loc or name in ("dash", "bound") else -17) - pitch
            rotate(
                "Silk" + k + str(j),
                (angle if j == 0 else -4) + flap * 8,
                5.5 * cos(theta - j * 0.6 + s * 0.5),
                s * 4,
            )


obj.animation_data_create()
lengths = {
    "idle": 60,
    "guard": 36,
    "run": 18,
    "sprint": 14,
    "climb": 20,
    "bound": 23,
    "waterRun": 15,
    "air": 24,
    "land": 8,
    "dash": 6,
    "charge": 30,
    "strike1": 10,
    "strike2": 10,
    "strike3": 20,
    "strike7": 19,
    "strike4": 9,
    "strike5": 11,
    "strike6": 20,
    "block": 30,
    "cast": 20,
    "throw": 10,
    "hurt": 8,
}
for name, duration in lengths.items():
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    obj.animation_data.action = act
    for f in range(duration + 1):
        pose(name, f / duration)
        for b in obj.pose.bones:
            b.keyframe_insert("rotation_quaternion", frame=f + 1)
            if b.name == P:
                b.keyframe_insert("location", frame=f + 1)
    for fc in act.fcurves:
        for pt in fc.keyframe_points:
            pt.interpolation = "LINEAR"
obj.animation_data.action = bpy.data.actions["idle"]
sc.frame_set(1)
for ob in sc.objects:
    ob.select_set(True)
    if ob.name.startswith("Style") and ob.name != "Style0":
        ob.hide_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art" / "Kasumi.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "public/models/kasumi.glb"),
    export_format="GLB",
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_frame_range=False,
    export_optimize_animation_size=True,
    export_vertex_color="ACTIVE",
    export_yup=True,
    export_cameras=False,
    export_lights=False,
)
