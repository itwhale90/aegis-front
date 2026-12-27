"""Heron A | SD-02. All coordinates are neutral and joint-local, in GLB axes."""
from pathlib import Path
import json
import runpy

root = next(p for p in Path(__file__).resolve().parents if (p/'scripts/blender/humanoid-plates.py').is_file())
tools = runpy.run_path(str(root/'scripts/blender/humanoid-plates.py'))
color, box, slab, pipe, loft = [tools[k] for k in ('color','box','slab','pipe','loft')]
crest = json.loads((root/'art/factions/marks.json').read_text(encoding='utf8'))['duchy']['paths']
# Preserve standard material slots for rifle meshes, clip playback and recoloring.
blue, white, ink, iron, dark, light = 'crimson','ivory','mask','steel','joint','ion'
paint = {blue:'3455b8',white:'f2ebe2',ink:'121225',iron:'46465c',dark:'27273c',light:'28ebff','gold':'e8bc60'}


# A09. Match the GLB and editable source to the ink ramp's local colors.
finish={blue:'384db6',white:'eadbd2',ink:'100e25',iron:'514c6b',dark:'25223d',light:'00dbff','gold':'ffcd56'}


def plate(parent,name,tone,points,depth,bevel=.32):
    slab(parent,name,tone,points,(0,0,-depth),bevel)


def section(parent,name,tone,rows,bevel=.3):
    """Eight-corner cross sections with broad, flat facets."""
    def loop(y,w,d,x=0,z=0,q=.22):
        a,b=w/2,d/2
        e=min(w,d)*q
        return [(x+i,y,z+j) for i,j in [(e-a,b),(a-e,b),(a,b-e),(a,e-b),(a-e,-b),(e-a,-b),(-a,e-b),(-a,b-e)]]
    loft(parent,name,tone,[loop(*row) for row in rows],bevel)


def stock(m):
    # Compact retractable stock keeps the trigger elbow and forearm visible.
    box(m,'Rifle_Tang',iron,(.68,7.7,-4.55),(3.2,2.3,7.85),.43)
    box(m,'Rifle_Butt',dark,(.72,7.7,-7.4),(3.9,3.25,2.6),.42)
    box(m,'Rifle_Pad',ink,(.4,7.95,-8.86),(4,3,1.1),.23)


