"""Velka infantry chassis. All parts use joint-local +Y up, +Z forward, in U."""
import bpy, math, runpy
scripts=base.parents[1]/'scripts'/'blender'
frame=runpy.run_path(str(scripts/'humanoid-frame.py'),init_globals={'base':base})
plates=runpy.run_path(str(scripts/'humanoid-plates.py'))
color,box,shell,loft,slab,pipe,socket=[plates[k] for k in ('color','box','shell','loft','slab','pipe','socket')]
bones=frame['bones']
mech=frame['read']('mech.json')
model=mech['nameEn'].lower()
role=mech['battle']['type']
heavy=role=='shield'
swift=role=='scout'
rail=role=='cannon'
rifle=role=='line'
red,steel,black,joint,white,light='crimson','steel','mask','joint','ivory','ion'
for k,v in dict(steel='484354',mask='171523',joint='2c2537',crimson='dc273b',ivory='ffedcf',ion='54ffce',core='ccfff1').items():
    color(k,v)
root,w,h=frame['root'],bones['waist'],bones['neck']
# Armored sternum, recessed lower pivot and collar
width=1.17 if heavy else .84 if swift else 1
mid=24 if heavy else 14 if swift else 17
shell(w,'Body_Spine',joint,[(-11,mid+2,16),(-2,mid,15),(6,27*width,21),(14,34*width,21),(18,23,19)])
shell(w,'Body_Core',black,[(1,19,17),(9,38*width,25),(14,38*width,23),(18,27,18)])
shell(w,'Body_Ridge',red,[(3,12,8,0,10),(10,21*width,12,0,12),(16,17*width,11,0,9),(17,12,9,0,7)],.5)
shell(w,'Body_Collar',black,[(16,26,20),(19,26,21),(20,19,17)])
if heavy:
    box(w,'Body_Shelf',red,(0,14,12),(32,10,13),2.3,(12,0,0))
    box(w,'Body_Shelf',black,(0,16,16),(15,5,5),.8,(12,0,0))
    box(w,'Body_Ridge',red,(0,16.6,16),(12,4.3,5.8),.7,(12,0,0))
    box(w,'Body_Ab',steel,(0,1,12),(14,13,8),2,(-11,0,0))
def lamp(parent,center,size):
    x,y,z=center
    box(parent,'Port_Surround',black,center,(size+3,size+3,3.6),1.1,(-10,0,0))
    box(parent,'Port_Light',light,(x,y+.2,z+1.8),(size,size,1.5),.55,(-10,0,0))
lamp(w,(0,1,15) if heavy else (0,9,17),5.5 if heavy or swift else 7)
box(w,'Pack_Case',steel,(0,11,-13),(25,23,12),2.8)
box(w,'Pack_Spine',red,(0,12,-19),(17,20,5),1.35)
box(w,'Pack_Air',black,(0,12,-21.4),(11,13,2),.8)
for y in [9,12,15]:
    box(w,'Pack_Grille',steel,(0,y,-22.3),(9,1.5,1),.2)
box(w,'Pack_Beacon',light,(0,4,-21.5),(7,1.8,1),.3)
shell(root,'Belt_Brace',black,[(49,17,14),(54,29*width,21),(60,27*width,20),(63,mid+3,16)])
shell(root,'Belt_Tab',red,[(46,6,5,0,10),(54,13,9,0,12),(59,11,7,0,10)],.65)
# Visor is one band wrapping around the front facet, chin is set behind the brow.
shell(h,'Helm_Core',black,[(-1,12,13),(4,19,19),(11,20,20),(15,14,14)],.2)
shell(h,'Helm_Jaw',steel if heavy else red,[(0,9,7,0,7),(4,13,9,0,8),(5,13,8,0,8)],.3)
if swift:
    # A low swept blade above the lens, tapering behind the temples.
    shell(h,'Helm_Crown',red,[(9,20,28,0,2),(11,21,29,0,1),(15,16,24,0,-4),(16,9,16,0,-6)],.26)
else:
    top=15.8 if heavy else 18.2
    shell(h,'Helm_Crown',red,[(9,22,24,0,2.1),(11,22.4,24,0,2.2),(top-1,16,17,0,-1),(top,11,12,0,-1)],.23)
