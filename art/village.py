"""blender -b -t 4 -P art/village.py (desde la raíz). Un objeto por módulo urbano."""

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


# Pavimento y bancos de circulación
def paving(x, z, y, w, d, c):
    k = len(V)
    for u, v in [(-1, -1), (-1, 1), (1, 1), (1, -1)]:
        V.append((x + u * w * 0.5, -z - v * d * 0.5, y))
        C.append(c)
    F.append((k, k + 1, k + 2, k + 3))


for i in range(-11, 11):
    for j in range(-11, 11):
        paving(i * 8 + 4, j * 8 + 4, -0.01, 8, 8, "82a868")
for x in [-36, -18, 0, 18, 36]:
    for horizontal in [False, True]:
        for i in range(-26, 26):
            mid = 2 * i + 1
            if horizontal and any(abs(mid - j) < 6 for j in [-36, -18, 0, 18, 36]):
                continue
            crossing = any(abs(mid - j) < 6 for j in [-36, -18, 0, 18, 36])

            def lane(u, w, c):
                if horizontal:
                    paving(mid, u, 0.003, 2, w, c)
                else:
                    paving(u, mid, 0.003, w, 2, c)

            if crossing and not horizontal:
                lane(x, 12, "aaa197")
                continue
            lane(x, 7, "a39e96")
            for sign in [-1, 1]:
                for dx, width, c in [
                    (3.54, 0.08, "ffc069"),
                    (3.74, 0.32, "a39e96"),
                    (4, 0.2, ivory),
                    (5.05, 1.9, "c7b49e" if i % 2 else "cbb9a3"),
                ]:
                    lane(x + sign * dx, width, c)
for z in [-28, -8, 8, 28]:
    for i in range(-4, 5):
        paving(i * 0.76, z, 0.015, 0.4, 1.45, "eee1c7")
for z in [-10, 10, 30]:
    for sign in [-1, 1]:
        for j in range(6):
            paving(3.04 * sign, z + j * 0.083, 0.016, 0.43, 0.051, ink)
for i, r in enumerate([15, 14.4, 13.9, 11, 10.6, 7, 6.6, 3]):
    loft(
        0,
        0.02 + i * 0.004,
        0,
        r,
        0.005,
        r,
        [tile, gold, ivory, "bf7657", ivory, tile, gold, red][i],
        n=32,
    )
finish("Plaza del Sol · calles")


