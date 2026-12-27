"""Velka developer mannequins. Run in Blender 4.5, each contour in socket-local U."""
from pathlib import Path
import bpy, json, runpy

out = Path(__file__).resolve().parent
# This module also runs as armor.py in both draft and published packages.
root = next(p for p in out.parents if (p/'scripts/blender/humanoid-plates.py').is_file())
tools = runpy.run_path(str(root / 'scripts/blender/humanoid-plates.py'))
color, box, shell, slab, pipe = [tools[k] for k in ('color','box','shell','slab','pipe')]
paint = dict(steel='494557',mask='171523',joint='2c2537',crimson='da243d',ivory='fff1d4',
             ion='64ffd5',gold='ffc75b')
red, white, ink, iron, dark, light = 'crimson','ivory','mask','steel','joint','ion'

def pivot(name, pos):
    o = bpy.data.objects.new(name,None)
    bpy.context.scene.collection.objects.link(o)
    x,y,z = pos
    o.location = (x,-z,y)
    return o

def plate(parent, name, tone, points, depth, bevel=.36):
    slab(parent,name,tone,points,(0,0,-depth),bevel)

def helmet():
    # Small cheek-to-cheek span, separate the crest and swept ears from the mask.
    b = bones['neck']
    shell(b,'Chin',iron,[(-2,6,10,0,1),(1,11,13,0,1),(5,13,14,0,1)],.33)
    shell(b,'Visor',ink,[(0,10,14,0,1),(4,17,18,0,1),(9,16,16)],.34)
    shell(b,'Casque',red,[(5,18,17,0,-1),(9,19,18,0,-1),(13.5,11,12,0,-1)],.48)
    plate(b,'Bevor',iron if heavy else white,[(-3,1,9),(0,2,10),(3,1,9),(1.6,-2,9),(0,-3,9),(-1.6,-2,9)],4,.22)
    if heavy:
        shell(b,'Forehead',red,[(6,18,19,0,2),(9,21,20,0,1),(12,17,15)],.6)
        box(b,'Scanner',iron,(0,13,-3),(9,5,12),1)
        box(b,'Lamp','gold',(0,13,3.2),(5,1.7,1),.22)
    elif lean:
        plate(b,'Prow',red,[(-5,10,7),(0,5,11),(5,10,7),(0,14,3)],5,.33)
        plate(b,'Spine',white,[(-1.5,10,8),(0,16,-5),(1.5,10,8),(0,7,10)],5,.12)
    else:
        plate(b,'Keel','gold',[(-1.9,10,10),(0,28,3),(1.9,10,10),(0,6,11.3)],3.5,.16)
    for s in [-1,1]:
        plate(b,'Eye',light,[(s*.62,4.2,11.2),(s*7.4,6.1,8.8),(s*6.6,3,9.3),(s*.85,1.6,11)],2,.08)
        plate(b,'Brow',white if heavy else red,[(0,4.5,11.5),(s*8.5,6.5,9),(s*8,9,8),(0,7,11.8)],3,.17)
        plate(b,'Jaw',iron,[(s*3,1,8.9),(s*7.5,3.8,8),(s*8.5,-.1,5),(s*4,-2,7.4)],6)
        pipe(b,'Ear',dark,(s*6,5,-2),(s*10,5,-2),4.3)
        if heavy:
            box(b,'Gorget',iron,(s*10,2,-2),(5,9,15),1.5)
        elif lean:
            plate(b,'Fin',red,[(s*6,4,4),(s*9,10,0),(s*14,21,-11),(s*11,7,-7)],3,.22)
            plate(b,'Edge',white,[(s*6,5,6),(s*9,8,4),(s*14,20,-10)],2,.12)
        else:
            plate(b,'Horn',white,[(s*1,5,11),(s*19,18,1),(s*9,6,8)],3,.18)
            plate(b,'Temple',red,[(s*7,4,6),(s*9,10,2),(s*11,15,-9),(s*11,3,-4)],4)
    for obj in b.children:
        if obj.type != 'MESH':
            continue
        for vertex in obj.data.vertices:
            vertex.co.x *= 1.04 if heavy else (.86 if lean else .94)
            vertex.co.y *= .9 if lean else .96