if rail:
    box(h,'Helm_Mount',steel,(0,13.9,11.6),(8,8,7),1.1)
    lamp(h,(0,14,14),4.3)
elif rifle:
    box(h,'Helm_Comms',steel,(-10.5,7,1),(5.8,8,7),1.2)
    box(h,'Helm_Radio',light,(-13.5,7,1),(1,4,2.5),.13)
    pipe(h,'Helm_Mast',black,(-11,10,0),(-12,24,-3),1.15,.72)
    pipe(h,'Helm_Mast',steel,(-12,23,-3),(-12,26,-3.5),1.2)
elif heavy:
    box(h,'Helm_Brow',red,(0,13,4),(10,6,15),1.5,(20,0,0))

for s,side in [(-1,'L'),(1,'R')]:
    def p(x,y,z):return (s*x,y,z)
    def node(k):return bones[k+side]
    def panel(parent,name,tone,points,d,b=.18):
        return slab(parent,name,tone,[p(*v) for v in points],p(*d),b)
    panel(h,'Helm_Visor',black,[(0,10.2,13.7),(9,10.3,9),(9,4.8,9),(0,4.4,13.7)],(0,0,-5))
    panel(h,'Helm_Lens',light,[(0,9.22,14.06),(8,9.5,9.98),(7.4,6.45,10.28),(0,5.52,14.06)],(0,0,-1),.07)
    box(h,'Helm_Temple',red,p(8,7,-1),(4 if swift else 6,10,12),1.6,(15,0,0))
    if swift:
        panel(h,'Helm_Fin',red,[(9,8,4),(11,14,0),(16,21,-24),(13,12,-14)],(-3,-1,0))
        panel(h,'Helm_Cheek',steel,[(8,8,6),(11,9,3),(12,6,-10),(8,3,3)],(-2,0,0))
    box(w,'Body_Lobe',red,p(14*width,11,7),(14*width,12,17),2.4,(12,25*s,8*s))
    if not swift and not heavy:
        box(w,'Body_Trim',steel,p(16.3,10,14.8),(9,6,3),.8,(11,25*s,8*s))
        box(w,'Body_Sensor',light,p(17,10,16.3),(5,2.3,1),.1,(11,25*s,8*s))
    # Rounded-off trapezoidal pauldrons. Paint the two squad bars on the outer slope.
    cap=socket(frame,'pauldron'+side,'waist','shoulder'+side)
    a=1.23 if heavy else .88 if swift else 1
    def row(y,x1,x2,z):
        return [p(x*a,y*a,zz*a) for x,zz in [(x1+3,z),(x2-3,z),(x2,z-4),(x2,-z+4),(x2-3,-z),(x1+3,-z),(x1,-z+4),(x1,z-4)]]
    loft(cap,'Paul_Housing',steel,[row(-5,-6,12,10),row(4,-7,12,12)])
    outer=18 if swift else 15
    loft(cap,'Paul_Shell',red,[row(-3,-6,outer,13),row(2,-7,outer,13.8),row(12,-6,8,11.4),row(13,-5,7,10)],.36)
    for dz in [-3.5,2.4]:
        panel(cap,'Paul_Bars',white,[((outer+(8-outer)*t+.12)*a,(2+t*10)*a,(dz+4*t+v-2)*a) for t,v in [(.05,0),(.05,3.1),(.95,3.1),(.95,0)]],(-.45,-.3,0),0)
        # Wrap across the rounded edge onto the roof for high battlefield views.
        panel(cap,'Paul_Bars',white,[(x*a,y*a,(dz+2+v)*a) for x,y,v in [
            (8.62,11.52,-.2),(7,13.16,0),(7,13.16,3.1),(8.62,11.52,2.9)]],(-.3,-.32,0),0)
        panel(cap,'Paul_Bars',white,[(x*a,13.16*a,(dz+2+v)*a) for x,v in [
            (7,0),(-3,1.6),(-3,4.7),(7,3.1)]],(0,-.45,0),0)
    if heavy:
        for z in [-8,8]:
            pipe(cap,'Paul_Bolt',steel,p(18,0,z),p(19.4,0,z),1.3)
    arm,fore,hand=node('shoulder'),node('elbow'),node('grip')
    pipe(arm,'Frame_Arm',joint,(0,0,0),p(3.6,-9,-4.3),5.7,4.5)
    box(arm,'Arm_Upper',steel if swift or heavy else red,p(2,-6,-2),(10,6,10),1.3,(20,0,s*21))
    pipe(fore,'Frame_Arm',black,(0,0,0),p(4,-15,2),4.5,4)
    knuckle=heavy and side=='L'
    gauntlet=1.48 if knuckle else a
    shell(fore,'Arm_Brace',red,[(-14,11*gauntlet,13*gauntlet,s*3.8,2),(-9,15*gauntlet,16*gauntlet,s*2,1),(-3,11*a,12*a,s,0)],.48)
    if swift:
        # Fork the cuff around the fixed outboard blade rail.
        for z in (-4,6):
            panel(fore,'Arm_Spur',red,[(6,-14,z),(11,-7,z),(9,1,z),(6,-4,z),(3,-9,z)],(-3,0,-2))
    box(node('wrist'),'Arm_Cuff',joint,(0,-1,0),(10,6,10),1.3)
    if knuckle:
        box(hand,'Hand_Palm',joint,(0,0,0),(14,12,14),2)
        box(hand,'Hand_Plate',red,p(6,1,0),(6,13,16),1.5)
        for z in [-5,0,5]:
            box(hand,'Hand_Finger',steel,(0,-6,z),(12,6,4.7),1)
        box(hand,'Hand_Thumb',steel,p(-6,0,5),(6,8,6),1,(0,14*s,26*s))
    else:
        box(hand,'Hand_Palm',joint,(0,0,0),(9,9,9),1.1)
        box(hand,'Hand_Plate',red,p(3.7,0,0),(4,9,9),1.05)
        for j in range(3):
            box(hand,'Hand_Finger',steel,p(-1,-3.7,j*2.8-2.8),(7,4,2.68),.52)
        box(hand,'Hand_Thumb',steel,p(-3.8,.5,2.8),(3.5,5,4),.63,(0,12*s,s*28))
    # Knee plate stays with thigh while the boot and calf can independently trail.
    hip,knee,ankle=node('hip'),node('knee'),node('ankle')
    box(hip,'Belt_Flank',red,p(6,-3,1),(10*a,13*a,17*a),2,(0,0,s*26))
    box(hip,'Belt_Skirt',steel if heavy else red,p(1,-2,9),(12*a,9,7),1.5,(-18,s*12,s*14))
    pipe(hip,'Frame_Thigh',joint,(0,0,0),p(3,-34,-2),6.7,5.5)
    shell(hip,'Leg_Thigh',steel,[(-25,13*a,16*a,s*3,-1),(-13,16*a,17*a,s*2,0),(-6,12*a,12*a,s,0)])
    shell(hip,'Leg_Shell',red,[(-25,15*a,17*a,s*3,1),(-18,19*a,21*a,s*2.3,1),(-11,14*a,16*a,s*1.8,0)],.62)
    box(hip,'Leg_Knee',red if heavy else joint,p(2.6,-25,8),(13*a,14,8),2,(15,0,0))
    if heavy:
        box(hip,'Leg_Cap',steel,p(3,-19,10),(20,6,5),1.25,(15,0,0))
        for x in [-1,6]:
            pipe(hip,'Leg_Pin',steel,p(x,-25,11),p(x,-25,13),1.18)
    elif swift:
        panel(hip,'Leg_Foil',red,[(8,0,7),(13,-6,6),(17,-11,-19),(10,-2,-8)],(-3,-2,0))
        box(hip,'Leg_Lamp',light,p(10,-4,8),(2,5,1),.18,(0,15*s,27*s))
    else:
        box(hip,'Leg_Insert',light,p(2.6,-25,12.15),(4.6,8,1.3),.42,(15,0,0))
    pipe(knee,'Leg_Hub',black,(-7,0,0),(7,0,0),6.2)
    shell(knee,'Leg_Greave',red,[(-12,11*a,14*a,s,0),(-4,17*a,20*a,s*.5,1),(1,17*a,20*a,0,2),(4,14*a,15*a,0,1)],.55)
    box(knee,'Leg_Heel',steel,p(1,-5,-8),(10,8,5),1.2,(15,0,0))
    if heavy:
        shell(ankle,'Boot_Foot',steel,[(-11,16,26,0,5),(-8,18,28,0,5),(-2,16,21,0,2),(3,12,13)],.72)
        box(ankle,'Boot_Toe',red,(0,-5,10),(15,8,12),1.65,(11,0,0))
    elif swift:
        shell(ankle,'Boot_Foot',steel,[(-11,3,6,s,16),(-6,8,21,s,7),(-1,10,19,0,2),(3,8,9)],.44)
        box(ankle,'Boot_Fin',red,(0,-4,10),(7,5,11),1.25,(29,0,0))
    else:
        shell(ankle,'Boot_Foot',steel,[(-11,6*a,7,s,10),(-7,11*a,17,s,5),(-1,13*a,18,0,1),(3,9,10)],.48)
    shell(ankle,'Boot_Band',red,[(-4,12*a,16,0,2),(.6,14*a,18,0,1),(3,10,13)],.4)
    if swift:
        box(ankle,'Boot_Light',light,p(6,-2,4),(2,3,6),.5)
    jet=node('jetMount')
    pipe(jet,'Jetpack_Bracket',joint,p(-9,0,5),p(2,-6,-4),4)
    pipe(jet,'Jetpack_Rim',steel,(0,0,0),p(5,-12.94,-7.44),4.4,5.6)
    pipe(jet,'Jetpack_Casing',red,p(1,-2.6,-1.5),p(4,-10,-5.7),5,6)
    noz=node('nozzle')
    pipe(noz,'Jetpack_Lens',light,(0,1,0),(0,-1.2,0),4.3)
    pipe(noz,'Jet_Exhaust',light,(0,0,0),(0,-13,0),3.7,.12)
    pipe(noz,'Jet_Core','core',(0,0,0),(0,-7,0),3.9,.2)
    pack=node('booster')
    box(w,'Pack_Hinge',joint,p(16,15,-15),(15,10,10),2)
    box(pack,'Pack_Bridge',steel,p(-11,-12,-3),(12,20,12),2,(0,0,-s*20))
    if swift:
        # Mirror the spars in body space. Both faces follow the same swept plane.
        pipe(pack,'Wing_Root',joint,p(-14,-7,-4),p(1,-4,-4),6.2,5)
        def wing(name,tone,poly,lift,depth):
            panel(pack,'Wing_'+name,tone,[(x,y,lift-.52*x) for x,y in poly],(0,0,-depth),.12)
        wing('Spar',red,[(-10,-3),(-6,6),(40,26),(23,7),(14,-1),(10,-7),(-4,-14)],0,5)
        wing('Cap',red,[(-10,-3),(-6,6),(40,26),(24,13),(-6,-6)],1.45,2)
        wing('Intake',black,[(-4,-5),(13,5),(14,0),(-3,-10)],1.9,2)
        wing('Light',light,[(-2.4,-5.8),(11.6,2.45),(12.1,.2),(-1.9,-8)],2.2,.5)
    elif heavy:
        box(pack,'Pack_Engine',red,p(-9,1,-5),(24,19,21),4)
        box(pack,'Pack_Grate',steel,p(-9,1,5),(16,12,4),1.25)
        for y in (-1,3):
            box(pack,'Pack_Slat',black,p(-9,y,7),(12,1.9,1),.24)
        box(pack,'Pack_Trim',steel,p(3,1,-5),(4,10,10),1)
        box(pack,'Pack_Lamp',light,p(5,1,-5),(1,6,3),.3)
        box(pack,'Pack_Lug',joint,p(-9,11,-4),(14,4,6),1)
    elif rifle:
        box(pack,'Pack_Engine',steel,p(-14,-6,-7),(16,24,17),3)
        box(pack,'Pack_Cap',red,p(-14,3,-6),(17,12,20),2.6)
        box(pack,'Pack_Lip',black,p(-14,1,4),(14,7,3),1)
        box(pack,'Pack_Light',light,p(-14,1,5.4),(9,2.8,1),.25)
    if rail:
        box(pack,'Pack_Battery',red,p(-10,-8,-9),(14,19,14),2.5)
    if not swift:
        box(pack,'Pack_Gate',black,p(-12,-6,-15),(13,12,5),1)
        for y in (-9,-5,-1):
            box(pack,'Pack_Slat',steel,p(-12,y,-17.5),(10,1.5,1),.18)

