"""Exporta la escena editada en Blender sin regenerar su geometría."""
import bpy
from pathlib import Path
root = Path(__file__).resolve().parents[1]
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
