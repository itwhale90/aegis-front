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


def plate(parent,name,tone,points,depth,bevel=.32):
    slab(parent,name,tone,points,(0,0,-depth),bevel)


def section(parent,name,tone,rows,bevel=.3):
    """Eight-corner cross sections with broad, flat facets."""
    def loop(y,w,d,x=0,z=0,q=.22):
        a,b=w/2,d/2
        e=min(w,d)*q
        return [(x+i,y,z+j) for i,j in [(e-a,b),(a-e,b),(a,b-e),(a,e-b),(a-e,-b),(e-a,-b),(-a,e-b),(-a,b-e)]]
    loft(parent,name,tone,[loop(*row) for row in rows],bevel)


def helmet(b):
    pipe(b,'Neck',dark,(0,-6,0),(0,3,0),5.2)
    section(b,'Chin',iron,[(-2.2,6.2,7,0,6.5),(-.9,7.4,9,0,6.25),(2.85,8.5,10,0,6.6)])
    section(b,'Mask',ink,[(0,11,13,0,1),(3.4,15.4,19,0,.9),(7,16,18.8,0,.7),(10,14,14,0,-1)])
    # The light wraps the two clipped corners of the mask. Leave the lower jaw visible.
    section(b,'Visor',light,[(3.4,10.2,9.4,0,6.15,.17),(5.05,11.45,10,0,5.9,.17)],.09)
    section(b,'BrowSeal',ink,[(5.1,15,19,0,1.2),(6.1,17,20,0,1)])
    section(b,'Casque',white,[(5.75,16.6,20.5,0,1,.17),(6.8,17,20.7,0,1,.17),
                              (12.2,14.3,12.5,0,-3.4,.23),(12.8,11.7,10.4,0,-3.6,.16)])
    # Raised white crown and inset scanner opening on the sloped brow.
    section(b,'Crown_Seal',dark,[(10.15,9.2,13.7,0,-.55),(11.6,10.4,13.2,0,-1)],.17)
    section(b,'Crown',white,[(11.45,10.8,14.8,0,-1),(13.4,10.6,12,0,-2),(13.8,9,10,0,-2.5)],.21)
    box(b,'Occiput',iron,(0,4,-8.1),(12,9,5),1.3)
    for s in (-1,1):
        plate(b,'Cheek',iron,[(s*3.9,-1,9.5),(s*7.6,1.5,6.9),(s*7.6,5.5,6.9),(s*4.2,2,9.5)],6,.22)
        plate(b,'Casque_Temple',white,[(s*4.8,6.1,11.45),(s*8.6,8.6,1.3),(s*7.8,11,-2.4),(s*5.9,11.7,3.6)],4,.16)
        pipe(b,'Ear',dark,(s*6,5,-1.9),(s*8.6,5,-1.9),4.55,n=12)
        pipe(b,'Ear_Rim',iron,(s*8.5,5,-1.9),(s*9.5,5,-1.9),3.8,3.5,12)
        pipe(b,'Ear_Axis',dark,(s*9.4,5,-1.9),(s*9.7,5,-1.9),2.05,n=12)
    box(b,'Antenna_Base',iron,(-7.4,8.6,-5.7),(3.5,5,4),.48)
    box(b,'Antenna',dark,(-8.8,14.4,-6.8),(2.25,15.6,2.8),.28,(-10,0,10))
    box(b,'Antenna_Light',light,(-9.58,18.9,-6.2),(1.1,3.5,.55),.08,(-10,0,10))