# Grip origins remain fixed through recoil.
if rifle or rail:
    gun=socket(frame,'weapon','gripL','gripL')
    length=48 if rifle else 31
    box(gun,'Rifle_Grip',black,(0,0,0),(5,13,5),.7)
    box(gun,'Rifle_Receiver',joint,(0,6,(length-13)/2),(9,10,length-4),1.2)
    box(gun,'Rifle_Magazine',steel,(0,-4,11),(6,14,8),.8,(-17,0,0))
    box(gun,'Rifle_Jacket',red if rifle else steel,(0,9,length*.47),(10.5,8,length*.7),1.25)
    box(gun,'Rifle_Barrel',steel,(0,6,length-7),(9,8,12),1.2)
    # The bore is six units above the fist. Cut the muzzle lip square to the grip-to-port vector.
    barrel=(0,6,length)
    pipe(gun,'Rifle_Muzzle',black,(0,6-12/length,length-2),barrel,3.35,2.8)
    if rifle:
        box(gun,'Rifle_Stock',steel,(0,9,-6),(7,5,6),1)
        box(gun,'Rifle_Pad',black,(0,9,-8),(8,7,2),.8)
        box(gun,'Rifle_Sight',black,(0,14,14),(6,5,8),.6)
        pipe(gun,'Rifle_Sight',steel,(0,17,6),(0,17,22),3.8)
        pipe(gun,'Rifle_Optic',light,(0,17,22),(0,17,22.6),2.45)
        box(gun,'Rifle_Magazine',joint,(0,-7,12),(7,13,10),1,(-17,0,0))
        for z in (23,27,31):
            box(gun,'Rifle_Vent',black,(0,9,z),(10.9,5,2),.28,(24,0,0))
    else:
        box(gun,'Carbine_Slot',black,(0,9,16),(11,5,13),.6)
        box(gun,'Carbine_Cell',light,(0,9,16),(11.4,2.5,10),.2)
