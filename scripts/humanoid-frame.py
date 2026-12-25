"""Build editable volumes, with origins at the shared neutral pivots."""
import json
import bpy
from mathutils import Vector, Matrix

def read(file):
    return json.loads((base / file).read_text(encoding="utf-8"))

skeleton = read("02-blueprint/skeleton.json")
rig = read("mech.json")["rig"]
bpy.ops.wm.read_factory_settings(use_empty=True)
def point(coords):
    x, y, z = coords
    return Vector((x, -z, y))

def pivot(key, parent, local):
    node = bpy.data.objects.new(key, None)
    bpy.context.scene.collection.objects.link(node)
    node.parent = parent
    node.location = local
    return node

root = pivot("Hull", None, Vector())
positions = {k:point(p) for k,p in skeleton["joints"].items()}
bones = {}
for key, parent in skeleton["parents"].items():
    bones[key] = pivot(key, bones.get(parent,root), positions[key]-positions.get(parent,Vector()))