def torso(b,hull,h):
    section(b,'Spine',dark,[(-12,17,14),(-5,17,14),(4,20,18),(15,34,20)],.5)
    for y,w in [(-6,13),(-2,15),(2,19)]:
        box(b,'Abs',iron,(0,y,7.3),(w,3.1,5),.62,(-7,0,0))
    section(b,'Chest_Frame',dark,[(0,24,20),(7,38,25),(16,39,22),(19,26,17)],.52)
    section(b,'Chest_Plate',white,[(3,23,19,0,2.4),(6.7,30,23,0,2.4),(11.4,41,26,0,2.7),
                                    (14,40,23,0,1.6),(18,29,19,0,.5)],.42)
    plate(b,'Chest_Groove',ink,[(-4.1,12,16.4),(4.1,12,16.4),(4.2,5,15),(3,3,14),(-3,3,14),(-4.2,5,15)],7,.22)
    plate(b,'Chest_Latch',blue,[(-3.15,11.1,17),(3.15,11.1,17),(2.85,4,15.45),(-2.85,4,15.45)],3,.28)
    section(b,'Collar',dark,[(15.5,22,18),(19,19,16),(20,15,13)])
    for s in (-1,1):
        # Rear collar uprights sit behind the jaw to leave room for the aiming turn.
        box(b,'Gorget',white,(s*12,18.4,-3.5),(6.7,6.4,14),1.25,(15,0,-10*s))
        # A folded cheek on each half leaves the central locking tab clear.
        plate(b,'Chest_Fold',white,[(s*4.2,12.1,16.25),(s*10,17.9,10.7),(s*15,16.4,10.7),
                                      (s*18.7,12.6,10.8),(s*14,7.8,14.7),(s*5.9,6.2,15.3)],4,.22)
        plate(b,'Chest_Rib',white,[(s*10,4.3,9),(s*15,2,6.4),(s*20,7.5,5),(s*19,12,6),(s*13,9.8,11.7)],10,.4)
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
    def face(x,y,lift=0):return p(x,y,13.7-.32*x-.2*y+lift)
    edges=[(-10,5),(-6,11),(9,11),(15.5,2),(15.5,-.5),(10,0),(3,-3.5),(-8,-.8)]
    front=[face(x,y) for x,y in edges]
    middle=[p(x,y+1,-3) for x,y in edges]
    back=[p(x*.85,y*.8,-11) for x,y in edges]
    loft(cap,'Mantle',blue,[front,middle,back],.56)
    plate(cap,'Underwing',white,[face(x,y,-1.3) for x,y in
       [(-8,1),(10,2),(15,-5.4),(15,-7.5),(10,-5.5),(4,-9),(-6,-5)]],19,.5)
    for path in crest:
        plate(cap,'Roen', 'gold',[face(3+(u-16)*.39,4.25+(16-v)*.35,.14) for u,v in path],.28,0)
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

def arm(b,d,s):
    def p(x,y,z):return (s*x,y,z)
    u,e,w,h=b('shoulder'),b('elbow'),b('wrist'),b('grip')
    pipe(u,'Humerus',dark,(0,0,0),d('shoulder','elbow'),5.2,4.1)
    box(u,'Sleeve',white,p(3.4,-8,-3),(11.5,8,12),1.25,(14,0,s*19))
    pipe(e,'Elbow_Pin',dark,p(-5.4,0,0),p(5.3,0,0),5.1)
    pipe(e,'Elbow_Cap',iron,p(5.2,0,0),p(6.2,0,0),4.2,3.8)
    pipe(e,'Elbow_Hub',dark,p(6,0,0),p(6.5,0,0),2.6)
    x,y,z=d('elbow','wrist')
    pipe(e,'Radius',dark,(0,0,0),(x,y,z),4.5)
    section(e,'Bracer',white,[(y+1,10,10,x,z),(y+4,13,13,x*.8,z*.8),
                               (-5,13,15,x*.36,z*.36),(-2,10,11,x*.24,z*.24)],.5)
    box(e,'Cuff',white,(x,y+1,z),(10,4.1,10),.86,(-11,0,16*s))
    pipe(w,'Wrist',dark,(0,1,0),d('wrist','grip'),4.1)
    box(h,'Hand_Palm',dark,p(1.1,0,0),(6.3,8.7,9.2),1.05)
    box(h,'Hand_Plate',iron,p(4.4,.3,-2.1),(2.5,7.7,5.4),.78,(0,-s*8,0))
    for i in (-1,0,1):
        box(h,'Hand_Finger',iron,p(1.1,i*2.8,3.2),(8.5,2.47,4.7),.48,(0,-s*12,0))
        box(h,'Hand_Fold',dark,p(-2.8,i*2.8,1.5),(2.9,2.6,4.1),.5)
    box(h,'Hand_Thumb',iron,p(-2.9,1.6,-2),(3,4,5.5),.74,(15,s*11,20*s))