def cuirass():
    b = bones['waist']
    w,d = (60,36) if heavy else ((35,22) if lean else (43,27))
    z = d*.52
    shell(b,'Spine',dark,[(-11,w*.52,d*.55),(-2,w*.46,d*.55),(7,w*.59,d*.7),(18,w*.76,d*.69)],.6)
    shell(b,'Carapace',iron,[(1,w*.53,d*.68,0,1),(8,w*.94,d*.94),(15,w,d),(19,w*.7,d*.68)],.8)
    shell(b,'Plastron',red,[(4,w*.52,d*.77,0,2),(11,w,d,0,2),(15,w*.97,d*.91,0,1),(17,w*.73,d*.67)],.56)
    shell(b,'NeckSeal',dark,[(15,21,19),(18,20,20),(21,14,14)],.45)
    box(b,'Pack_Spine',dark,(0,11,-d*.44),(w*.65,21,10),2.2)
    box(b,'Pack_Cover',red,(0,12,-d*.44-4),(w*.48,17,7),1.6)
    for y in [8,12,16]:
        box(b,'Pack_Louvre',iron,(0,y,-d*.44-7.5),(w*.34,2,2),.38)
    for s in [-1,1]:
        box(b,'Collar',iron,(s*w*.32,17,-4),(7,7,d*.6),1.5)
        plate(b,'Breast',white,[(s*3,13,z+2),(s*w*.45,19,z*.62),(s*w*.4,12,z*.83),(s*4,7,z+3)],7)
        plate(b,'Rib',dark,[(s*5,7,z+2),(s*w*.4,12,z*.8),(s*w*.34,5,z*.72),(s*5,2,z*.78)],6)
        box(b,'Vents',iron,(s*w*.235,6,z),(w*.22,2,3),.4,(0,s*22,s*21))
        if heavy:
            box(b,'Catch','gold',(s*19,11,z*.86),(7,2,2),.36,(0,s*24,0))
            pipe(b,'Loop',iron,(s*16,7,13),(s*16,1,12),1.8)
        elif not lean:
            plate(b,'Trim','gold',[(s*8,9,z+1.7),(s*18,13,z*.88),(s*10,8,z+1.4)],2,.1)
    if heavy:
        box(b,'Intake',ink,(0,10,z),(18,13,8),1.7,(9,0,0))
        for x in [-5,0,5]:
            box(b,'Cell',light,(x,10,z+4.3),(2.6,8,2),.44,(9,0,-10))
    else:
        plate(b,'Socket',ink,[(-7,13,z+3),(7,13,z+3),(4,4,z+1),(0,2,z),(-4,4,z+1)],6)
        plate(b,'Cell',light,[(-4,11,z+3.8),(4,11,z+3.8),(2,6,z+2),(0,5,z+1.8),(-2,6,z+2)],2)
    h = pos['hipR'][1]
    a = pos['hipR'][0]
    box(bones['Hull'],'Belt_Brace',dark,(0,h,0),(2*a+9,12,18),3)
    plate(bones['Hull'],'Belt_Buckle',white,[(-7,h+5,10),(7,h+5,10),(4,h-4,13),(0,h-8,12),(-4,h-4,13)],7,.75)
    box(bones['Hull'],'Belt_Badge','gold' if not lean else red,(0,h+3,11.4),(8,3.5,2),.46,(-16,0,0))

