"""Módulos originales de la aldea. Se construyen desde village.py."""

cedar = "ad6643"
sand = "deb07a"
jade = "226466"
glass = "8ecada"


def plant(x, y, z, s=1):
    loft(x, y, z, 0.49 * s, 0.46 * s, 0.49 * s, "ad5040", 1.32, 9)
    loft(x, y + 0.4 * s, z, 0.7 * s, 0.12 * s, 0.7 * s, ivory, n=9)
    for j in range(8):
        a = j * pi / 4
        loft(
            x + 0.18 * s * cos(a),
            y + 0.52 * s,
            z + 0.18 * s * sin(a),
            0.24 * s,
            (0.52 + 0.48 * (j % 3)) * s,
            0.21 * s,
            ["58914a", "387754", "96be67"][j % 3],
            0.08,
            5,
            a,
        )


def bowl(x, y, z, s):
    for h, w, t, c in [
        (0, 0.2, 1.9, ivory),
        (0.13, 0.39, 1, red),
        (0.15, 0.35, 1, gold),
    ]:
        loft(x, y + h * s, z, s * w, 0.025 * s if h else 0.14 * s, w * s, c, t, 12)
    for j in range(2):
        loft(
            x,
            y + 0.18 * s,
            z + 0.04 * s * j,
            0.47 * s,
            0.014 * s,
            0.013 * s,
            wood,
            a=0.3,
        )


def cabinet(x, z, y, w, d, h):
    loft(x, y, z, w, h, d, wood)
    loft(x, y + 0.13, z + d / 2, w - 0.15, h - 0.22, 0.04, cedar)
    for j in [-1, 0, 1]:
        loft(x + j * w * 0.33, y + 0.16, z + d / 2 + 0.03, 0.05, h - 0.28, 0.05, sand)
    loft(x, y + h, z, w + 0.18, 0.1, d + 0.14, sand)
    solid(x, z, w, h + 0.1, d, y)