def helmet(b):
    # A02. SD-02 neck, crown and grip pivots remain unchanged. The exposed
    # ceramic cap ends above the ear instead of wrapping down the whole side.
    pipe(b,'Neck',dark,(0,-6,0),(0,3,0),4.55)
    section(b,'Chin',iron,[(-1.5,4.15,5.9,0,6.13,.16),(-.41,5.1,6.9,0,6.35,.17),(1.99,6.45,7.06,0,6.57,.17)],.18)
    section(b,'Mask',ink,[(-.2,9.4,11,0,1),(2.6,13.4,16,0,1),(6,14.4,16.6,0,.7),(7.5,10,9.5,0,-1.25)],.22)
    section(b,'Visor',light,[(2.9,6.4,2.5,0,8.34,.29),(3.99,7.9,2.78,0,8.4,.3)],.06)
    section(b,'BrowSeal',ink,[(4,12.1,15.2,0,2.2),(4.95,13,16.4,0,2)],.125)
    # Chamfered brow leading into two flat sloping facets and a dark scanner slot.
    section(b,'Casque',white,[(4.67,11.9,14.2,0,3.01,.19),(5.32,12.65,14.5,0,2.89,.2),
                              (8.55,12.1,10.8,0,-.42,.22),(8.86,10.8,9.6,0,-1.45,.15)],.13)
    section(b,'Crown_Seal',ink,[(8.45,9.85,10,0,-.85),(9.08,9.8,10.1,0,-.75)],.09)
    section(b,'Crown',white,[(9.05,10.8,11.5,0,-1.25),(9.86,9.7,9.3,0,-1.6)],.12)
    # Narrow shadow under the crown; the underlying mask stays beneath the brow.
    plate(b,'Crown_Bevel',white,[(-3.08,5.25,10.38),(3.08,5.25,10.38),
                                    (2.38,8.48,5.51),(-2.38,8.48,5.51)],1.1,.18)
    box(b,'Scan',ink,(0,8.95,4.78),(4.12,.75,.84),.05)
    box(b,'Occiput',iron,(0,3.95,-6.45),(10.7,6.5,4.2),1)
    for s in (-1,1):
        plate(b,'Cheek',iron,[(s*3.9,-.32,8.75),(s*6.5,1.14,5.7),(s*6.5,3.9,5.8),(s*3.91,1.85,8.72)],5,.16)
        # A dark step between cheek, ear and brow preserves the cut in silhouette.
        plate(b,'Casque_Temple',white,[(s*4.14,4.82,9.94),(s*6.41,5.55,4.05),
                                      (s*6.26,6.61,-1.46),(s*5.44,8.2,.6),(s*4.65,8.27,4.89)],1.6,.11)
        plate(b,'Mask_Vent',dark,[(s*3.12,2.05,9.64),(s*5.85,2.7,6.7),
                                (s*5.97,1.75,6.75),(s*3.28,1.36,9.49)],2.25,.1)
        plate(b,'Cheek_Rail',iron,[(s*4,-.02,8.45),(s*6.95,1.18,3.72),
                                    (s*6.98,3.51,3.42),(s*4,1.88,8.64)],2.75,.1)
        pipe(b,'Ear',dark,(s*5.35,3.55,-1.85),(s*7.56,3.55,-1.85),3.8,n=12)
        pipe(b,'Ear_Rim',iron,(s*7.51,3.55,-1.85),(s*8.47,3.55,-1.85),3.18,2.98,12)
        pipe(b,'Ear_Axis',dark,(s*8.4,3.55,-1.85),(s*8.64,3.55,-1.85),1.8,n=12)
    box(b,'Antenna_Base',iron,(-6.55,6.7,-4.2),(2.55,3.9,3.7),.38)
    box(b,'Antenna',dark,(-7.86,12.13,-5.3),(1.92,13.6,2.14),.2,(-10,0,10))
    box(b,'Antenna_Light',light,(-8.56,16.1,-4.85),(.98,3.1,.5),.06,(-10,0,10))

    # Tilt the nose of the rigid shell slightly upward around the ear line.
    # Do not rotate the SD-02 socket or move locator children.
    from mathutils import Matrix
    from math import radians
    rake = Matrix.Translation((0,0,.34)) @ Matrix.Rotation(radians(-3.8),4,'X')
    for part in b.children:
        if part.type=='MESH' and part.name!='Neck':
            part.data.transform(rake)


def torso(b,hull,h):
    section(b,'Spine',dark,[(-12,17,14),(-5,17,14),(4,20,18),(15,34,20)],.5)
    for y,w in [(-6,11),(-2,13),(2,15)]:
        box(b,'Abs',iron,(0,y,7.3),(w,3.1,5),.62,(-7,0,0))
    section(b,'Chest_Frame',dark,[(2,19,16),(7,32,21),(16,39,22),(19,26,17)],.52)
    section(b,'Chest_Plate',white,[(6.1,18,15,0,2.15),(10,28,21,0,2.8),
                                    (15.2,30,22,0,2.1),(18.2,24,14,0,3.1)],.28)
    plate(b,'Chest_Groove',ink,[(-3.7,14.2,16.35),(3.7,14.2,16.35),(3.5,6,15.1),
                                  (2.7,5.6,14.9),(-2.7,5.6,14.9),(-3.5,6,15.1)],7,.16)
    plate(b,'Chest_Latch',blue,[(-2.63,13.5,16.96),(2.63,13.5,16.96),
                               (2.42,7,15.85),(-2.42,7,15.85)],3,.22)
    section(b,'Collar',dark,[(15.5,22,18),(19,19,16),(20,15,13)])
    for s in (-1,1):
        # Rear collar uprights sit behind the jaw to leave room for the aiming turn.
        box(b,'Gorget',white,(s*11.6,18.15,.12),(6.5,5.75,13.7),1.25,(15,0,-10*s))
        # A folded cheek on each half leaves the central locking tab clear.
        def fold(x,y,z):return (s*x,y,z)
        loft(b,'Chest_Fold',white,[[fold(*q) for q in row] for row in [
             [(3.63,7.75,15),(9.8,5.35,13.93),(14.9,10.6,11.4),(18.7,10.1,6.7),(14.5,7.5,2),(5,5.7,4)],
             [(3.45,13.4,16.15),(11.8,14.3,15.2),(15.8,14.6,11.9),(18.25,14.8,5.9),(15,13,1),(4,13,2)],
             [(3.6,18.35,10.4),(10.8,18.4,10.4),(15,17.8,9.5),(16,17,6.7),(14,17,2),(5,17,3)]]],.21)
        plate(b,'Chest_Rib',white,[fold(11,6.75,11.9),fold(15.8,3.5,10.15),fold(20,7.8,6.15),
                                  fold(18.5,12.5,6),fold(14,10.9,11.6)],8,.35)
        box(b,'Pack_Support',iron,(s*11,15,-13.8),(6,17,7),.8)
    box(b,'Pack',dark,(0,10,-14.2),(28,22,10),1.8)
    box(b,'Pack_Hatch',iron,(0,11,-19),(18,15,3),.8)
    for y in (8,11,14):
        box(b,'Pack_Vent',ink,(0,y,-20.6),(12,1.3,.6),.12)
    section(hull,'Pelvis',dark,[(h-7,14,13),(h-1,27,18),(h+4,25,18)],.65)
    box(hull,'Belt',ink,(0,h+3,0),(28,5,20),1.2)
    plate(hull,'Buckle',iron,[(-5,h+4,10.7),(5,h+4,10.7),(3,h-5,12),(-3,h-5,12)],4,.39)


