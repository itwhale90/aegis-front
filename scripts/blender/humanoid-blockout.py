"""Build editable volumes, with origins at the shared neutral pivots."""
from pathlib import Path
import runpy
frame = runpy.run_path(str(Path(__file__).with_name("humanoid-frame.py")), init_globals={"base":base})
bpy, Matrix, Vector, rig, root, bones, positions, point, pivot = (
    frame[key] for key in ("bpy","Matrix","Vector","rig","root","bones","positions","point","pivot")
)

def plate(node, size, offset=(0,0,0), tone="ivory", rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = "Panel_" + node.name
    o.parent = node
    transform = Matrix.Translation(point(offset))
    if rotation:
        transform @= rotation.to_matrix().to_4x4()
    o.data.transform(transform @ Matrix.Diagonal((size[0],size[2],size[1],1)))
    bevel = o.modifiers.new("Chamfer","BEVEL")
    bevel.width = min(size)*.16
    mat = bpy.data.materials.get(tone) or bpy.data.materials.new(tone)
    mat.diffuse_color = {"ivory":(.8,.64,.51,1),"steel":(.12,.2,.34,1),"ion":(.1,.76,.9,1)}[tone]
    o.data.materials.append(mat)

for k, parent in frame["skeleton"]["parents"].items():
    if parent and k.startswith(("knee","ankle","elbow","wrist","grip")):
        d = positions[k]-positions[parent]
        span = 11 if k.startswith(("knee","ankle")) else 8
        plate(bones[parent],(span,span,d.length),[v/2 for v in (d.x,d.z,-d.y)],"steel",d.to_track_quat("Y","X"))
plate(bones["waist"],(32,20,22),(0,8,0))
plate(bones["neck"],(16,14,16),(0,7,0))
plate(bones["neck"],(13,3,3),(0,6,8),"ion")
plate(root,(24,13,18),(0,positions["hipL"].z+1,0),"steel")
for side in "LR":
    for key,size in [("shoulder",17),("grip",8),("knee",12),("ankle",11),("booster",14),("jetMount",10)]:
        plate(bones[key+side],(size,size,size))
    plate(bones["nozzle"+side],(6,5,6),tone="ion")
weapon = pivot(rig["weapon"],bones[rig["hand"]],Vector())
axis = point(rig["tip"]).normalized()
length = rig["length"]
plate(weapon,(5,5,length),[v*length/2 for v in (axis.x,axis.z,-axis.y)],"steel",axis.to_track_quat("Y","X"))
bpy.ops.export_scene.gltf(filepath=str(base/"06-production/blockout.glb"),export_format="GLB",export_apply=True,export_yup=True)