# Tiendas con fachadas giratorias
def house(
    x, z, floors, accent, wall, angle=0, name="Residencia", wide=8, deep=8, modern=False
):
    h = floors * 3 + 0.4
    W, D = (deep, wide) if angle % 2 else (wide, deep)
    solid(x, z, W, h, D)
    loft(x, 0, z, W, h, D, wall)
    loft(x, 0, z, W + 0.2, 0.45, D + 0.2, ink)
    for side in range(4):
        a = (angle + side) * pi / 2
        w, d = (deep, wide) if side % 2 else (wide, deep)

        def face(u, y, v, b, l, q, c):
            loft(
                x + u * cos(a) - v * sin(a),
                y,
                z + u * sin(a) + v * cos(a),
                b,
                l,
                q,
                c,
                a=a,
            )

        for j in range(floors):
            y = j * 3
            if modern or j or side:
                face(
                    0,
                    y + 0.87,
                    d / 2,
                    w - 0.8,
                    1.5,
                    0.08,
                    "427291" if modern else "304861",
                )
                face(
                    0,
                    y + 1.98,
                    d / 2 + 0.05,
                    w - 0.8,
                    0.32,
                    0.05,
                    "8fced6" if modern else "6694ab",
                )
                face(0, y + 0.75, d / 2 + 0.08, w - 0.6, 0.12, 0.3, ivory)
                for t in range(1, int(w / 2)):
                    face(
                        -w / 2 + t * 2,
                        y + 0.86,
                        d / 2 + 0.08,
                        0.12,
                        1.53,
                        0.1,
                        ivory if modern else wood,
                    )
            else:
                face(0, 0.04, d / 2, w - 0.55, 2.65, 0.16, ink)
                for t in [-1, 1]:
                    face(
                        t * w * 0.29, 0.64, d / 2 + 0.1, w * 0.29, 1.42, 0.05, "f7b654"
                    )
                    for b in [-1, 0, 1]:
                        face(
                            t * w * 0.29 + b * 0.56,
                            0.63,
                            d / 2 + 0.14,
                            0.07,
                            1.45,
                            0.07,
                            wood,
                        )
                    face(t * 1, 0.05, d / 2 + 0.12, 0.14, 2.3, 0.14, wood)
                for t in range(-4, 5):
                    face(
                        t * w / 10,
                        2.12,
                        d / 2 + 0.64,
                        w / 10 - 0.04,
                        0.62,
                        0.06,
                        accent if t % 3 else ivory,
                    )
                # Divisas de madera y cortinas de los puestos del mercado
                face(0, 3.08, d / 2 + 0.2, 3.4, 0.74, 0.19, wood)
                face(0, 3.11, d / 2 + 0.3, 3.26, 0.63, 0.08, accent)
                for t in [-1, 0, 1]:
                    face(t * 0.69, 3.23, d / 2 + 0.36, 0.42, 0.39, 0.08, ivory)
                    face(t * 0.69, 3.28, d / 2 + 0.42, 0.19, 0.28, 0.05, accent)
                for t in [-1, 1]:
                    face(t * 0.44, 0.15, d / 2 + 0.13, 0.81, 1.88, 0.06, "54332e")
                    face(t * 0.15, 1.04, d / 2 + 0.16, 0.075, 0.3, 0.06, gold)
                face(0, 2.7, d / 2 + 0.4, w, 0.15, 1.06, ink)
                for t in [-1, 1]:
                    lx = (
                        x + t * (w / 2 - 0.62) * cos(a) - 0.52 * sin(a) - d / 2 * sin(a)
                    )
                    lz = z + t * (w / 2 - 0.62) * sin(a) + (0.52 + d / 2) * cos(a)
                    for yy, r, l, c in [
                        (1.45, 0.25, 0.67, ink),
                        (1.54, 0.46, 0.49, "ff633e"),
                        (1.75, 0.47, 0.08, gold),
                    ]:
                        loft(lx, yy, lz, r, l, r, c, n=8)
            face(0, y + 2.88, d / 2, w, 0.16, 0.21, accent)
        for t in [-1, 1]:
            face(t * (w / 2 - 0.18), 0, d / 2, 0.26, h, 0.25, ivory if modern else wood)
    if not modern:
        loft(x, h - 0.43, z, W + 0.92, 0.43, D + 0.92, tile, 0.9)
        loft(x, h - 0.53, z, W + 0.9, 0.12, D + 0.9, accent)
    else:
        loft(x, h - 0.29, z, W + 0.4, 0.3, D + 0.4, accent)
    loft(x, h - 0.02, z, W, 0.04, D, "869396")
    if name == "Hospital":
        loft(x, h + 0.03, z, 6, 0.04, 6, ivory, n=24)
        for w, d in [(1, 4), (4, 1)]:
            loft(x, h + 0.08, z, w, 0.03, d, mint)
            loft(x, h - 1.8 - d * 0.3, z + D / 2 + 0.23, w * 0.6, d * 0.6, 0.24, mint)
    else:
        loft(x + 2, h, z - 2, 2, 1.14, 1.48, "ccd3ca")
        solid(x + 2, z - 2, 2, 1.14, 1.48, h)
        for j in range(4):
            loft(x + 2, h + 0.2 + j * 0.2, z - 1.24, 1.65, 0.085, 0.06, ink)
        if floors >= 3:
            loft(x - 2, h, z + 1, 0.08, 3, 0.08, ink)
            for j in range(3):
                loft(x - 2, h + 2 + j * 0.36, z + 1, 1, 0.06, 0.08, ink)
    if name == "Academia":
        loft(x, h, z + 2, 3.5, 3, 3.5, red)
        loft(x, h + 3, z + 2, 4.2, 0.8, 4.2, tile, 0.68)
        solid(x, z + 2, 3.5, 3.8, 3.5, h)
        loft(x, h + 0.32, z + 3.78, 2.36, 2.36, 0.15, ivory)
        for j in range(12):
            a = j * pi / 6
            loft(x + sin(a), h + 1.42 + cos(a), z + 3.9, 0.13, 0.15, 0.12, wood)
        loft(x, h + 1.43, z + 3.94, 0.74, 0.12, 0.12, ink)
        loft(x - 0.06, h + 1.43, z + 3.94, 0.12, 0.83, 0.12, ink)
        for u in [-3.4, 3.4]:
            loft(x + u, 0.2, z + 4.3, 0.59, 8.8, 0.6, red, n=8)
            solid(x + u, z + 4.3, 0.59, 9, 0.6)
            for y in [0.2, 3, 6, 8.6]:
                loft(x + u, y, z + 4.3, 0.69, 0.24, 0.69, gold, n=8)
    if name in ("Academia", "Hospital"):
        loft(x, 0, z + 4.27, 4.3, 2.84, 0.36, ink)
        for u in [-0.95, 0.95]:
            loft(x + u, 0.1, z + 4.49, 1.8, 2.5, 0.06, "5e95ac" if modern else wood)
        loft(x, 2.84, z + 4.5, 5.2, 0.33, 1.4, mint if modern else tile, 0.92)
    finish(name)


