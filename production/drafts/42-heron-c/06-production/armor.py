"""Roen 42C. Socket-local knight plate kit, U; X lateral, Y up, Z front."""
from pathlib import Path
import json
import runpy

root = next(p for p in Path(__file__).resolve().parents if (p/'scripts/blender/humanoid-plates.py').is_file())
tools = runpy.run_path(str(root/'scripts/blender/humanoid-plates.py'))
color, box, shell, slab, pipe, loft = [tools[k] for k in ('color','box','shell','slab','pipe','loft')]
paint = dict(steel='494557',mask='171523',joint='2c2537',crimson='3455b8',ivory='f2f0e9',
             ion='24efff',gold='e8bc60')
blue, white, ink, iron, dark, light = 'crimson','ivory','mask','steel','joint','ion'
crest = json.loads((root/'art/factions/marks.json').read_text(encoding='utf8'))['duchy']['paths']

def plate(parent,name,tone,pts,depth,bevel=.15):
    return slab(parent,name,tone,pts,(0,0,-depth),bevel)

def reflect(sign,pts):
    return [(sign*x,y,z) for x,y,z in pts]

def helmet(b):
    # Folded shell. A recessed black face supports the cyan T on both slopes.
    shell(b,'Chin',dark,[(-2,5,6,0,5),(2,12,15,0,2),(6,15,16,0,1)],.28)
    shell(b,'Helm',iron,[(0,12,12,0,-2),(7,14,13,0,-2),(11,9,11,0,-3)],.36)
    loft(b,'Casque',white,[
        [(0,5.6,13.1),(7.9,6.2,4.2),(8.4,4,-7),(0,3,-10.5),(-8.4,4,-7),(-7.9,6.2,4.2)],
        [(0,9.6,10.7),(8.5,9,2.3),(9.2,10,-10),(0,9,-11),(-9.2,10,-10),(-8.5,9,2.3)],
        [(0,12,5.9),(4.4,11,1),(5,12,-9),(0,13,-10),(-5,12,-9),(-4.4,11,1)]
    ],.22)
    # A continuous tall fore-and-aft blade, sharpened to the tip of the brow.
    loft(b,'Spine',white,[
        [(-2.4,10,-7),(-.3,16.7,-7),(.3,16.7,-7),(2.4,10,-7)],
        [(-2.3,10.6,4.7),(-.28,14,4.7),(.28,14,4.7),(2.3,10.6,4.7)],
        [(-1.5,8.3,10.5),(-.22,10.8,10.5),(.22,10.8,10.5),(1.5,8.3,10.5)],
        [(-.42,5.8,13.1),(-.16,6.5,13.1),(.16,6.5,13.1),(.42,5.8,13.1)]
    ],.09)
    for s in (-1,1):
        plate(b,'Jaw',iron,reflect(s,[(4,0,6),(8,2,5),(8.2,5,-2),(7,-1,-3)]),4)
        slab(b,'Temple',white,reflect(s,[(7.3,6.8,5.4),(9.2,9.8,-8.5),(8.85,4.6,-5),(7.55,2.5,4.2)]),(-s*2.5,0,0),.15)
        slab(b,'Inlet',dark,reflect(s,[(8.33,5.1,.4),(8.77,6.2,-3.3),(8.74,5.2,-3.3),(8.33,4.1,.4)]),(-s*1,0,0),0)
        plate(b,'Visor',ink,reflect(s,[(0,6.25,11.9),(7,7.1,6),(6,2.2,6),(0,-.9,11.1)]),3)
        plate(b,'Eye',light,reflect(s,[(0,4.92,11.95),(5.95,5.42,6.95),(5.65,4.35,7.15),(0,3.74,11.87)]),.45,.03)
    plate(b,'Eye',light,[(-.61,4.8,12),(.61,4.8,12),(.36,.3,11.46),(-.36,.3,11.46)],.95,.03)

