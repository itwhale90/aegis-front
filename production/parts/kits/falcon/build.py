"""Velka M-01 Falcon. Editable rigid armor, +Y up, +Z forward, in U.
Run Blender in background with --factory-startup --python-exit-code 1 -P this_file.
"""
import bpy, runpy
from pathlib import Path
out=Path(__file__).resolve().parent
plates=runpy.run_path(str(out.parents[3]/'scripts/blender/humanoid-plates.py'))
color,box,shell,loft,slab,pipe=[plates[k] for k in ('color','box','shell','loft','slab','pipe')]
bpy.ops.wm.read_factory_settings(use_empty=True)
for k,v in dict(steel='484354',mask='171523',joint='2c2537',crimson='dc273b',ivory='ffedcf',ion='54ffce').items():
    color(k,v)
red,steel,dark,frame,white,mint='crimson','steel','mask','joint','ivory','ion'
def pivot(name,x,y,z):
    o=bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(o)
    o.location=(x,-z,y)
    return o
# Parent locations for an assembled preview in Blender. All surface data is local.
h=pivot('neck',0,18.824,.191)
w=pivot('waist',0,0,0)
shell(h,'Falcon_Cowl',dark,[(-1,11,13),(4,18,19),(10,19,20),(14,15,15)],.25)
shell(h,'Falcon_Jaw',steel,[(.1,6.7,6,0,8),(2.8,12,8,0,8.3),(5,13,7,0,8.5)],.26)
shell(h,'Falcon_Beak',red,[(.6,3.2,3,0,11.1),(3.6,5.9,4.1,0,12.3),(6.8,3,3.2,0,12.6)],.21)
# Swept crown. The low centre brow and high outer corners define the expression.
loft(h,'Falcon_Casque',red,[
 [(0,8.6,15),(8.7,11.4,10.3),(10.5,10,3),(9,8,-7),(0,7.6,-11),(-9,8,-7),(-10.5,10,3),(-8.7,11.4,10.3)],
 [(0,13,13),(8.5,13.9,8.1),(10,13,2),(8,13,-7),(0,13,-11),(-8,13,-7),(-10,13,2),(-8.5,13.9,8.1)],
 [(0,16.3,6.8),(5,16.3,5),(7,16.3,0),(5,16.3,-6),(0,16.3,-9),(-5,16.3,-6),(-7,16.3,0),(-5,16.3,5)]],.34)
slab(h,'Falcon_Dorsal',red,[(-2,12.2,13.6),(-2,17,6),(-2,18.8,-10),(-2,13,-8),(-2,11,5)],(4,0,0),.35)
slab(h,'Falcon_Crest',white,[(-1.08,11.8,14.56),(1.08,11.8,14.56),(1.6,17.34,6),(-1.6,17.34,6)],(0,-.94,-.96),.1)
box(h,'Falcon_Nape',steel,(0,7.6,-9),(12,6,4),1.2)
box(h,'Falcon_TailLight',mint,(0,7.5,-11),(6,1.35,1),.18)

# A recessed V reactor sits between two swept, overlapping breastplates.
shell(w,'Mantle_Spine',frame,[(-11,19,16),(-2,17,15),(6,27,21),(14,34,21),(18,23,19)])
shell(w,'Mantle_Core',dark,[(1,19,17),(9,37,24),(14,37,22),(18,27,18)])
shell(w,'Mantle_Collar',dark,[(16,26,20),(19,26,21),(20,19,17)])
shell(w,'Mantle_Keel',red,[(1,8,8,0,9),(6,16,11,0,11),(12,17,11,0,12),(16,14,9,0,10)],.38)
def port(name,tone,y,z,width,height,depth,b):
    slab(w,name,tone,[(x*width,y+k*height,z+k*height*.18) for x,k in
        [(-.41,.5),(.41,.5),(.5,.3),(.32,-.33),(0,-.5),(-.32,-.33),(-.5,.3)]],(0,0,-depth),b)
port('Mantle_Rim',steel,9,18.3,13,12,5,.32)
port('Mantle_Socket',dark,9.4,19,10.9,9.5,2,.22)
port('Mantle_Heart',mint,9.6,19.37,7.7,6.4,1.1,.18)