def shoulder(cap,pack,s):
    def p(x,y,z):return (s*x,y,z)
    pipe(cap,'Shoulder',dark,p(-10,0,0),p(8,0,0),8)
    pipe(cap,'Axle',iron,p(7.8,0,0),p(9.8,0,0),6.1)
    # Fold the front face progressively towards the outer edge. The national
    # insignia is a flush inlay in this same plane and follows the cap in motion.
    def face(x,y,lift=0):return p(x,y,12.6-.23*x-.19*y+lift)
    edges=[(-8.4,3),(-5.5,9.7),(9,9.7),(14.3,1.1),(14.5,-.6),(10,1),(1,-2.1),(-5,.45)]
    # Separated blue shell, dark gasket and thinner ivory lip.
    loft(cap,'Mantle',blue,[[face(x,y) for x,y in edges],
         [p(x*.95,y+1.1,-2) for x,y in edges],[p(x*.85,y*.83,-10.7) for x,y in edges]],.48)
    for name,tone,dy,dz in [('Gasket',ink,-1,-.42),('Underwing',white,-3.55,-.49)]:
        rim=[(-7,2),(10,3),(14.4,-1.8),(14.5,-3.7),(10,-1.4),(1,-4.4),(-6,-1.8)]
        loft(cap,name,tone,[[face(x,y+dy,dz) for x,y in rim],
            [p(x*.94,y+dy,-8.7) for x,y in rim]],.24)
    # Keep a clean ceramic step between the dark gasket and the joint below.
    for obj in cap.children:
        if obj.type=='MESH' and obj.name.startswith(('Shoulder','Axle')):
            obj.scale.z*=.86
    for path in crest:
        plate(cap,'Roen','gold',[face(2.45+(u-16)*.322,4.55+(16-v)*.298,.15) for u,v in path],.26,0)
    # Pair the intake trunks on either side of the neck, inboard of the booster axes.
    box(pack,'Duct_Base',dark,p(-12,-13,-2),(10,16,10),1)
    section(pack,'Duct',iron,[(-13,11,12,-s*11,-2),(-6,15,16,-s*11,-2),
                                (-3,15,14,-s*11,-3),(0,12,10,-s*11,-4)],.5)
    box(pack,'Intake',ink,p(-11,-4.7,4.7),(11.7,7,2),.5,(-18,0,0))
    for i in [-1,0,1]:
        box(pack,'Louvre',iron,p(-11,-4.7+2*i,5.7-.65*i),(10.6,.84,.75),.1,(-18,0,0))
    box(pack,'Exhaust',dark,p(-11,-6,-10),(10,6,1.6),.4)
    for i in [-1,1]:
        box(pack,'Exhaust_Fin',iron,p(-11,-6+i,-10.85),(9,.74,.8),.16)

    for part in pack.children:
        if part.type=='MESH':part.location.z-=2.1


