"""blender -b art/Kasumi.blend -P art/walk.py. Exportar paseo y trote."""

from pathlib import Path
from math import pi, sin, cos, radians, degrees, hypot, acos, atan2
from mathutils import Vector, Quaternion, Euler
import bpy

root = Path(__file__).resolve().parents[1]
sc = bpy.context.scene
rig = next(o for o in sc.objects if o.type == "ARMATURE")
rig.animation_data_clear()
for action in list(bpy.data.actions):
    bpy.data.actions.remove(action)
for ob in list(sc.objects):
    if ob != rig:
        bpy.data.objects.remove(ob, do_unlink=True)
rig.animation_data_create()
rig.animation_data.action = bpy.data.actions.new("walk")
basis = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
conv = Quaternion((1, 0, 0), pi / 2)


def rot(name, x=0, y=0, z=0):
    q = (
        conv
        @ Euler(tuple(map(radians, (x, y, z))), "YXZ").to_quaternion()
        @ conv.inverted()
    )
    bone = rig.pose.bones[name]
    bone.rotation_quaternion = basis[name].inverted() @ q @ basis[name]
    bone.keyframe_insert("rotation_quaternion", frame=frame)


# Dos pasos por ciclo. El pie en apoyo retrocede a la velocidad del peatón.
for frame in range(1, 27):
    t = (frame - 1) / 25
    a = 2 * pi * t
    drop = 0.019 + 0.055 * cos(a) ** 2
    hip = rig.pose.bones["Pelvis"]
    hip.location = basis["Pelvis"].inverted() @ Vector((0.028 * sin(a), 0, -drop))
    hip.keyframe_insert("location", frame=frame)
    rot("Pelvis", 0, -6 * cos(a), 2 * sin(a))
    rot("Spine", 4, 6 * cos(a), -2 * sin(a))
    rot("Chest", 0, 6 * cos(a), 0)
    rot("Head", -3, -6 * cos(a))
    rot("Pony", 4 * cos(2 * a), 4 * sin(a))
    for side, k in [(-1, "R"), (1, "L")]:
        u = (t + (0.5 if side < 0 else 0)) % 1
        fore = 0.35 - 1.4 * u if u <= 0.5 else -0.35 * cos((u - 0.5) * 2 * pi)
        lift = 0.119 * max(0, -sin(2 * pi * u))
        height = 0.816 - drop - lift
        bend = acos(min(1, hypot(height, fore) / 0.816))
        thigh = -degrees(atan2(fore, height) + bend)
        shin = degrees(2 * bend)
        rot("Thigh" + k, thigh, 5 * cos(a), side * 4)
        rot("Shin" + k, shin)
        rot("Foot" + k, 105 * lift - thigh - shin, 0, -side * 3)
        rot("Upper" + k, side * 21 * cos(a), 0, side * 10)
        rot("Fore" + k, -17 + 7 * side * cos(a))
        rot("Coat" + k, 6 + 0.45 * max(0, thigh), side * 7, side * 3)
        for j in range(3):
            rot("Silk" + k + str(j), 5 * sin(a - j * 0.6), 0, side * 3)
rig.animation_data.action.use_fake_user = True
rig.animation_data.action = bpy.data.actions.new("jog")
# Apoyo de 4 fotogramas por pie a 5.8 m/s, vuelo corto y contrarrotación del tronco.
for frame in range(1, 19):
    t = (frame - 1) / 18
    ang = t * pi * 2
    shift = sin(ang)
    hip = rig.pose.bones["Pelvis"]
    hip.location = basis["Pelvis"].inverted() @ Vector(
        (0.024 * shift, 0, -0.033 - 0.048 * cos(ang * 2 - 1.34))
    )
    hip.keyframe_insert("location", frame=frame)
    rot("Pelvis", 0, -7 * cos(ang), 2 * shift)
    rot("Spine", 9, 7 * cos(ang), -2 * shift)
    rot("Chest", 6, 6 * cos(ang), -1.5 * shift)
    rot("Head", -12 + 1.4 * sin(2 * ang), -6 * cos(ang))
    rot("Pony", 9 * cos(ang * 2), 5 * shift)
    for side, k in [(-1, "R"), (1, "L")]:
        u = (t + (0.5 if side < 0 else 0)) % 1
        phase = 2 * pi * u
        swing = cos(phase)
        thigh = -17 - 39 * cos(phase + 0.42)
        shin = 22 + 74 * max(0, -sin(phase + 0.24)) ** 1.4 + 15 * max(0, swing)
        rot("Thigh" + k, thigh, 6 * cos(ang), side * 3)
        rot("Shin" + k, shin)
        rot("Foot" + k, -thigh - shin + 30 * max(0, -sin(phase)), 0, -side * 2)
        rot("Upper" + k, -9 + 41 * cos(phase + 0.3), 0, side * 10)
        rot("Fore" + k, -70 + 13 * swing, 0, -side * 6)
        rot("Coat" + k, 19 + 15 * max(0, -swing), side * 7, side * 4)
        for j in range(3):
            rot("Silk" + k + str(j), 11 * sin(ang - j * 0.6), 0, side * 4)
rig.animation_data.action.use_fake_user = True
rig.animation_data.action = bpy.data.actions["walk"]

sc.frame_start = 1
sc.frame_end = 26
sc.frame_set(1)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art/Paseo.blend"), compress=True)
bpy.ops.export_scene.gltf(
    filepath=str(root / "public/models/paseo.glb"),
    export_format="GLB",
    export_animations=True,
    export_frame_range=False,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_yup=True,
)