for sign,side in [(-1,'L'),(1,'R')]:
    def p(x,y,z):return (sign*x,y,z)
    def panel(parent,name,tone,points,d,b=.16):
        slab(parent,name,tone,[p(*pt) for pt in points],p(*d),b)
    panel(h,'Falcon_Visor',dark,[(0,9.4,14.6),(9.5,12.5,9.6),(9.4,5.8,9.7),(0,4.3,14.6)],(0,0,-6))
    panel(h,'Falcon_Eye',mint,[(.95,7.9,14.54),(8.7,10.55,10.45),(7.5,7.18,11.08),(2.0,5.89,13.98)],(0,0,-1),.08)
    panel(h,'Falcon_Brow',red,[(0,8.5,15.44),(9.8,11.75,10.22),(9,13,8),(0,11,14.7)],(0,-.3,-2),.14)
    panel(h,'Falcon_Cheek',steel,[(5,4.7,12),(9.5,7.4,9.3),(11,5.3,6),(7.5,1.4,8)],(-1,0,-3),.28)
    box(h,'Falcon_Temple',red,p(9,7,-1),(4.9,9,12),1.15,(17,0,0))
    pipe(h,'Falcon_Hub',dark,p(10,8,0),p(12.5,8,0),3.7)
    pipe(h,'Falcon_Disc',steel,p(12.4,8,0),p(13.2,8,0),2.72,2.48)
    pipe(h,'Falcon_Bolt',white,p(13.1,8,0),p(13.46,8,0),1.15)
    panel(h,'Falcon_Sweep',red,[(10.7,9,2),(10.7,13,1),(13.8,20,-14),(12,11,-8)],(-2.65,0,0),.22)
    panel(h,'Falcon_Trim',white,[(11.3,12,.1),(13.57,18.17,-11.4),(12.85,15.1,-8.9)],(-1,0,0),.04)
    # Side intake, lip, and short inner vanes. Leave space below for the rifle.
    box(w,'Mantle_Rib',steel,p(13,10,6),(14,12,16),2,(10,sign*25,sign*8))
    def front(name,tone,poly,z,d,b=.16):
        panel(w,'Mantle_'+name,tone,[(x,y,z-.39*(x-10)+.08*(y-10)) for x,y in poly],(0,0,-d),b)
    front('Vent',dark,[(6,13),(19,16),(18,9),(10,6),(7,7)],16.9,5)
    for dy in [0,2.5]:
        front('Slat',steel,[(9,8.6+dy),(17,11.3+dy),(17,10.1+dy),(9,7.4+dy)],17.28,1,.09)
    front('Gorget',red,[(4,14),(14,19),(19,18),(21,14),(11,12),(7,10.6)],18,9,.42)
    front('Chevron',white,[(7,13.6),(16,17),(13,14.2),(7,12.1)],18.31,1,.1)
    front('Flank',red,[(8,6.7),(19,10),(18,6),(10,2.3),(6,3)],16.3,9,.35)
    # Pauldrons share the standard slanted heraldry plane but flare aft below it.
    cap=pivot('pauldron'+side,sign*24.118,13.824,-3.454)
    def row(y,x1,x2,z,offset=0):
        return [p(x,y,zz+offset) for x,zz in [(x1+3,z),(x2-3,z),(x2,z-4),(x2,-z+4),(x2-3,-z),(x1+3,-z),(x1,-z+4),(x1,z-4)]]
    loft(cap,'Talon_Base',dark,[row(-5,-6,12,10),row(4,-7,12,12)],.3)
    loft(cap,'Talon_Wing',steel,[row(-7,5,17,10,-3),row(-2,2,15,12,-1),row(2,3,14,12)],.39)
    loft(cap,'Talon_Shell',red,[row(-2,-6,16,14),row(2,-7,15,14.7),row(12,-6,8,12.5),row(13,-5,7,11)],.4)
    panel(cap,'Talon_Recess',dark,[(-3,7,14.3),(8,7,14.3),(12,0,15),(-2,0,15)],(0,0,-4),.42)
    panel(cap,'Talon_Rim',red,[(-4,3.6,15.48),(5,3.6,15.48),(15,-4,14),(11,-5.3,13.75),(-4,-.3,14.72)],(0,0,-3.7),.33)
    panel(cap,'Talon_Lamp',mint,[(-.8,6.1,14.8),(6,6.1,14.8),(7.5,4.45,14.98),(-.8,4.45,14.98)],(0,0,-1),.08)
    panel(cap,'Talon_Fin',red,[(14,1,6),(14,1,-11),(19,-8,-17),(18,-6,4)],(-3,0,0),.27)
    panel(cap,'Talon_Guard',steel,[(-4,7,-14),(7,7,-14),(11,1,-15),(-3,1,-15)],(0,0,4),.36)
    for dz in [-4,1.5]:
        panel(cap,'Paul_Bars',white,[(15.16-7*t,2+t*10,dz+3*t+v) for t,v in [(0,0),(0,3.15),(.96,3.15),(.96,0)]],(-.45,-.3,0),0)
        panel(cap,'Paul_Bars',white,[(x,y,dz+3+v) for x,y,v in [(8.46,11.57,-.1),(7,13.16,0),(7,13.16,3.15),(8.46,11.57,3.05)]],(-.5,-.4,0),0)
        panel(cap,'Paul_Bars',white,[(x,13.16,dz+3+v) for x,v in [(7,0),(-3,1),(-3,4.15),(7,3.15)]],(0,-.5,0),0)

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'falcon.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'parts.glb'),export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
