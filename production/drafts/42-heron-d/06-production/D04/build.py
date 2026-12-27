"""D04 | Build the editable SD-02 hierarchy in a fresh Blender scene."""
import bpy,runpy
from pathlib import Path
src=Path(__file__).resolve().parent
base=src.parent.parent
root=base.parents[2]
rig=runpy.run_path(str(root/'scripts/blender/humanoid-frame.py'),init_globals={'base':base})
armor=runpy.run_path(str(src/'armor.py'))
limbs=runpy.run_path(str(src/'limbs.py'))
j=rig['skeleton']['joints']
bones=rig['bones']
for key,value in armor['paint'].items():
    armor['tools']['color'](key,value)
armor['helmet'](bones['neck'])
armor['chassis'](bones['waist'])
armor['pelvis'](rig['root'])
for side,s in [('L',-1),('R',1)]:
    def b(key): return bones[key+side]
    def d(a,c): return tuple(y-x for x,y in zip(j[a+side],j[c+side]))
    armor['tools']['socket'](rig,'pauldron'+side,'waist','shoulder'+side)
    armor['shoulder'](b('pauldron'),s)
    for part in ('digits','tips','thumb'):
        bones[part+side]=rig['pivot'](part+side,b('grip'),rig['Vector']())
    limbs['arm'](b,d,s)
    limbs['leg'](b,d,s)
    limbs['vernier'](rig,side)
spec=rig['rig']
weapon=rig['pivot'](spec['weapon'],bones[spec['hand']],rig['Vector']())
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
bpy.ops.export_scene.gltf(filepath=str(src/'blockout.glb'),export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
