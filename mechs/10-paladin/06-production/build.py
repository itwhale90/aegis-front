"""Paladin. Rebuild in Blender 4.5; no scene selection or external assets needed."""
from pathlib import Path
import runpy, bpy, math
base=Path(__file__).resolve().parents[1]
scripts=base.parents[1]/'scripts/blender'
frame=runpy.run_path(str(scripts/'humanoid-frame.py'),init_globals={'base':base})
plates=runpy.run_path(str(scripts/'humanoid-plates.py'))
color,box,shell,loft,slab,pipe,socket=[plates[k] for k in ('color','box','shell','loft','slab','pipe','socket')]
bones=frame['bones']
for k,v in dict(steel='52406c',mask='21172f',joint='362945',ivory='ffe5d1',gold='ffb94f',ion='b574ff',core='fff6ff').items():
    color(k,v)
w,h=bones['waist'],bones['neck']
# Taper the cuirass into the recessed spine. The collar holds the helmet inside the shoulders.
shell(w,'Body_Spine','joint',[(-10,19,16),(-1,18,15),(6,26,21),(14,33,21),(18,24,19)])
shell(w,'Body_Breast','ivory',[(3,21,15,0,3),(10,40,26,0,3),(15,39,25,0,2),(18,25,18,0,1)])
box(w,'Body_Centre','ivory',(0,11,13),(15.8,11,9),1.8,(14,0,0))
shell(w,'Body_Keel','steel',[(.5,6,5,0,10),(5,10,7,0,13),(11,11,6,0,15)],.48)
box(w,'Body_Lamp','mask',(0,9,18),(9,4,1.1),.4)
box(w,'Body_Glow','ion',(0,9,18.55),(7,2,1),.24)
box(w,'Body_Halo','core',(0,9.3,19.1),(6,.7,.35),.1)
shell(w,'Body_Collar','mask',[(16,25,20),(19,26,21),(20,21,18)])
box(w,'Pack_Case','steel',(0,12,-13),(24,24,12),2.8)
root=frame['root']
shell(root,'Belt_Brace','mask',[(48,17,14),(54,29,21),(60,27,20),(63,21,16)])
shell(root,'Belt_Tab','ivory',[(46,6,5,0,10),(55,11,8,0,12),(60,10,7,0,10)],.6)
# Helmet with an inset visor and swept prongs.
shell(h,'Helm_Core','steel',[(0,11,12),(5,18,17),(11,18,18),(15,12,13),(16,6,8)],.25)
shell(h,'Helm_Mask','mask',[(.4,9,7,0,6),(5,16,9,0,6),(11,17,8,0,6)])
slab(h,'Helm_Bezel','mask',[(0,18,7.8),(4.9,14,10),(0,9.4,12),(-4.9,14,10)],(0,0,-3),.28)
# The centre ridge catches light when looking straight down the nose.
plates['mesh'](h,'Helm_Gem','gold',[(0,17.35,8.5),(3.75,14,10.4),(0,10.35,11.8),(-3.75,14,10.4),(0,14.1,12.6),(0,14,7)],
              [(i,(i+1)%4,apex) for i in range(4) for apex in (4,5)],.10)