for x in [-45, -27, -9, 9, 27, 45]:
    for z in [-45, -27, -9, 9, 27, 45]:
        if abs(x) == 9 and z == -27:
            continue
        if (x, z) == (-27, -9):
            continue
        if (x, z) == (-9, -9):
            house(x, z, 3, red, ivory, 0, "Academia", 10)
            continue
        if (x, z) == (9, -9):
            house(x, z, 4, mint, "d7e9eb", 0, "Hospital", 10, 8, True)
            continue
        shop = abs(x) == 9 and z > 0
        house(
            x,
            z,
            random.choice([2, 2, 3]) if shop else random.choice([2, 3, 4, 5]),
            random.choice([red, mint, gold, "56548b"]),
            random.choice(["f7d998", "ecb598", "d9dfd2", ivory]),
            3 if x < 0 else 1,
            "Mercado" if shop else "Barrio",
            modern=not shop and random.random() < 0.4,
        )
# Torre del Consejo
for j, (r, h) in enumerate([(7, 7), (5.6, 6), (4.2, 5)]):
    y = [0, 7, 13][j]
    solid(0, -26, 2 * r, h, 0, y)
    for u, w, l, c, t in [
        (0, r, h, red, 1),
        (0.32, r + 0.08, 0.32, gold, 1),
        (1, r + 0.05, h - 2.4, ink, 1),
        (h - 2.4, r + 0.11, 0.5, "6cb3bf", 1),
        (h - 1.5, r + 0.23, 0.37, ivory, 1),
        (h - 1.13, r + 0.67, 0.19, gold, 1),
        (h - 0.94, r + 0.75, 0.94, tile, 0.83),
    ]:
        loft(0, y + u, -26, 2 * w, l, 2 * w, c, t, 24)
    for i in range(24):
        a = i * pi / 12
        loft(-r * sin(a), y, -26 + r * cos(a), 0.37, h - 1, 0.45, red, a=a)
        if i % 3 == 0:
            loft(-r * sin(a), y + 0.56, -26 + r * cos(a), 0.68, h - 2, 0.6, ivory, a=a)
loft(0, 0, -18.94, 4, 3.5, 0.4, wood)
loft(0, 3.5, -18.9, 5, 0.44, 1.9, tile, 0.84)
for i in range(12):
    a = i * pi / 6
    loft(1.35 * sin(a), 8.8 + 1.35 * cos(a), -20, 0.54, 0.51, 0.55, gold)
loft(0, 9.68, -20, 1, 0.98, 0.6, ivory)
for y, r, h, c, t in [
    (18, 8, 2.6, red, 0.35),
    (20.6, 2.9, 0.34, gold, 0.8),
    (20.94, 1, 4, gold, 0.05),
]:
    loft(0, y, -26, r, h, r, c, t, 24)
solid(0, -26, 6, 1, 0, 18)
solid(0, -26, 3, 1.9, 0, 19)
solid(0, -26, 0.55, 4, 0, 20.9)
finish("Consejo · Torre del Sol")
for s in [-1, 1]:
    x = 4 * s
    solid(x, 40, 1, 8, 1)
    for y, r, h, c in [
        (0, 1, 8, red),
        (0, 1.3, 1, ink),
        (5, 1.22, 0.3, gold),
        (7, 1.33, 0.55, wood),
    ]:
        loft(x, y, 40, r, h, r, c)
    loft(s * 5.4, 3, 40, 1, 4, 0.14, red)
for y, w, h, c in [
    (5.5, 11, 0.4, wood),
    (7, 13, 0.7, red),
    (7.7, 14, 0.17, gold),
    (7.87, 14, 0.85, tile),
]:
    loft(0, y, 40, w, h, 2 if y > 7 else 0.9, c, 0.88 if y > 7.8 else 1)