if rail:
    # Cantilever above the shoulder. The pivot translates with the torso,
    # the rail keeps its own elevation through the charge and return stroke.
    cannon=frame['pivot']('cannon',w,frame['point']((-29,51,-13)))
    box(w,'Pack_Elevator',joint,(-22,29,-20),(13,34,14),1.5)
    box(w,'Pack_Elevator',steel,(-24,35,-16),(16,15,15),2)
    pipe(w,'Pack_Trunnion',joint,(-29,50,-13),(-15,50,-13),6)
    pipe(w,'Pack_Trunnion',steel,(-22,33,-16),(-20,50,-13),5)
    box(cannon,'Rail_Housing',steel,(0,0,-3),(20,19,40),3)
    box(cannon,'Rail_Power',red,(0,-3,-15),(22,22,18),2.7)
    box(cannon,'Rail_Back',steel,(0,-3,-24),(15,14,3),1.3)
    for y in [-6,0]:
        box(cannon,'Rail_Lamp',light,(0,y,-25.6),(10,2,1),.25)
    box(cannon,'Rail_Port',black,(-11,-4,-15),(2,14,12),.75)
    for y in [-8,-4,0]:
        box(cannon,'Rail_Lamp',light,(-12,y,-15),(1,2,8),.26)
    box(cannon,'Rail_Core',black,(0,0,47),(10,10,76),1.7)
    box(cannon,'Rail_Plasma',light,(0,0,51),(11,3.5,59),.43)
    for s in [-1,1]:
        box(cannon,'Rail_Guide',red,(0,s*6.2,43),(13,5,84),1.2)
        box(cannon,'Rail_Lock',red,(0,s*8,15),(15,6,24),1.3)
    box(cannon,'Rail_Bore',joint,(0,0,81),(14,17,9),1.25)
    box(cannon,'Rail_Emitter',light,(0,0,85),(7,11,2),.6)