def chest(b):
    shell(b,'Spine',ink,[(-11,18,15),(-5,20,16),(3,25,21),(13,31,19)],.6)
    for i in (-4,0,4):
        shell(b,'Abdomen',dark,[(i-2,21+i*.56,18),(i+1,23+i*.56,20)],.36)
    shell(b,'CoreArmor',iron,[(1,24,19),(9,42,26),(16,42,24),(19,31,18)],.75)
    shell(b,'NeckSeal',ink,[(16,18,16),(20,19,17),(23,13,13)],.25)
    shell(b,'Breastbone',white,[(0,2,4,0,14),(12,13,11,0,14.5),(17,16,10,0,12),(19,15,7,0,10)],.19)
    for s in [-1,1]:
        plate(b,'Collar',white,reflect(s,[(0,18,16),(9,22,12),(12,20,12),(8,13,15),(0,11,20)]),4)
        loft(b,'Gorget',white,[
            reflect(s,[(8,18,10),(14,17,6),(16,17,-6),(10,18,-12),(8,18,-9),(10,17,1)]),
            reflect(s,[(8,22,10),(13,24,5),(14,24,-7),(9,24,-12),(8,24,-10),(11.5,24,1)])
        ],.18)
        plate(b,'Rib',white,reflect(s,[(8,1,11),(17,2,8),(22,9,4),(17,13,10)]),14,.5)
        plate(b,'Pectoral',blue,reflect(s,[(2,1,16),(5,12,18.5),(16,15,11),(16,7,12)]),6,.22)
        plate(b,'PectoralEdge',white,reflect(s,[(5,11.65,18.8),(15.7,14.3,11.8),(15,17,10),(8,14,16.4)]),5,.18)
    box(b,'Back',dark,(0,12,-13),(30,18,10),2)
    box(b,'Pack',blue,(0,12,-18),(22,14,5),1.35)
    box(b,'Exchanger',ink,(0,12,-20),(15,10,3),.85)
    for y in (9,12,15):
        box(b,'Fin',iron,(0,y,-21.6),(14,1.55,1.4),.22)

def pack(b,s):
    # Twin sensor nacelles; local origin is the booster pivot.
    pipe(b,'Yoke',dark,(-s*15,-18,1),(-s*3,-15,0),4)
    pipe(b,'Pylon',iron,(-s*6,-16,0),(-s*6,-1,0),3.7)
    # Nest the sensors inside the shoulder line while preserving the mount axes.
    box(b,'PackBase',dark,(0,-2,0),(14,7,17),1.4)
    box(b,'Housing',iron,(0,2,0),(15,10,18),1.5)
    box(b,'Cowl',white,(0,5,1),(15.5,6,18),1.2,(8,0,0))
    box(b,'Service',ink,(0,8.1,-1),(7.2,.7,5),.3,(8,0,0))
    box(b,'PackEye',ink,(0,1,9),(13,7.7,3),.8,(8,0,0))
    box(b,'PackLens',light,(0,1,10.6),(8,3.6,.8),.24,(8,0,0))
    pipe(b,'Duct',dark,(0,1,-8),(0,1,-11),5.1,4.5)
    pipe(b,'DuctBore',ink,(0,1,-11),(0,1,-11.6),3.5)

    for part in b.children:
        if part.type!='MESH' or part.name.startswith(('Yoke','Pylon')):continue
        part.location.x-=s*6
        part.scale.x=.88
        part.scale.z=.86