for s,side in [(-1,'L'),(1,'R')]:
    def p(x,y,z):return (s*x,y,z)
    def node(k):return bones[k+side]
    def panel(parent,name,tone,pts,d,b=.3):
        return slab(parent,name,tone,[p(*v) for v in pts],p(*d),b)
    panel(h,'Helm_Chin','ivory',[(0,5.25,11.8),(4.5,6.4,10),(2.45,.55,9),(0,-.9,10.1)],(0,0,-4),.15)
    panel(h,'Helm_Lens','ion',[(0,7.25,12),(7.5,10.1,9.2),(6.6,7.9,9.6),(0,5.4,12)],(0,0,-1),.09)
    panel(h,'Helm_Flash','core',[(0,6.55,12.12),(5.5,8.7,10.25),(5.2,8.05,10.4),(0,5.95,12.12)],(0,0,-.3),0)
    panel(h,'Helm_Brow','ivory',[(0,7.4,12.4),(8,10,9),(8,14,7),(0,10.5,12.4)],(0,0,-3),.27)
    loft(h,'Helm_Horn','ivory',[[p(x-r,y,z),p(x,y+1,z+t),p(x+r,y,z),p(x,y-1,z-t)]
            for x,y,z,r,t in [(5,10.8,8.1,3.6,4.5),(8,17,4,3,4),(12.8,25,-2,2,2.4),(16.9,31,-7,.23,.24)]])
    box(h,'Helm_Temple','ivory',p(8,6,3),(4.4,6.4,9),1.1,(-18,0,0))
    box(w,'Pack_Port','gold',p(5,12,-19),(6,9,2),.7)
    box(w,'Body_Socket','steel',p(16,10,7),(10.5,11,15),2.3,(6,s*24,s*5))
    box(w,'Body_Lamp','ion',p(18.8,10,14.1),(4,2,1),.23,(6,s*24,s*5))
    box(w,'Body_Seam','mask',p(8,11,13),(1,10,4),.3,(12,s*13,s*3))
    box(w,'Body_Ridge','ivory',p(9.9,11,13.1),(3.5,10.5,5),.6,(12,s*13,s*3))
    # Independent floating bell. Trim follows its scalloped lower perimeter.
    cap=socket(frame,'pauldron'+side,'waist','shoulder'+side)
    def arc(i,y,r):
        ang=i*math.pi/8
        return p(3+r*math.sin(ang),y-min(1,r/14)*((3.3 if min(i%8,8-i%8)<1.6 else 0)+2.4*math.sin(ang)),r*math.cos(ang)*.92)
    def contour(y,r):return [arc(i,y,r) for i in range(16)]
    loft(cap,'Paul_Shell','ivory',[contour(1,14),contour(8,14),contour(14,11),contour(17,6),contour(18,.5)])
    # A continuous longitudinal inlay. Set its height along the curvature of the dome.
    band=[]
    for y,r,idx in [(3.3,14.4,2),(8,14.4,2),(14.25,11.4,2),(17.22,6.35,2),(18.26,.5,2),
                    (17.22,6.35,6),(14.25,11.4,6),(8,14.4,6),(3.3,14.4,6)]:
        x,hgt,z=arc(idx,y,r)
        band.append([(x+s*d,hgt,z+d*(1 if idx==6 else -1)*.9) for d in (-1.48,1.48)])
    for i,(a,b) in enumerate(zip(band,band[1:])):
        slab(cap,'Paul_Inlay','gold',[a[0],a[1],b[1],b[0]],p(-.45,-.5,-.75 if i<4 else .75),.06)
    loft(cap,'Paul_Lip','gold',[contour(-1,14.6),contour(2.7,15.1),contour(3.5,14)])
    shell(cap,'Paul_Bearing','joint',[(-3,20,20,3,0),(2,27,24,3,0),(6,23,23,3,0)])
    box(cap,'Paul_Clasp','ivory',p(-7,4,10),(8,8,6),1.5,(0,-s*20,0))
    # Shoulder to wrist. Elbow and fist are separate pivots.
    arm,fore,hand=node('shoulder'),node('elbow'),node('grip')
    pipe(arm,'Frame_Arm','joint',(0,0,0),p(3.53,-8.53,-4.25),5.7,4.4)
    box(arm,'Arm_Upper','ivory',p(2,-5,-2),(10,6,10),1.25,(20,0,s*21))
    pipe(fore,'Frame_Arm','mask',(0,0,0),p(4.1,-14.5,2),4.4,3.6)
    shell(fore,'Arm_Brace','ivory',[(-13,12,13,s*3.8,2),(-7,14,15,s*2,1),(-3,10,11,s,0)],.36)
    box(node('wrist'),'Arm_Cuff','joint',(0,-1,0),(9,6,9),1.35)
    box(hand,'Hand_Palm','joint',(0,0,0),(8,8,8),1.1)
    box(hand,'Hand_Plate','ivory',p(3,0,0),(5,8.7,8),1.05)
    for j in range(3):
        box(hand,'Hand_Finger','steel',p(-1,-3.3,j*2.5-2.5),(6.2,3.9,2.35),.5)
    box(hand,'Hand_Thumb','steel',p(-3.2,.5,2.8),(3.5,5,4),.63,(0,12*s,s*28))
    # Double layered mantle, each plate slopes outwards and back.
    pack=node('booster')
    box(w,'Pack_Hinge','joint',p(17,18,-15),(15,9,8),1.5)
    box(pack,'Pack_Hood','steel',p(-7,-9,-1),(12,16,15),3,(0,0,-s*22))
    for k in range(2):
        pts=[(-9,-10,-4),(1,-12,0),(13+k*8,-37+8*k,-20-5*k),(12+k*9,-60+13*k,-38-5*k),(-8+7*k,-48+12*k,-32-5*k),(-15+4*k,-22,-16)]
        # A structural gold hem, not a decal. Both faces of the mantle stay purple.
        panel(pack,'Cloak_Mantle','steel',pts,(0,2,-3),.35)
        x,y,z=pts[3]
        u,v,t=pts[4]
        panel(pack,'Cloak_Border','gold',[pts[4],pts[3],(x+.95,y-2.9,z-2),(u-.6,v-2,t-1.3)],(0,2,-3),.18)
        panel(pack,'Cloak_Border','gold',[pts[2],(pts[2][0]+1.55,pts[2][1],pts[2][2]),(x+.95,y-2.9,z-2),pts[3]],(0,2,-3),.18)
    # Hip, knee guards, split greaves and thrusters.
    hip,knee,ankle=node('hip'),node('knee'),node('ankle')
    box(hip,'Belt_Flank','steel',p(7,-3,1),(10,14,17),2,(0,0,s*26))
    box(hip,'Belt_Badge','gold',p(9,-3,9),(4,9,3),.65,(0,0,s*26))
    box(hip,'Belt_Skirt','ivory',p(1,-2,9),(11,9,7),1.5,(-18,s*12,s*14))
    pipe(hip,'Frame_Thigh','joint',(0,0,0),p(3,-33,-2),6.7,5.5)
    shell(hip,'Leg_Thigh','steel',[(-25,13,16,s*3,-1),(-13,16,17,s*2,0),(-6,12,12,s,0)])
    shell(hip,'Leg_Cuissard','ivory',[(-24,18,18,s*2.8,1),(-18,19,20,s*2.2,1),(-13,14,16,s*1.8,0)],.5)
    box(hip,'Leg_Rim','joint',p(2.6,-24,8),(11,13,7),1.6,(15,0,0))
    shell(hip,'Leg_Knee','gold',[(-29,5.7,4,s*2.6,10),(-26,8,6,s*2.6,11),(-21,8,6,s*2.6,12),(-19,5.6,4,s*2.6,12)],.36,6)
    pipe(knee,'Leg_Hub','mask',(-7,0,0),(7,0,0),6.2)
    shell(knee,'Leg_Greave','ivory',[(-11,11,14,s*1,0),(-4,16,19,s*.5,1),(1,17,20,0,2),(4,14,16,0,1)],.5)
    panel(knee,'Leg_Spur','gold',[(8,-1,-7),(8,-6,-4),(8,-12,-9)],(-2,0,0),.3)
    box(knee,'Leg_Fin','steel',p(7,-6,-4),(4,13,11),1.1,(35,0,s*8))
    shell(ankle,'Boot_Foot','steel',[(-13,5,6,s,9),(-7,10,16,s,5),(-1,11,17,0,1),(3,8,10,0,0)],.45)
    shell(ankle,'Boot_Band','ivory',[(-3,11,16,0,2),(.6,12,17,0,1),(2,10,13)])
    jet=node('jetMount')
    pipe(jet,'Jetpack_Bracket','joint',p(-9,0,5),p(3,-6,-4),4)
    pipe(jet,'Jetpack_Rim','steel',(0,0,0),p(5,-12.94,-7.44),4.4,6.2)
    pipe(jet,'Jetpack_Casing','ivory',p(1,-2.6,-1.5),p(4,-10,-5.7),5,6.5)
    noz=node('nozzle')
    pipe(noz,'Jetpack_Lens','ion',(0,1,0),(0,-1.2,0),4.5)
    pipe(noz,'Jet_Exhaust','ion',(0,0,0),(0,-13,0),3.7,.12)
    pipe(noz,'Jet_Core','core',(0,0,0),(0,-7,0),3.9,.2)


