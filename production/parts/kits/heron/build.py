"""Roen infantry kit. GLB positive Z is the bore direction, Y is vertical."""
from pathlib import Path
import bpy, runpy, math

root = Path(__file__).resolve().parents[4]
rig = runpy.run_path(str(root/'scripts/blender/humanoid-frame.py'), init_globals={'base':base})
armor = runpy.run_path(str(base/'06-production/armor.py'))
tools = armor['tools']
box, pipe, slab = [tools[k] for k in ('box','pipe','slab')]
joints = rig['skeleton']['joints']
bones = rig['bones']
bones['Hull'] = rig['root']
for side in 'LR':
    tools['socket'](rig, 'pauldron'+side,'waist','shoulder'+side)
armor['assemble']('standard',joints,bones)
for side in 'LR':
    if 'vernier' in armor:
        armor['vernier'](rig,side)
        continue
    nozzle=bones['nozzle'+side]
    pipe(nozzle,'Jetpack_Lens','ion',(0,1,0),(0,-1,0),3.9)
    pipe(nozzle,'Jet_Exhaust','ion',(0,0,0),(0,-13,0),3.4,.1)
    pipe(nozzle,'Jet_Core','ivory',(0,0,0),(0,-6,0),3.65,.1)

# Both service rifles share the SD-02 hand origin, support point and muzzle.
a = base.name.endswith('-a')
spec = rig['rig']
m = rig['pivot'](spec['weapon'],bones[spec['hand']],rig['Vector']())
def profile(key,mat,width,contour,edge=.27):
    slab(m,'Rifle_'+key,mat,[(-width/2,y,z) for z,y in contour],(width,0,0),edge)
def block(key,mat,xyz,size,b=.24):
    box(m,'Rifle_'+key,mat,xyz,size,b)
dark,steel,black,white,cyan='joint','steel','mask','ivory','ion'
if 'stock' in armor:
    armor['stock'](m)
else:
    profile('Butt',dark,5,[(-16,3),(-16,9),(-12,10),(-9,9),(2,9),(1,5),(-10,5),(-12,3)])
    block('Pad',black,(0,6,-16.3),(5.4,6.9,1.6))
    block('Tang',steel,(0,7.1,-5),(4.7,2.8,10))
profile('Receiver',dark,7,[(-4,3),(-4,9),(-2,11),(12,11),(16,9),(19,8),(19,2),(9,2),(7,3)])
profile('Pistol',black,3.4,[(-4,-5.1),(-1,4),(3,4),(0,-5.1)])
block('Guard',steel,(0,-.7,4.4),(3,1,5))
block('Guard',steel,(0,1,6.6),(3,3.7,1.1))
if a:
    profile('Magazine',steel,5.3,[(9,2.8),(16,2.8),(17,-9),(10,-9.4)])
    block('Floor',black,(0,-9,13.5),(5.9,1.5,7.8))
else:
    profile('Cell',black,5.8,[(9,3),(17,3),(16,-2),(12,-3),(9,-2)])
    profile('Scope',steel,4,[(-2,10),(-.5,14),(6,14),(9,10)])
    block('Lens',cyan,(0,12.4,6.9),(2.9,1.65,1.5))
    block('Optic',black,(0,12.2,-1),(4.4,3.7,1.7))
profile('Rail',black,6.3,[(16,2),(17,8),(34,8),(38,6),(38,2)])
profile('Shroud',white,7.1,[(16,5),(16,9),(18,10),(34,10),(37,8),(37,5)])
block('Support',dark,(0,1.9,26.8),(6.3,1.7,14))
block('Barrel',steel,(0,6,42),(4.2,4.1,11.6))
block('Brake',dark,(0,6,49.9),(6 if a else 5.3,5.8,6.2),.6)
block('Bore',black,(0,6,52.9),(3.9,4,.2),.07)
if not a: block('Emitter',cyan,(0,6,53),(1.4,2.7,.06),.02)
else: block('RailCap',white,(0,10.7,10),(5.8,2,10))
for s in (-1,1):
    block('Selector',steel,(s*3.5,6.5,5),(1,4,12))
    block('Readout',black,(s*4,6.5,6.6),(.45,2.6,6.3),.1)
    block('Charge',cyan,(s*4.28,6.5,6.6),(.23,1.2,4.9),.05)
    if not a:
        block('Lens',cyan,(s*2.1,12.2,2.7),(.3,1.5,4.5),.07)
    for i in range(4 if a else 3):
        box(m,'Rifle_Vent',black,(s*3.57,7.25,20+3.9*i if a else 25+3.4*i),(.3,1.95,2 if a else 1.45),.07,(0 if a else 24,0,0))
    if a:
        for i in [-1,1]:
            box(m,'Rifle_Channel',dark,(s*2.68,-3.6,13+1.5*i),(.28,7.4,1),.06,(-5,0,0))
        for i in range(2):
            block('Port',black,(s*3,6,48.6+2.7*i),(.27,2.6,1.55),.12)
# Keep asset names compatible with the shared five-band pixel shader.
for name,hexcode in dict(crimson='3455B8', ivory='F2ECE5', steel='535370',
                         joint='2A2A45',mask='111225',ion='37E7FF',gold='F1BE57').items():
    hexcode=armor.get('finish',{}).get(name,hexcode)
    mat=bpy.data.materials.get(name)
    if mat:
        mat.diffuse_color=[((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]+[1]
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_location=(0,0,53)
        area.spaces.active.region_3d.view_distance=172
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_extras=False
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'06-production/heron.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'06-production/blockout.glb'),
                          export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
