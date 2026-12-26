"""Entry point copied into the draft's 06-production directory by mech:new."""
from pathlib import Path
import bpy, runpy

base = Path(__file__).resolve().parents[1]
rig = runpy.run_path(str(base.parents[1]/'scripts/humanoid-frame.py'),init_globals={'base':base})
armor = runpy.run_path(str(base/'06-production/armor.py'))
joints = rig['skeleton']['joints']
bones = rig['bones']
bones['Hull'] = rig['root']
for side in 'LR':
    armor['tools']['socket'](rig,'pauldron'+side,'waist','shoulder'+side)
armor['assemble'](rig['read']('02-blueprint/body.json')['frame'],joints,bones)
for side in 'LR':
    nozzle = bones['nozzle'+side]
    armor['pipe'](nozzle,'Jetpack_Lens','ion',(0,1,0),(0,-1,0),4.25)
    armor['pipe'](nozzle,'Jet_Exhaust','ion',(0,0,0),(0,-13,0),3.7,.1)
    armor['pipe'](nozzle,'Jet_Core','ivory',(0,0,0),(0,-7,0),4,.1)

# Leave the hand empty until a weapon is chosen. Its origin is already at gripL.
spec = rig['rig']
mount = rig['pivot'](spec['weapon'],bones[spec['hand']],rig['Vector']())
bpy.ops.export_scene.gltf(filepath=str(base/'06-production/blockout.glb'),
                          export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