blade=socket(frame,'weapon','gripL','gripL')
pipe(blade,'Sword_Grip','mask',(0,0,-6.8),(0,0,7),1.45)
pipe(blade,'Sword_Pommel','gold',(0,0,-8.5),(0,0,-6),.6,2.1)
box(blade,'Sword_Guard','gold',(0,0,7),(14,5,3.8),.8)
for s in [-1,1]:
    box(blade,'Sword_Wing','gold',(s*7,0,8),(2.4,4.5,5),.5,(0,s*23,0))
    slab(blade,'Sword_Inlay','gold',[(0,1.85*s,8),(1.7,1.85*s,11),(.5,1.85*s,16),(-1.5,1.85*s,12)],(0,-1*s,0),.2)
loft(blade,'Sword_Blade','steel',[[(-r,0,z),(0,t,z),(r,0,z),(0,-t,z)] for z,r,t in [(8,3,2),(14,4,1.7),(51,2.75,1.1),(62,.03,.03)]])
slab(blade,'Sword_Energy','ion',[(-3.3,.87,13),(-1.3,.87,16),(-.55,.87,51),(0,.1,62),(-3,.55,52),(-5.15,.87,17)],(0,-1.74,0),.18)
slab(blade,'Sword_Edge','core',[(-5.1,1.06,17),(-3.4,1.06,18),(-2.4,.8,51),(0,.1,62),(-3.25,.65,52)],(0,-1.86,0),.11)
shield=socket(frame,'shieldR','gripR','gripR')
pipe(shield,'Buckler_Handle','joint',(0,-6,0),(0,6,0),1.6)
for s in [-1,1]:
    box(shield,'Buckler_Handle','joint',(0,5.4*s,2.1),(3,2.7,6))
outline=[(0,15),(6,11),(11,10),(10,-3),(7,-6),(5,-12),(0,-17),(-5,-12),(-7,-6),(-10,-3),(-11,10),(-6,11)]
for name,col,z,r,depth in [('Backing','mask',4,1,1.3),('Frame','ivory',6,1,2.1),('Field','steel',6.6,.8,1.2)]:
    slab(shield,'Buckler_'+name,col,[(x*r,y*r,z) for x,y in outline],(0,0,-depth),.48)
box(shield,'Buckler_Lamp','ion',(0,-6,7),(1.7,8,1),.15)
box(shield,'Buckler_Cross','gold',(0,3.6,7.25),(12,2.5,1.5),.34)
box(shield,'Buckler_Cross','gold',(0,3.3,7.27),(2.7,13,1.5),.33)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'06-production/paladin.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'06-production/blockout.glb'),export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