# Los locales se separan del exterior para que la cámara no atraviese la fachada.
for k, name in enumerate(["Fideos", "Armería", "Academia", "Clínica"]):
    x = -30 + k * 20
    y = -10
    accent = [red, tile, wood, mint][k]
    for u, v, w, h, d, c, b in [
        (0, 0, 13, 0.36, 12, ink, -0.36),
        (0, 0, 13, 0.35, 12, ivory, 5.6),
        (-6.25, 0, 0.5, 5.6, 12, ivory, 0),
        (6.25, 0, 0.5, 5.6, 12, ivory, 0),
        (0, -5.75, 12, 5.6, 0.5, ivory, 0),
        (0, 5.75, 12, 5.6, 0.5, ivory, 0),
    ]:
        loft(x + u, y + b, v, w, h, d, c)
        solid(x + u, v, w, h, d, y + b)
    # Separación de la cámara respecto del relieve de puertas y ventanas.
    solid(x, 5.32, 12, 5.6, 0.54, y)
    solid(x, -5.25, 12, 5.6, 0.54, y)
    for side in [-1, 1]:
        solid(x + 5.93 * side, 0, 0.38, 5.6, 11, y)
    # Los paneles cortos evitan recortes en el renderizador sin WebGL.
    for j in range(-5, 6):
        loft(x, y + 5.52, j, 12, 0.08, 1, ivory)
        for side in [-1, 1]:
            loft(x + 5.97 * side, y + 3.76, j, 0.11, 1.81, 1, ivory)
    for j in range(22):
        for i in range(4):
            loft(
                x - 4.5 + i * 3,
                y,
                -5.25 + j * 0.5,
                2.99,
                0.024,
                0.49,
                ["dcc3a0", "d3b690", "e2c099"][(i + j) % 3] if k < 3 else "c0dcdf",
            )
    for sign in [-1, 1]:
        for j in range(-2, 3):
            z = j * 2
            loft(x + 5.95 * sign, y + 1.12, z, 0.16, 2.66, 1.95, accent)
            loft(x + 5.84 * sign, y + 1.22, z, 0.1, 2.44, 1.76, glass)
            for f in [-0.44, 0.44]:
                loft(x + 5.76 * sign, y + 1.2, z + f, 0.07, 2.5, 0.07, ivory)
            loft(x + 5.78 * sign, y + 2.5, z, 0.09, 0.08, 1.78, ivory)
            loft(x + 5.89 * sign, y, z, 0.25, 1.1, 2, accent)
        for j in [-4, 0, 4]:
            loft(x, y + 5.15, j, 12, 0.45, 0.29, accent)
            u = x + sign * 3
            loft(u, y + 3.94, j, 0.055, 1.27, 0.055, ink)
            for h, r, l, c in [
                (3.57, 0.7, 0.57, "ffcf73"),
                (3.49, 0.49, 0.09, ink),
                (4.12, 0.49, 0.09, ink),
            ]:
                loft(u, y + h, j, r, l, r, c, n=12)
        plant(x + sign * 5.23, y, 4.59)
        loft(x + sign * 3, y, 5.42, 5.97, 1.26, 0.16, accent)
    loft(x, y, 5.32, 2.6, 3.23, 0.16, ink)
    for sign in [-1, 1]:
        loft(x + sign * 0.57, y, 5.19, 1.06, 3, 0.15, cedar)
    loft(x, y, 4.45, 2.7, 0.04, 1.4, accent)
    loft(x, y, -5.45, 12, 1.16, 0.2, accent)
    for j in range(-3, 4):
        loft(x + j * 1.9, y, -5.34, 0.12, 5.6, 0.15, accent)
    if k == 0:
        cabinet(x, -2, y, 8, 0.9, 1)
        for j in range(-2, 3):
            u = x + j * 1.55
            bowl(u, y + 1.1, -2, 1.4)
            loft(u, y, -0.9, 0.2, 0.58, 0.2, ink, n=8)
            loft(u, y + 0.55, -0.9, 0.69, 0.19, 0.69, red, n=12)
            solid(u, -0.9, 0.63, 0.74, 0.63, y)
            loft(u, y + 3.2, -2, 1.49, 1.26, 0.09, red)
            loft(u, y + 3.52, -1.94, 0.64, 0.35, 0.09, ivory, 1.36)
            for t in [-1, 0, 1]:
                loft(u + t * 0.15, y + 3.99, -1.94, 0.04, 0.28, 0.04, gold)
        for j in range(3):
            loft(x, y + 0.65 + j * 1.08, -5, 9, 0.11, 0.72, wood)
            for i in range(15):
                loft(
                    x - 4 + i * 0.57,
                    y + 0.76 + j * 1.08,
                    -5,
                    0.29,
                    0.5,
                    0.29,
                    [jade, red, sand][i % 3],
                    0.67,
                    8,
                )
    if k == 1:
        cabinet(x, -2, y, 7, 0.9, 0.94)
        loft(x, y + 1.1, -5.12, 9, 3.28, 0.32, ink)
        for j in range(9):
            u = x - 3.6 + j * 0.9
            loft(u, y + 1.36, -4.8, 0.14, 0.79, 0.14, red)
            loft(u, y + 2.1, -4.8, 0.57, 0.08, 0.23, gold)
            loft(u, y + 2.18, -4.8, 0.24, 1.55, 0.12, "d3efff", 0.12)
            loft(u - 0.05, y + 2.18, -4.72, 0.035, 1.22, 0.02, ivory)
        for j in range(6):
            loft(x + j - 2.5, y + 1.05, -2, 0.16, 0.68, 0.16, ink)
            loft(x + j - 2.5, y + 1.73, -2, 0.42, 0.56, 0.25, "b0d1db", 0.03)
    if k == 2:
        loft(x, y + 1.12, -5.2, 8.8, 3, 0.31, wood)
        loft(x, y + 1.26, -5, 8.52, 2.75, 0.14, jade)
        for j in range(4):
            for u in [-1, 1]:
                loft(
                    x + u * 2.35,
                    y + 1.7 + j * 0.54,
                    -4.91,
                    1.4 + j * 0.48,
                    0.055,
                    0.05,
                    ivory,
                )
        for s in [-1, 1]:
            for z in [-1.7, 1.55]:
                cabinet(x + s * 3.66, z, y, 2.85, 0.89, 0.83)
                for j in [-0.6, 0.6]:
                    loft(
                        x + s * 3.66 + j, y + 0.93, z, 0.7, 0.05, 0.43, ivory, a=j * 0.2
                    )
        loft(x, y, -1, 3, 0.05, 6, "b8a87a")
        for s in [-1, 1]:
            loft(x + s * 1.43, y + 0.05, -1, 0.1, 0.01, 6, jade)
    if k == 3:
        cabinet(x, -2.6, y, 4.5, 0.87, 1)
        for s in [-1, 1]:
            for z in [0, 3]:
                u = x + s * 4.02
                loft(u, y, z, 2.86, 0.58, 1.46, mint)
                loft(u, y + 0.58, z, 2.94, 0.22, 1.55, ivory)
                loft(u + s, y + 0.8, z, 0.61, 0.19, 1.08, "ffffff", 0.84)
                loft(u - s * 0.42, y + 0.8, z, 1.95, 0.08, 1.53, glass)
                solid(u, z, 2.94, 0.88, 1.55, y)
        for w, h in [(2, 0.59), (0.59, 2)]:
            loft(x, y + 2.8 - h / 2, -5, w, h, 0.3, mint)
    finish("Local" + str(k) + "_" + name)