def limb(side,s):
    def b(name): return bones[name+side]
    def p(x,y,z): return (s*x,y,z)
    def vec(a,c):
        return tuple(y-x for x,y in zip(pos[a+side],pos[c+side]))
    cap=b('pauldron')
    k = 1.26 if heavy else (.8 if lean else .96)
    pipe(b('shoulder'),'Humerus',dark,(0,0,0),vec('shoulder','elbow'),6*k,5*k)
    if heavy:
        box(b('shoulder'),'Sleeve',iron,p(5,-10,-6),(15,16,16),2.6,(32,0,s*21))
        shell(cap,'Mantle',red,[(-7,28,29,s*3,0),(1,37,32,s*3,0),(10,32,28,s*2,0),(14,21,19,0,0)],1)
        shell(cap,'Bastion',white,[(-7,10,21,s*12,-1),(0,15,31,s*14,0),(8,14,28,s*12,0),(12,9,17,s*8,0)],.82)
        plate(cap,'Port',dark,[p(-8,7,14),p(8,7,14),p(10,0,16),p(-6,0,16)],7)
        box(cap,'Signal','gold',p(1,4,15.4),(10,2.5,2),.3)
        pipe(cap,'Boss',iron,p(16,3,0),p(21,3,0),7)
        pipe(cap,'Hub',ink,p(20,3,0),p(22,3,0),4.7)
    else:
        shell(cap,'Joint',iron,[(-6,18,19),(2,22,22),(8,14,14)],.65)
        if lean:
            plate(cap,'Mantle',red,[p(-10,3,7),p(-4,10,8),p(15,12,-4),p(10,-1,6),p(0,-6,10),p(-7,-3,9)],14,.68)
            plate(cap,'Lip',white,[p(-1,-3,11),p(10,1,7),p(10,-2,7),p(0,-6,10)],14,.4)
            plate(cap,'Vane',red,[p(5,7,-4),p(15,12,-4),p(17,10,-21),p(9,4,-14)],3)
            for x in (2,5):
                box(cap,'Stripe',white,p(x,4,9-.53*x),(1.55,6,2),.2,(0,s*22,-s*26))
        else:
            shell(cap,'Mantle',red,[(-4,23,21,s,0),(1,31,26,s*2,0),(8,26,25,s*2,0),(12,15,16,s,-1)],.77)
            shell(cap,'Epaulette',white,[(-4,12,19,s*11,0),(0,19,24,s*10,0),
                  (6,17,21,s*9,0),(10,10,14,s*7,0)],.7)
            plate(cap,'Escutcheon',red,[p(-11,6,9),p(-6,11,9),p(5,9,12),p(7,-3,13),p(2,-7,12),p(-8,-2,10)],9,.54)
            plate(cap,'Chevron','gold',[p(-7,5,12),p(0,1,14),p(4,5,14),p(1,-3.5,14)],2,.14)
        box(b('shoulder'),'Sleeve',iron,p(2,-8,-3),(10*k,9*k,11*k),1.4,(14,0,s*19))
    e=b('elbow')
    x,y,z=vec('elbow','wrist')
    pipe(e,'Pin',dark,p(-6*k,0,0),p(6*k,0,0),6*k)
    pipe(e,'Radius',iron,(0,0,0),(x,y,z),5*k)
    shell(e,'Gauntlet',red,[(y,10*k,11*k,x,z),(y*.72,16*k,16*k,x*.72,z*.72),(y*.29,17*k,18*k,x*.29,z*.29),(1,10*k,12*k)],.72)
    box(e,'Guard',white if heavy else iron,(x*.54+s*6*k,y*.54,z*.54),(5*k,12*k,13*k),1.4,(-43 if heavy else -6,0,s*16))
    box(e,'Slot',light,(x*.54+s*8.5*k,y*.54,z*.54),(1.4,3,8),.34,(-43 if heavy else -6,0,s*16))
    pipe(b('wrist'),'Cuff',dark,(0,2,0),vec('wrist','grip'),5*k)
    hand=b('grip')
    box(hand,'Hand_Palm',dark,(0,0,0),(10*k,10*k,10*k),1.4)
    box(hand,'Hand_Plate',red,p(4*k,0,0),(4*k,9*k,10*k),1.1)
    for i in [-1,0,1]:
        box(hand,'Hand_Finger',iron,p(-1,-3.6*k,3*k*i),(8*k,4*k,2.9*k),.56)
    box(hand,'Hand_Thumb',iron,p(-4*k,1,3*k),(4*k,6*k,5*k),.9,(0,10*s,s*25))

    hip,knee,ankle=b('hip'),b('knee'),b('ankle')
    x,y,z=vec('hip','knee')
    pipe(hip,'Thigh',dark,(0,0,0),(x,y,z),7*k,6*k)
    box(hip,'Belt_Side',red,p(7*k,-3,-1),(9*k,14*k,16*k),2,(0,0,s*25))
    plate(hip,'Belt_Flap',red,[p(-1,3,9),p(8,2,9),p(15*k,-8,10*k),p(1,-9,13*k)],7,.7)
    box(hip,'Belt_Signal','gold',p(7,-4,10*k+1.8),(6,2.3,1.4),.33,(-16,s*11,s*9))
    if lean:
        plate(hip,'Belt_Spur',red,[p(7,6,2),p(11,0,5),p(18,-10,-17),p(8,-2,-13)],4)
    shell(hip,'Quads',iron,[(y*.83,13*k,15*k,x*.83,z*.83),(y*.49,15*k,16*k,x*.49,0),(-6,13*k,15*k)],.65)
    if lean:
        plate(hip,'Chevron',red,[p(-4,-9,6),p(8,-7,4),p(8,-17,6),p(1,-20,8)],5)
    else:
        box(hip,'Inlay',red,(x*.66,y*.54,6*k),(10*k,9*k,5*k),1.45,(10,s*10,s*10))
    shell(hip,'Cuisse',red,[(y+3,14*k,15*k,x,z),(y+9,19*k,21*k,x,z+1),(y+14,14*k,16*k,x,z)],.69)
    box(hip,'Kneecap',dark,(x,y+4,z+8*k),(13*k,14*k,8*k),2,(16,0,0))
    plate(hip,'Knee',iron if heavy else red,[(x+s*i*k,y+4+j*k,z+f*k) for i,j,f in
        [(-6,6,13),(0,8,14),(6,6,13),(4,-4,12),(0,-7,12),(-4,-4,12)]],5,.48)
    box(hip,'Knee_Signal','gold' if not lean else white,(x,y+5,z+13.8*k),(4*k,6*k,1.5),.5,(9,0,0))
    x,y,z=vec('knee','ankle')
    pipe(knee,'Hub',dark,p(-7*k,0,0),p(7*k,0,0),6*k)
    shell(knee,'Greave',dark,[(y-2,9*k,13*k,x,z),(y*.56,15*k,18*k,x*.56,0),(-3,16*k,21*k,0,-1),(2,14*k,15*k)],.75)
    shell(knee,'Sabatons',iron if lean else white,[(y-2,10*k,14*k,x,z+2),(y*.6,16*k,20*k,x*.56,1),
          (-4,19*k,21*k,0,1),(1,18*k,18*k,0,0)],.53)
    plate(knee,'Shin',red if lean else white,[p(-6*k,-4,12*k),p(6*k,-4,12*k),
          p(5*k,y+1,10*k),p(3,y-3,9*k)],7,.42)
    box(knee,'Heel',iron,(0,-6,-9*k),(10*k,9*k,6*k),1.2,(13,0,0))
    pipe(ankle,'Hinge',dark,p(-6*k,0,0),p(6*k,0,0),5*k)
    if heavy:
        shell(ankle,'Sole',dark,[(-12,18,26,0,5),(-8,20,29,0,5),(-3,17,23,0,4)],.75)
        box(ankle,'Foot',red,(0,-5,8),(18,10,23),2.2,(12,0,0))
        box(ankle,'Tip',iron,(0,-7,17),(14,6,7),1.3)
    else:
        shell(ankle,'Foot',dark,[(-10,8*k,14,0,5),(-6,13*k,20,0,4),(2,10*k,12)],.56)
        shell(ankle,'Toe',red,[(-11,3,5,0,14),(-6,10*k,13,0,10),(-2,11*k,13,0,6),(1,8*k,9,0,4)],.6)
    # The short Rampart nozzles require their own housing, not a scaled Flint jet.
    jet=b('jetMount')
    v=vec('jetMount','nozzle')
    def at(t):return tuple(t*i for i in v)
    pipe(jet,'Jetpack_Bracket',iron,p(-9,1,3),p(2,0,0),5,6)
    pipe(jet,'Jetpack_Rim',dark,at(-.65 if heavy else -.14),v,6.5,5.6)
    pipe(jet,'Jetpack_Casing',red,at(-.9 if heavy else -.22),at(.65),5.5,7.1)
    pipe(jet,'Jetpack_Band',white,at(.55),at(.76),7.24,6.7)

def assemble(frame, joints, pivots):
    global heavy, lean, pos, bones
    pos,bones=joints,pivots
    for key, value in paint.items():
        color(key,value)
    heavy,lean = frame=='heavy',frame=='light'
    helmet()
    cuirass()
    limb('L',-1)
    limb('R',1)

if __name__ == '__main__':
    profiles=json.loads((out/'profiles.json').read_text(encoding='utf8'))
    for frame in ('light','standard','heavy'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        guides=profiles[frame].copy()
        guides.update(Hull=(0,0,0),pauldronL=guides['shoulderL'],pauldronR=guides['shoulderR'])
        assemble(frame,guides,{key:pivot(key,xyz) for key,xyz in guides.items()})
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(out/(frame+'.blend')),compress=True)
        bpy.ops.export_scene.gltf(filepath=str(out/(frame+'.glb')),export_format='GLB',export_apply=True,export_yup=True,export_extras=False)