def arm(b,d,s):
    def p(x,y,z):return (s*x,y,z)
    u,e,w,h=b('shoulder'),b('elbow'),b('wrist'),b('grip')
    pipe(u,'Humerus',dark,(0,0,0),d('shoulder','elbow'),5.2,4.1)
    box(u,'Sleeve',white,p(2,-8.7,-1.8),(9.3,6.6,10.8),.85,(11,0,s*14))
    pipe(e,'Elbow_Pin',dark,p(-5.4,0,0),p(5.3,0,0),5.1)
    pipe(e,'Elbow_Cap',iron,p(5.2,0,0),p(6.2,0,0),4.2,3.8)
    pipe(e,'Elbow_Hub',dark,p(6,0,0),p(6.5,0,0),2.6)
    x,y,z=d('elbow','wrist')
    pipe(e,'Radius',dark,(0,0,0),(x,y,z),4.5)
    # Use one continuous family of sections along the radial shaft. The
    # separator encircles the whole cuff without a cylinder piercing its face.
    def cuff(t,w,d):return (y*t,w,d,x*t,z*t,.21)
    section(e,'Bracer',white,[cuff(.73,10.8,10.9),cuff(.38,12.1,12.7),
                               cuff(.19,10.8,11.3),cuff(.12,8,8.6)],.29)
    section(e,'Cuff_Seal',ink,[cuff(.83,10.7,10.8),cuff(.7,10.9,11)],.14)
    section(e,'Cuff',white,[cuff(1.04,9.1,9.4),cuff(.85,10.7,10.85),cuff(.81,10.7,10.85)],.23)
    pipe(w,'Wrist',dark,(0,1,0),d('wrist','grip'),4.1)
    box(h,'Hand_Palm',dark,p(1.1,0,0),(6.3,8.7,9.2),1.05)
    box(h,'Hand_Knuckle',white,p(4.65,.35,-1.04),(2.6,7.55,6.2),.74,(0,-s*8,0))
    box(h,'Hand_Plate',dark,p(4.4,.3,-2.1),(2,7.7,5.4),.78,(0,-s*8,0))
    for i in (-1,0,1):
        box(h,'Hand_Finger',iron,p(1.1,i*2.8,3.2),(8.5,2.47,4.7),.48,(0,-s*12,0))
        box(h,'Hand_Fold',dark,p(-2.8,i*2.8,1.5),(2.9,2.6,4.1),.5)
    if s==1:
        # Fingers curl underneath the support rail rather than into the barrel.
        for i in range(3):
            box(h,'Hand_Pad',iron,p(.88,3-i*3,-3.7),(7.65,2.52,3.61),.47,(0,-9,0))
    box(h,'Hand_Thumb',iron,p(-2.9,1.6,-2),(3,4,5.5),.74,(15,s*11,20*s))