# Terrazas, parterres y toldos de las calles comerciales
for s in [-1, 1]:
    for z in [9, 27, 45]:
        for side in [-1, 1]:
            u = s * 5.33
            v = z + side * 3.58
            plant(u - s * 0.86, 0, v, 0.95)
            solid(u - s * 0.86, v, 0.58, 0.58, 0.58)
        for h in [3.23]:
            loft(s * 4.66, h, z, 1.21, 0.15, 7.4, wood)
            for j in range(-12, 13):
                loft(s * 4.16, h, z + j * 0.29, 0.06, 0.87, 0.06, ink)
            loft(s * 4.16, h + 0.87, z, 0.1, 0.12, 7.3, cedar)
            for j in [-2.66, 2.66]:
                loft(s * 4.02, h + 0.66, z + j, 0.36, 0.27, 1.22, red)
                for i in range(-3, 4):
                    loft(
                        s * 4.02,
                        h + 0.93,
                        z + j + i * 0.16,
                        0.25,
                        0.32,
                        0.23,
                        ["68933a", "4f7e54"][i % 2],
                        0.45,
                        6,
                    )
        finish("Galería")
    for z in [-18, 0, 18, 36]:
        for t in [-1, 1]:
            x = s * 12.5
            v = z + t * 3.62
            for j in range(4):
                loft(x, 0.48, v + j * 0.14 * t, 3, 0.11, 0.125, cedar)
            for j in range(3):
                loft(x, 0.7 + j * 0.15, v + 0.48 * t, 3, 0.12, 0.12, wood)
            for j in [-1, 1]:
                loft(x + j, 0, v + 0.19 * t, 0.12, 0.51, 0.54, ink)
            solid(x, v + 0.22 * t, 3, 0.6, 0.61)
    finish("Bancos")
for z in [13.9, 24, 30.3]:
    for i in range(-8, 9):
        u = i * 0.56
        h = 5 + 0.014 * i * i
        loft(u, h, z, 0.58, 0.055, 0.045, ink)
        if i % 2:
            continue
        loft(u, h - 0.49, z, 0.42, 0.5, 0.42, red if i % 4 else "ffc252", n=10)
        for dy in [-0.55, -0.06]:
            loft(u, h + dy, z, 0.31, 0.085, 0.31, ink, n=8)
    finish("Verbena")
# Pabellones de guardia en las dos alas del Consejo.
for s in (-1, 1):
    x, z = s * 10, -26
    solid(x, z, 5.2, 7.7, 5.2)
    loft(x, 0, z, 5.2, 7.7, 5.2, ivory)
    for j in range(2):
        y = j * 3.7
        loft(x, y + 0.98, z, 5.31, 1.83, 5.31, tile)
        for a in range(4):
            for k in range(-2, 3):
                u, v = k * 1.19, 2.7
                loft(
                    x + u * cos(a * pi / 2) - v * sin(a * pi / 2),
                    y,
                    z + v * cos(a * pi / 2) + u * sin(a * pi / 2),
                    0.17,
                    3.32,
                    0.17,
                    red,
                )
        loft(x, y + 3.17, z, 6.4, 0.18, 6.4, gold)
        loft(x, y + 3.35, z, 6.4, 0.59, 6.4, ink, 0.77)
    loft(x, 7.72, z, 5.6, 1.48, 5.6, red, 0.28)
    loft(x, 9.2, z, 1.63, 0.2, 1.63, gold)
    solid(x, z, 3, 1.6, 3, 7.7)
    finish("Bastión")
# Galerías de paso entre los barrios. La calle queda libre bajo el tablero.
for s in [-1, 1]:
    x = s * 18
    for z in [-9, 27]:
        loft(x, 5, z, 10.4, 0.34, 2.7, wood)
        solid(x, z, 10.35, 0.34, 2.7, 5)
        for side in [-1, 1]:
            for i in range(-9, 10):
                loft(x + i * 0.53, 5.34, z + 1.29 * side, 0.075, 0.83, 0.08, red)
            for y in [5.51, 6.16]:
                loft(x, y, z + side * 1.29, 10.31, 0.1, 0.16, gold if y > 6 else red)
            for k in range(-4, 5, 2):
                loft(x + k, 4.54, z + side * 1.23, 0.34, 0.49, 0.34, red, n=10)
        finish("Pasarela")
# Huertos de bambú en los caminos exteriores
rng = random.Random(260)
for s in [-1, 1]:
    for z in [-39, -21, -4, 13, 33]:
        x = s * 52
        loft(x, 0, z, 2.5, 0.48, 6.4, wood)
        solid(x, z, 2.5, 0.48, 6.4)
        for j in range(14):
            u = x + rng.uniform(-1, 1)
            v = z + rng.uniform(-3, 3)
            h = rng.uniform(3, 7)
            loft(u, 0.48, v, 0.13, h, 0.13, "5f9450", 0.59, 6)
            for dy in [0.53, 0.76, 0.96]:
                loft(u, dy * h, v, 0.18, 0.084, 0.18, "9aae4b", n=6)
                loft(u, dy * h + 0.07, v, 1.34, 0.51, 0.51, "538849", 0.18, 6, j + dy)
        finish("Bambú")