solid(0, 40, 11, 3.2, 1, 5.5)
loft(0, 5.55, 40, 1.6, 2.1, 1.14, gold)
loft(0, 5.7, 40, 1.33, 1.8, 1.2, ink)
finish("Puerta sur")
for i in range(5):
    x = -31 + i * 2
    solid(x, -11, 0.42, 2, 0.42)
    loft(x, 0, -11, 0.42, 2, 0.42, wood, n=8)
    for j, r in enumerate([1.3, 1, 0.7, 0.38]):
        loft(x, 1.48 - r / 2, -10.97 + j * 0.05, r, r, 0.25, [ink, ivory, red, gold][j])
loft(-27, 0, -9, 11, 0.015, 10, "dba567")
finish("Dojo")
# Vegetación en terrazas, faroles y horizonte
for i in range(16):
    a = i * pi / 8
    for j in range(4):
        b = a + j * pi / 32
        x, z = cos(b) * 82, sin(b) * 82
        h = random.uniform(13, 38)
        loft(
            x, -1, z, 19, h, 22, random.choice(["99786a", "987565", "b28c71"]), 0.65, 8
        )
        loft(x, h - 1, z, 13, 3, 15, "4c7d60", 0.78, 8)
        for k in range(4):
            X, Z = x * 0.97 + k * 2 - 4, z * 0.97
            loft(X, 0, Z, 8, random.uniform(8, 18), 9, "386555", 0.12, 7)
    finish("Cordillera")
for x in [-41, -23, -5, 5, 23, 41]:
    for z in [-40, -19, 1, 17, 35]:
        if abs(x) == 5 and z in [-19, 1]:
            continue
        pink = abs(x) == 5 or random.random() < 0.36
        solid(x, z, 0.53, 4, 0.53)
        loft(x, 0, z, 0.55, 4.2, 0.55, wood, 0.59, 7)
        for j in range(6):
            a = j * 2.4
            u, v = x + cos(a) * 1.28, z + sin(a) * 1.28
            y = 3.3 + random.random() * 1.9
            c = random.choice(
                ["f88ca1", "ffb9b6", "ffcfcc"]
                if pink
                else ["759f51", "4c985b", "96b953"]
            )
            loft(u, y, v, 2.3, 1, 2.3, c, 1.42, 7)
            loft(u, y + 1, v, 3.27, 1.1, 3.27, c, 0.5, 7)
        if pink:
            rng = random.Random(200 * x + z)
            for j in range(58):
                u, v = x + rng.uniform(-3.6, 3.6), z + rng.uniform(-3, 3)
                loft(
                    u,
                    0.019,
                    v,
                    0.087,
                    0.009,
                    0.05,
                    rng.choice(["ffc6cb", "fd9bad"]),
                    a=rng.random() * pi,
                )
        finish("Cerezo" if pink else "Jardín")
for s in [-1, 1]:
    for z in [-13, 5, 23, 32]:
        x = s * 4.38
        solid(x, z, 0.21, 4, 0.21)
        loft(x, 0, z, 0.19, 4, 0.19, ink)
        loft(x, 3.8, z, 1.85, 0.1, 0.13, ink)
        loft(x + s * 0.6, 1.18, z, 1, 2.62, 0.07, red if s == 1 else mint)
        loft(x + s * 0.6, 1.45, z, 1.02, 0.16, 0.09, gold)
        loft(x + s * 0.6, 2.87, z, 0.52, 0.53, 0.1, ivory, a=pi / 4)
        loft(x - s * 0.63, 3.1, z, 0.4, 0.66, 0.4, "ffce7d", n=8)
        loft(x - s * 0.63, 3, z, 0.43, 0.11, 0.43, ink)
    finish("Faroles")
import runpy

runpy.run_path(str(root / "art/life.py"), init_globals=globals())

from mathutils import Vector

for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        space = area.spaces.active
        space.shading.color_type = "VERTEX"
        space.region_3d.view_distance = 85
        space.region_3d.view_rotation = Vector((-22, 45, -24)).to_track_quat("-Z", "Y")
        space.region_3d.view_location = (0, 5, 6)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/Aldea.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "public/models/aldea.glb"),
    export_format="GLB",
    export_yup=True,
    export_extras=True,
    export_animations=False,
    export_vertex_color="ACTIVE",
)
