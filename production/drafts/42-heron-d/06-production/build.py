"""D06 | Build the editable SD-02 hierarchy in a fresh Blender scene."""
import bpy,runpy
from pathlib import Path
src=Path(__file__).resolve().parent
base=src.parent
root=base.parents[2]
rig=runpy.run_path(str(root/'scripts/blender/humanoid-frame.py'),init_globals={'base':base})
armor=runpy.run_path(str(src/'armor.py'))
kit=runpy.run_path(str(root/'production/parts/kits/heron-d/build.py'))
for key,value in armor['paint'].items():
    armor['tools']['color'](key,value)
with kit['group']('head'):
    armor['helmet'](rig['bones']['neck'])
for slot in kit['slots']:
    kit['attach'](rig,slot)
spec=rig['rig']
weapon=rig['pivot'](spec['weapon'],rig['bones'][spec['hand']],rig['Vector']())
with kit['group']('rifle'):
    runpy.run_path(str(src/'rifle.py'))['rifle'](weapon)
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.region_3d.view_location=(0,0,52)
        view.region_3d.view_distance=165
        view.shading.color_type='MATERIAL'
        view.overlay.show_extras=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(src/'heron.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(src/'blockout.glb'),export_format='GLB',export_apply=True,export_yup=True,export_extras=True)
# Each file contains only its own geometry and the necessary pivot chain.
for slot in kit['slots']:
    bpy.ops.object.select_all(action='DESELECT')
    for obj in bpy.data.collections['Heron.'+slot].objects:
        while obj:
            obj.select_set(True)
            obj=obj.parent
    bpy.ops.export_scene.gltf(filepath=str(src/(slot+'.glb')),export_format='GLB',
        use_selection=True,export_apply=True,export_yup=True,export_extras=True)