def leg(b,d,s):
    def p(x,y,z):return (s*x,y,z)
    hip,knee,foot=b('hip'),b('knee'),b('ankle')
    x,y,z=d('hip','knee')
    pipe(hip,'Femur',dark,(0,0,0),(x,y,z),6.8,6)
    section(hip,'Thigh',iron,[(-23,13,15,x*.8,z),(-13,16,18,x*.5,0),(-3,13,13)],.65)
    plate(hip,'Skirt',white,[p(7,2,5),p(10,1,4),p(14,-8,2),p(13,-11,2),p(8,-6,4)],14,.46)
    section(hip,'Cuisse',white,[(-18,10,11,x*.75,0),(-15,15,16,x*.5,0),
                                (-10,15,17,x*.4,.6),(-8,12,13,x*.35,0)],.58)
    plate(hip,'Hip_Flap',white,[p(-4,-8,9),p(2,-6,9.6),p(7,-9,9.4),p(7,-12,9.9),
                                  p(4,-15,11.3),p(-2,-15,11.3),p(-4,-13,10.8)],5,.42)
    section(hip,'KneeSeal',dark,[(y,13,15,x,z),(y+9,17,17,x,z+1),(y+16,13,14,x,z)],.52)
    plate(hip,'Knee',blue,[(x+s*i,y+j,z+f) for i,j,f in
       [(-5.5,15,10),(5.5,15,10),(6,10,13),(4,0,11),(0,-1,11),(-4,0,11),(-6,10,13)]],8,.7)
    pipe(knee,'KneePivot',dark,p(-7,0,0),p(7,0,0),5.8)
    pipe(knee,'KneeRim',iron,p(6,0,0),p(7.5,0,0),4.4)
    x,y,z=d('knee','ankle')
    pipe(knee,'Tibia',dark,(0,0,0),(x,y,z),5.4,4.6)
    section(knee,'Greave',white,[(y+1,9,10,x,z+1),(-6,15,15,x*.64,0),
                                 (-1,16,17,0,-.5),(3,13,15,0,-1)],.55)
    plate(knee,'Shin',white,[p(-5,-1,10),p(5,-1,10),p(6,y+1,8),p(0,y+1,8)],5,.34)
    for i in range(2):
        box(knee,'Shin_Slot',ink,p(.65,-4-i*1.8,9.62-i*.32),(5,.95,.6),.1,(-10,0,0))
    box(knee,'Calf',iron,p(1,-6,-6),(9,8,7),1.1)
    pipe(foot,'Hinge',dark,p(-5.6,0,0),p(5.6,0,0),4.4)
    pipe(foot,'Ankle_Pin',iron,p(5.5,0,0),p(6.5,0,0),3.2,2.8)
    section(foot,'Sole',dark,[(-11,8,18,0,4),(-8,11,20,0,4),(-3,11,15,0,2),(0,8,9)],.52)
    section(foot,'Toe',iron,[(-11,6,5,0,12),(-8,9,9,0,9.8),(-5,10,8,0,7)],.39)
    section(foot,'Instep',white,[(-6.5,9,12,0,5.5),(-3,11,13,0,4.5),(.5,8,10,0,3.3)],.39)
    jet=b('jetMount')
    v=d('jetMount','nozzle')
    def at(t):return tuple(k*t for k in v)
    pipe(jet,'Jetpack_Bracket',iron,p(-7,0,4),p(0,0,0),4.7,5.1)
    pipe(jet,'Jetpack_CoreShell',dark,at(-.23),at(.98),5.4,4.8)
    pipe(jet,'Jetpack_Shroud',white,at(-.13),at(.29),5,6)
    pipe(jet,'Jetpack_Band',iron,at(.28),at(.51),6.1,5.3)
    pipe(jet,'Jetpack_Rim',iron,at(.63),v,4.9,5.65)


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