def leg(b,d,s):
    def p(x,y,z):return (s*x,y,z)
    hip,knee,foot=b('hip'),b('knee'),b('ankle')
    x,y,z=d('hip','knee')
    pipe(hip,'Femur',dark,(0,0,0),(x,y,z),6.8,6)
    section(hip,'Thigh',iron,[(-24,10,12,x*.8,z),(-14,13,13,x*.52,0),(-3,10,11)],.55)
    plate(hip,'Skirt',white,[p(7,1.1,3.2),p(9,.55,3),p(12.55,-8.9,1),p(11.45,-11,1),p(7.6,-7,2.9)],8,.32)
    section(hip,'Cuisse',white,[(-20.5,10,11,x*.76,.7),(-16,13.4,14,x*.59,1.2),
                                (-12,12,14,x*.48,1),(-10,9,12,x*.4,0)],.38)
    plate(hip,'Hip_Flap',white,[p(-4,-11,7),p(2,-9,7.6),p(7,-12,8.4),p(6.3,-16,8.9),
                                  p(5,-18.7,9.6),p(-2,-18.45,9.6),p(-4,-17,9.8)],4,.28)
    section(hip,'KneeSeal',dark,[(y,11,13,x,z),(y+9,12.35,14,x,z+1),(y+14.5,12,13,x,z)],.48)
    section(hip,'Knee',blue,[(y+.45,6.4,6,x,z+8.4,.2),(y+10,9.65,9,x,z+8.6,.18),
                              (y+14.4,8.8,7.4,x,z+7.3,.18)],.26)
    pipe(knee,'KneePivot',dark,p(-6.6,0,0),p(6.7,0,0),5.3)
    pipe(knee,'KneeRim',iron,p(5.9,0,0),p(7.1,0,0),4.15)
    x,y,z=d('knee','ankle')
    pipe(knee,'Tibia',dark,(0,0,0),(x,y,z),4.7,4.3)
    section(knee,'Greave',white,[(y+1.4,7.6,8.3,x,z),(-4,11.8,13.4,x*.55,0),
                                 (1,12.5,14.5,0,-.5),(5,9.5,11,0,-1)],.34)
    plate(knee,'Shin',white,[p(-4,1,10),p(6,1,10),p(6,y+.3,7.48),p(-1,y+.3,7.48)],4,.24)
    for i in range(2):
        box(knee,'Shin_Slot',ink,p(1,-2.2-i*2.1,9.5-i*.39),(4.65,1.03,.48),.07,(10,0,0))
    plate(knee,'Calf_Lip',white,[p(4,5,2),p(7,3,4),p(7,-4,3),p(5,-7,1)],7,.35)
    box(knee,'Calf',iron,p(1,-6,-6),(7.3,7,5.6),.86)
    pipe(foot,'Hinge',dark,p(-5.6,0,0),p(5.6,0,0),4.4)
    pipe(foot,'Ankle_Pin',iron,p(5.5,0,0),p(6.5,0,0),3.2,2.8)
    section(foot,'Sole',dark,[(-10.9,4.3,7,0,10.45),(-8,8.5,17,0,4.5),(-3,9.5,14,0,1),(0,7.5,8)],.28)
    section(foot,'Toe',iron,[(-10.9,3.4,4,0,13.9,.12),(-7,7.1,6,0,10.75,.16),
                             (-4,7.7,7,0,8,.16)],.19)
    section(foot,'Instep',white,[(-6,7.2,9.2,0,6.2),(-2,9.6,11,0,5.3),(.35,7.3,9,0,4.1)],.3)
    pipe(knee,'Jetpack_Bracket',iron,p(2,-7,-4),p(9,-9.3,-2.25),4.2,3.2)


def vernier(rig,side):
    # A separate vectoring tip attached to the calf. The standard sockets stay intact.
    s=-1 if side=='L' else 1
    mount=rig['pivot']('vector'+side,rig['bones']['knee'+side],rig['point']((s*9,-9.3,-2.25)))
    nozzle=rig['pivot']('vernier'+side,mount,rig['point']((0,-3,0)))
    pipe(mount,'Jetpack_Collar',dark,(0,2.8,0),(0,-1.8,0),3.1,3.69)
    pipe(mount,'Jetpack_Cowl',iron,(0,2.2,0),(0,-2.4,0),2.95,3.78)
    pipe(nozzle,'Jetpack_End',light,(0,.36,0),(0,-.5,0),2.7)
    pipe(nozzle,'Jet_Exhaust',light,(0,0,0),(0,-6.9,0),2.18,1.43,6)
    pipe(nozzle,'Jet_Core',white,(0,0,0),(0,-3.9,0),2.45,1.2,6)
    for i,r in enumerate([1.43,1.1,.73]):
        box(nozzle,'Jet_Spark',light,(0,-8.1-2.64*i,0),(2*r,1.6*r,2*r),.08)


def assemble(frame,joints,bones):
    if frame!='standard':
        raise ValueError('Heron A requires the approved SD-02 standard frame')
    for key,value in paint.items():
        color(key,value)
    helmet(bones['neck'])
    torso(bones['waist'],bones['Hull'],joints['hipR'][1])
    for side,s in [('L',-1),('R',1)]:
        def b(name):return bones[name+side]
        def d(a,c):return tuple(y-x for x,y in zip(joints[a+side],joints[c+side]))
        shoulder(b('pauldron'),b('booster'),s)
        arm(b,d,s)
        leg(b,d,s)

