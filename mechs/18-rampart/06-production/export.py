"""Export the neutral R21 geometry. The Node exporter bakes all motion."""
from pathlib import Path
import bpy

source = Path(__file__).resolve().with_name("rampart.blend")
if not bpy.data.filepath or Path(bpy.data.filepath).resolve() != source:
    raise ValueError("Load the R21 rampart.blend source before export")
bpy.ops.export_scene.gltf(filepath=str(source.with_name("blockout.glb")),
                          export_format="GLB", export_apply=True,
                          export_yup=True, export_animations=False)