if swift:
    # Rigid wrist. Elbow is at (-4.76,20.33,-3.73) in mirrored grip coordinates.
    # The rail runs down the outside of the vambrace, leaving the fist free.
    for s,side,key in [(-1,'L','weapon'),(1,'R','bladeR')]:
        blade=socket(frame,key,'grip'+side,'grip'+side)
        panel(blade,'Blade_Mount',black,[(1,15,2),(6,17,2),(12,1,5),(12,-7,5),(7,-3,4)],(0,0,-8),.35)
        panel(blade,'Blade_Rail',steel,[(2,15,3),(6,16,3),(11,1,5.6),(8,-2,6)],(0,0,-2))
        for x,y,z in [(4.8,13,3.6),(9,1.2,5.9)]:
            pipe(blade,'Blade_Bolt',black,p(x,y,z-.8),p(x,y,z+.4),1.95)
            pipe(blade,'Blade_Pin',white,p(x,y,z+.35),p(x,y,z+.9),1.25,1)
        # Four bevels converge at the physical socket tip, even from behind.
        def edge(y,x1,x2,z,t):
            return [p(x1,y,z),p(x1+.38*(x2-x1),y,z+t),p(x2,y,z),p(x1+.38*(x2-x1),y,z-t)]
        loft(blade,'Blade_Steel',white,[edge(5,6,10,.8,2),edge(-6,6,14,2.7,2.7),
             edge(-15,10,16.3,4,2.1),edge(-35,18.95,19.05,6,.05)])
        loft(blade,'Blade_Ion',light,[edge(-6,5.45,8.2,2.7,1.9),edge(-15,9.4,12.3,4,1.85),
             edge(-35,18.95,19,6,.06)])