def mantle(b,s):
    shell(b,'Joint',dark,[(-7,15,17),(0,21,21),(7,16,16)],.5)
    # Plate face sits on z=14 - .21x - .27y in outboard coordinates.
    def panel(x,y,rise=0):
        return (s*x,y,14-.21*x-.27*y+rise)
    face=[panel(x,y) for x,y in [(-11,9),(4,12),(17,2),(9,2),(2,-5),(-10,-1)]]
    loft(b,'Mantle',blue,[
        face,
        reflect(s,[(-10,13,-1),(6,14,-2),(17.3,2,-1),(10,2,-1),(1,-4,-1),(-11,2,-1)]),
        reflect(s,[(-8,9,-11),(4,10,-14),(13,2,-14),(8,1,-14),(1,-3,-12),(-9,1,-11)])
    ],.28)
    for outline in crest:
        plate(b,'Insignia','gold',[panel(-2.4+(x-16)*.355,3.9+(16-y)*.32,.23) for x,y in outline],.36,0)
    # Two lower feather layers taper in both depth and height.
    for name,mat,pts in [
        ('Wing',blue,[(0,3,11),(10,5,6),(17.45,-11,3),(7,-5,9),(0,-7,11)]),
        ('Quill',white,[(0,-3,10),(9,-3,4),(14.7,-18.4,4),(6,-10,7),(2,-11,9)])
    ]:
        ridge=[(x+.1,y+.3,z-.65) if i==2 else (x+1,y+1,-2) for i,(x,y,z) in enumerate(pts)]
        aft=[(x-4.4,y+6,-6) if i==2 else (x-1,y+1,-z-1) for i,(x,y,z) in enumerate(pts)]
        loft(b,name,mat,[reflect(s,pts),reflect(s,ridge),reflect(s,aft)],.18)

def arms(b,s,vec):
    a,e,w,h=map(b,['shoulder','elbow','wrist','grip'])
    pipe(a,'Humerus',dark,(0,0,0),vec('shoulder','elbow'),5.9,4)
    box(a,'Sleeve',white,(s*2,-6,-2.5),(11,9,12),1.3,(18,0,s*18))
    pipe(e,'Elbow',dark,(-6,0,0),(6,0,0),5)
    pipe(e,'Pin',iron,(s*6,0,0),(s*6.8,0,0),3.1)
    pipe(e,'Radius',ink,(0,0,0),vec('elbow','wrist'),4.3)
    shell(e,'Vambrace',white,[(-14,10,11,s*4,3),(-11,14,14,s*3,2),(-5,15,14,s*1.5,1),(-2,11,10,s,0)],.37)
    plate(e,'Spur',white,reflect(s,[(6,-11,4),(10,-8,2),(12,1,-2),(8,-4,3),(5,-4,6)]),6)
    pipe(w,'Wrist',dark,(0,1,0),vec('wrist','grip'),4.55)
    box(h,'Palm',dark,(0,0,0),(8.6,8.6,10),1.3)
    box(h,'Metacarpal',iron,(s*4.1,.1,-1.85),(2.2,7.7,6.4),.95)
    for i in (-1,0,1):
        box(h,'Knuckle',iron,(s*4.1,i*2.72,3),(2.8,2.42,3.7),.47)
    for z in (-3.25,0,3.25):
        box(h,'Finger',iron,(-s*.6,-3.2,z),(7.7,4,3.1),.49)
        box(h,'Phalanx',iron,(-s*3.9,-1.4,z),(3.6,5,3.1),.55,(0,0,s*18))
    box(h,'Thumb',iron,(-s*3.7,2,2),(4,4,6),.94,(0,s*12,s*22))

