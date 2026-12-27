"""Entry point copied into the draft's 06-production directory by mech:new."""
from pathlib import Path
import bpy, runpy

base = Path(__file__).resolve().parents[1]
root = next(p for p in base.parents if (p/'scripts/blender/humanoid-frame.py').is_file())
rig = runpy.run_path(str(root/'scripts/blender/humanoid-frame.py'),init_globals={'base':base})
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

# The mount always follows the draft hand, including on unarmed builds.
spec = rig['rig']
mount = rig['pivot'](spec['weapon'],bones[spec['hand']],rig['Vector']())
if rig['read']('06-production/source.json').get('weapon') == 'rifle':
    # Flint's weapon meshes are authored in grip-local space. Only link these
    # parts into the scene, keeping the draft's frame, materials and arm pivots.
    with bpy.data.libraries.load(str(base/'06-production/rifle.blend')) as (src, dst):
        dst.objects = sorted(name for name in src.objects if name.startswith('Rifle_'))
    if not dst.objects:
        raise ValueError('Missing Rifle_ parts in rifle.blend')
    for obj in dst.objects:
        obj.parent = mount
        for slot in obj.material_slots:
            slot.material = bpy.data.materials[slot.material.name.split('.')[0]]
        bpy.context.scene.collection.objects.link(obj)
bpy.ops.export_scene.gltf(filepath=str(base/'06-production/blockout.glb'),
                          export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
