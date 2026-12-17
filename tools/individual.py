"""Blender 4.3.2. Conserva el esqueleto original, los clips y la paleta de cada GLB."""

from pathlib import Path
import bpy
import json, struct

base = Path(__file__).resolve().parents[1] / "art"
for idx, name in enumerate(["Kasumi", "Rei", "Akio", "Sora", "Yume", "Ren"]):
    stem = base / "personajes" / name / name
    bpy.ops.wm.open_mainfile(filepath=str(base / "Kasumi.blend"))
    bpy.context.preferences.filepaths.save_version = 0
    for obj in list(bpy.context.scene.objects):
        if obj.name.startswith("Style") and obj.name != "Style" + str(idx):
            bpy.data.objects.remove(obj, do_unlink=True)
        else:
            obj.hide_set(False)
    # Las posiciones y los colores de vértice se leen del archivo de distribución.
    data = stem.with_suffix(".glb").read_bytes()
    end = 20 + struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:end])
    sx, sy, sz = next(n["scale"] for n in doc["nodes"] if "scale" in n)
    root = bpy.data.objects.new(name + " · escala", None)
    bpy.context.scene.collection.objects.link(root)
    arm = bpy.data.objects["Kasumi"]
    arm.parent = root
    root.scale = (sx, sz, sy)
    arm.name = name
    mesh = bpy.data.objects["Body"].data
    acc = doc["accessors"][doc["meshes"][0]["primitives"][0]["attributes"]["COLOR_0"]]
    buf = doc["bufferViews"][acc["bufferView"]]
    start = end + 8 + buf.get("byteOffset", 0) + acc.get("byteOffset", 0)
    assert acc["componentType"] == 5126
    rgb = [
        struct.unpack_from("<3f", data, start + i * buf.get("byteStride", 12))
        for i in range(acc["count"])
    ]
    # Conservar el orden de los colores de la malla original.
    original = mesh.color_attributes["Color"].data
    print(name, len(original), len(rgb), acc["type"], flush=True)
    if len(original) == len(rgb):
        for i, c in enumerate(rgb):
            original[i].color = (*c, 1)
    else:
        raise RuntimeError("El orden de vértices del cuerpo cambió")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.shading.color_type = "VERTEX"
                area.spaces.active.overlay.show_overlays = False
                area.spaces.active.region_3d.view_distance = 2.8
                area.spaces.active.region_3d.view_location = (0, 0, 0.91)
    bpy.ops.wm.save_as_mainfile(filepath=str(stem.with_suffix(".blend")), compress=True)