def legs(b,s,vec):
    hip,knee,ankle=map(b,['hip','knee','ankle'])
    x,y,z=vec('hip','knee')
    pipe(hip,'Femur',dark,(0,0,0),(x,y,z),6.6,5.5)
    shell(hip,'Thigh',dark,[(-26,12,13,s*3,-1),(-19,14,14,s*2,-1),(-8,14,14,s,0)],.48)
    shell(hip,'ThighGuard',white,[(-13,10,11,s*2,0),(-11,14,15,s*2,0),(-8,13,14,s,0)],.5)
    # Hip faulds rotate with the femur. Their ridge is offset from the belt buckle.
    for name,pts,depth in [
        ('Flap',[(-4,1,10),(2,3,12),(8,-5,12),(3,-13,11),(-2,-8,12)],4),
        ('Skirt',[(2,3,10),(10,1,8),(16,-15,6),(8,-10,11)],6),
        ('Fin',[(6,3,4),(12,0,0),(20,-11,-4),(9,-5,3)],6),
        ('BackFlap',[(-4,2,-6),(7,2,-6),(9,-9,-8),(-2,-12,-9)],4)
    ]:
        plate(hip,name,white,reflect(s,pts),depth,.26)
    shell(hip,'KneeRail',dark,[(y+2,12,13,x,z),(y+7,15,17,x,z),(y+13,13,14,x,z)],.36)
    pipe(hip,'Patella',dark,(x-s*7,y+6,z),(x+s*7,y+6,z),5)
    pipe(hip,'KneePin',iron,(x+s*7,y+6,z),(x+s*7.8,y+6,z),3.2)
    loft(hip,'Knee',blue,[[(x+s*i,y+j,z+f) for i,j,f in ring] for ring in [
        [(-5.6,10,6),(-2,14,8),(5.8,11,6),(5,4,8),(0,-1,11),(-5,4,8)],
        [(-4,9,11),(-2,13.5,10.5),(5,9,10),(3,6,12),(0,-.8,12),(-3,6,12)]
    ]],.3)
    x,y,z=vec('knee','ankle')
    pipe(knee,'Axle',dark,(-6,0,0),(6,0,0),5.1)
    shell(knee,'Greave',dark,[(y-1,8,10,x,z),(y+4,10,12,x,0),(-1,14,15,0,0),(4,14,14,0,0)],.43)
    loft(knee,'Shin',blue,[reflect(s,ring) for ring in [
        [(-6.5,3,5),(-5.5,2,9),(0,-2,12),(6.5,3,8),(8,4,2),(0,3,1)],
        [(-5,-4,4),(-4,-5,8),(1,-6,11),(6,-5,8),(7,-4,2),(1,-4,0)],
        [(0,-12,3),(.4,-13,6),(3,-13,8),(5,-13,6),(5.5,-12,3),(3,-12,1)]
    ]],.18)
    plate(knee,'Slot',ink,reflect(s,[(2,-4.6,10.85),(3.6,-3.5,10),(4.8,-8,8.4),(3.3,-9.1,9.1)]),1,0)
    plate(knee,'Calf',white,reflect(s,[(5,1,1),(9,3,0),(10,-3,-1),(6,-6,-2)]),6.5,.36)
    pipe(ankle,'Hinge',dark,(-5.2,0,0),(5.2,0,0),4.7)
    pipe(ankle,'Bushing',iron,(s*5.1,0,0),(s*5.9,0,0),3.2)
    shell(ankle,'Foot',dark,[(-11,3,6,0,10),(-7,10,19,0,4),(0,10,12),(2,8,10)],.34)
    shell(ankle,'Toe',iron,[(-11,3,5,0,13),(-5,9,13,0,8),(-1,8,8,0,6)],.31)
    shell(ankle,'ToeCap',white,[(-2.5,7,5,0,8),(-1,10,10,0,6),(1,9,7,0,6)],.28)
    jet=b('jetMount')
    v=vec('jetMount','nozzle')
    def at(t): return tuple(i*t for i in v)
    pipe(jet,'Jetpack_Bracket',iron,(-s*9,1,6),(0,0,0),4.2)
    pipe(jet,'Jetpack_Aft',dark,at(-.05),v,5.8,5.25)
    pipe(jet,'Jetpack_Cowl',white,at(-.14),at(.58),4.3,6.5)
    pipe(jet,'Jetpack_Collar',blue,at(.59),at(.73),6.35,6)

def assemble(frame,joints,pivots):
    assert frame=='standard'
    for key,value in paint.items():
        color(key,value)
    helmet(pivots['neck'])
    chest(pivots['waist'])
    base=pivots['Hull']
    shell(base,'Hip',dark,[(49,17,14),(55,25,19),(62,22,16)],.52)
    plate(base,'Buckle',white,[(-3,55,12),(3,55,12),(1,46,13),(-1,46,13)],5,.22)
    for side,s in [('L',-1),('R',1)]:
        def b(name): return pivots[name+side]
        def vec(a,c): return tuple(y-x for x,y in zip(joints[a+side],joints[c+side]))
        pack(b('booster'),s)
        mantle(b('pauldron'),s)
        arms(b,s,vec)
        legs(b,s,vec)