if heavy:
    shield=socket(frame,'shieldR','gripR','gripR')
    pipe(shield,'Shield_Handle',steel,(0,-9,0),(0,9,0),1.86)
    for y in [-8,8]:
        box(shield,'Shield_Brace',joint,(0,y,6),(12,4,14),.75)
    # Offset the plate, not the palm. The rear rail clears the pauldron
    # while the contact point stays at the center of the luminous strip.
    shield=frame['pivot']('shieldPlate',shield,frame['point']((0,0,5)))
    corners=[(-14,39),(14,39),(22,30),(22,-29),(13,-39),(-13,-39),(-22,-29),(-22,30)]
    for col,r,z,d in [(steel,1,10,5),(black,.92,11,1.5),(red,.85,12,1.4)]:
        slab(shield,'Shield_Plate',col,[(x*r,y*r,z) for x,y in corners],(0,0,-d),.55)
    for y in [1,11]:
        slab(shield,'Shield_Bars',white,[(-16,y,12.25),(-16,y+6,12.25),(6-y,28,12.25),(12-y,28,12.25)],(0,0,-.6),0)
    box(shield,'Shield_Recess',black,(3,-4,12.4),(8,28,2),.9)
    box(shield,'Shield_Ion',light,(3,-4,13.45),(4,24,1.1),.44)
    for y in [-35,35]:
        box(shield,'Shield_Lock',steel,(0,y,10),(14,7,7),1.25)
    box(shield,'Shield_Rear',joint,(0,0,5),(31,59,3),1.1)
    for x in [-19,19]:
        box(shield,'Shield_Rail',joint,(x,0,5),(6,58,10),1.2)
        for y in [-21,21]:
            box(shield,'Shield_Rail',red,(x,y,5),(6.7,14,10.5),1)
        box(shield,'Shield_Catch',steel,(x,0,4),(8,10,11),1)
        box(shield,'Shield_Lamp',light,(x,0,-1.6),(4,5,1),.25)
    for y in [-20,20]:
        box(shield,'Shield_Latch',red,(0,y,3),(19,8,4),1)
    for x in [-12,12]:
        for y in [-21,21]:
            pipe(shield,'Shield_Bolt',steel,(x,y,11),(x,y,13.1),1.5)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/('06-production/'+model+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'06-production/blockout.glb'),export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
