"""D04 Heron. Absolute axes +X screen right / +Y up / +Z forward, 100U height."""
from pathlib import Path
from math import sin,cos,radians
import runpy,json
root=Path(__file__).resolve().parents[5]
tools=runpy.run_path(str(root/'scripts/blender/humanoid-plates.py'))
box,slab,pipe,loft=[tools[k] for k in ('box','slab','pipe','loft')]
blue,white,ink,iron,dark,light='crimson','ivory','mask','steel','joint','ion'
paint={blue:'304eb5',white:'ead8c6',ink:'0d1024',iron:'434967',dark:'222640',light:'10e1ff','gold':'ffcb52'}
crest=json.loads((root/'art/factions/marks.json').read_text(encoding='utf8'))['duchy']['paths']

def shell(b,n,m,rows,r=.25):
    def ring(y,w,d,x=0,z=0,q=.2):
        a,c=w/2,d/2
        t=min(w,d)*q
        return [(x+i,y,z+j) for i,j in [(t-a,c),(a-t,c),(a,c-t),(a,t-c),(a-t,-c),(t-a,-c),(-a,t-c),(-a,c-t)]]
    loft(b,n,m,[ring(*row) for row in rows],r)

def front(b,n,m,points,depth,r=.18):
    slab(b,n,m,points,(0,0,-depth),r)

def helmet(b):
    # The neck stays at Y87. The shell begins at 90.4, with a long raked roof.
    pipe(b,'Neck',ink,(0,-3,0),(0,5,0),4.0,n=12)
    pipe(b,'Neck_Ring',iron,(0,.6,0),(0,1.8,0),4.4,n=12)
    shell(b,'Camera_Hull',dark,[(3.4,7.1,11.8,0,.25),(4.6,10.3,15.1,0,.18),(9.4,10.45,15.3,0,.1),(10.3,8.9,14,0,0)],.25)
    box(b,'UnderLens',ink,(0,4.65,6.9),(6.4,1.7,2.7),.43)
    box(b,'Sensor_Chin',iron,(0,4.24,8.12),(4,.7,.45),.13)
    for s in (-1,1):
        box(b,'Ear_Seal',ink,(s*5.51,6.88,-3.23),(3.28,5.51,7.76),.61)
        box(b,'Ear',iron,(s*5.8,7.08,-3.32),(2.59,4.7,7.63),.52)
        box(b,'Ear_Recess',ink,(s*7.08,7.12,-3.06),(.29,1.5,3.62),.11)
        box(b,'Ear_Latch',dark,(s*7.21,7.02,-3.08),(.14,.58,2.45),.06)
        box(b,'Temple',dark,(s*4.97,7.15,3.49),(.77,3.53,5.22),.23)
    pipe(b,'Optic_Gasket',ink,(0,7.17,6.1),(0,7.17,8.35),2.77,2.72,16)
    pipe(b,'Optic_Rim',iron,(0,7.17,8.32),(0,7.17,8.68),2.22,2.02,16)
    pipe(b,'Optic_Stop',ink,(0,7.17,8.66),(0,7.17,8.84),1.94,1.74,16)
    pipe(b,'MonoEye',light,(0,7.17,8.78),(0,7.17,9.10),1.54,1.34,16)
    pipe(b,'MonoEye_Glint',white,(-.6,7.8,9.09),(-.6,7.8,9.15),.31,n=8)
    shell(b,'Brow_Seal',ink,[(9,9.24,15,0,.42),(9.49,9.6,15.82,0,.44)],.1)
    shell(b,'Brow',white,[(9.34,8.75,15.62,0,.48,.12),(10,9.23,15.51,0,.5,.13),
                          (12.88,6.7,7.1,0,-1.43,.12),(13,6.05,6.72,0,-1.45,.1)],.12)
    box(b,'Back_Sensor',ink,(0,6.84,-7.3),(5,1.6,.95),.24)

def shoulder(b,s):
    # Static upper mantle. Arm swings underneath without turning the insignia with the rifle.
    shell(b,'Cap',dark,[(-3.5,7.8,10,s*.3),(-1.7,12.9,14.3,s*.1), (7.2,12.6,14.5,s*.05),(10.8,8.2,10,s*-.25)],.37)
    front(b,'Cap_Brow',iron,[(s*-5.9,7,7.45),(s*3,7,7.45),(s*4.78,9.7,5.7),(s*-3.8,10.35,5.3)],1.45,.17)
    box(b,'Cap_Slot',ink,(s*.18,3.87,7.22),(7.4,1.45,.57),.23)
    box(b,'Cap_Slot_Lip',iron,(s*.16,3.24,7.48),(6.1,.19,.15),.055)
    box(b,'Shoulder_Hinge',ink,(s*6.41,2.3,0),(2.8,10,7),.52)
    box(b,'Shoulder_Lock',iron,(s*6.49,2.4,3.5),(1.35,7,.46),.2)
    c,t=cos(radians(12)),sin(radians(12))
    def pt(u,v,h):
        return s*(8.8+h*c-u*t),2.5+v,u*c+h*t
    def rect(w,h,k):return [(-w+k,h),(w-k,h),(w,h-k),(w,k-h),(w-k,-h),(k-w,-h),(-w,k-h),(-w,h-k)]
    def planar(n,m,outline,h,thick,r):
        slab(b,n,m,[pt(u,v,h) for u,v in outline],(-s*c*thick,0,-t*thick),r)
    planar('Mount',iron,rect(4,5.22,.82),-.72,.78,.14)
    planar('Badge_Rim',blue,rect(6.5,8,1.1),.75,1.5,.24)
    planar('Backing',dark,rect(5.95,7.38,1),-.745,.3,.08)
    for u in (-4.65,4.65):
        for v in (-6,6):
            pipe(b,'Bolt_Base',ink,pt(u,v,.7),pt(u,v,.92),.92,n=10)
            pipe(b,'Bolt',iron,pt(u,v,.91),pt(u,v,1.25),.73,.56,8)
    for poly in crest:
        planar('Roen','gold',[(.246*(u-16),.246*(16-v)) for u,v in poly],.81,.084,0)

def chassis(b):
    # waist pivot at (0,66,1)
    shell(b,'Power_Frame',dark,[(-6,16,14),(-1,18,16),(3,21,17),(10,36,20),(17,36,20),(21,23,17)],.42)
    shell(b,'Belt_Seal',ink,[(-4,16,15),(-1,18,16),(1,18,16)],.23)
    front(b,'Yoke',dark,[(-9.6,5,10),(9.6,5,10),(6.1,.7,9.5),(-6.1,.7,9.5)],4,.38)
    box(b,'Belt',dark,(0,-.7,9),(10,2,2),.35)
    shell(b,'Collar',ink,[(17,19,16),(20,18,15),(22,12,11)],.27)
    box(b,'Collar_Lip',iron,(0,19.42,9),(10.9,1.96,4.9),.53)
    shell(b,'Breast',dark,[(6.4,8.2,11,0,6),(8,10.3,14,0,6),(16,13.4,15,0,8.44),(19,12.4,13,0,6)],.27)
    for i,(y,z,w) in enumerate([(17.55,14.32,5.6),(13.4,15.32,5.4),(8.9,13.53,5.4)]):
        box(b,'Chest_Recess',ink,(0,y,z),(w,1.07,.7),.19,(-36 if i==0 else 20,0,0))
    for s in (-1,1):
        def p(x,y,z):return s*x,y,z
        shell(b,'Pectoral',dark,[(6.72,4.8,15,s*10),(11,10.8,20,s*12),(15.7,13.6,21.7,s*12.3),(20.2,10,16,s*12.5),(22.2,9,13,s*12.2)],.42)
        front(b,'Pectoral_Plane',iron,[p(5.5,16.1,13.3),p(16.4,17.85,11.43),p(14.6,21.2,9.12),p(5,20.4,10.25)],3.3,.19)
        # White collar air scoops above either side of the head.
        shell(b,'Intake',white,[(17.4,5.1,7,s*8.97,9.4),(18.2,6.28,9.1,s*9.24,9.1),
              (24.9,4.95,9,s*10.37,3.95),(26.2,4.18,7.3,s*10.33,3.2)],.24)
        box(b,'Intake_Inset',ink,p(10.07,22.37,11.45),(2.29,4.12,1.67),.19,(-38,0,-s*8))
        for y in (-.72,.34):
            box(b,'Intake_Fin',iron,p(10.07,22.37+y,12.4-.77*y),(1.78,.26,.27),.06,(-38,0,0))
        front(b,'Chest_Trim',white,[p(5.75,11.56,15.2),p(12.6,11.23,13.44),p(14.25,12.51,13.02),p(14.31,17.43,13.02),p(6.11,16.36,15.1)],5.5,.32)
        for x in ([7.42,9.52,11.62] if s<0 else [9.78]):
            box(b,'Chest_Slots',ink,p(x,14.22,15.42-(x-5.75)*.256),(1.02 if s<0 else 4.52,1.91 if s<0 else 1.18,.71),.14,(0,s*14.4,s*3))
        box(b,'Back_Vent',dark,p(8.21,12,-12.61),(6.9,14,7.1),1.05)
        for i in range(4):box(b,'Louver',ink,p(8.21,15.3-i*2.02,-16.11),(4.36,.86,.78),.14)
    box(b,'Backplate',dark,(0,13.3,-16.65),(11.2,15.5,8.75),1.22)
    box(b,'Spine_Aperture',ink,(0,14,-21.08),(8.5,8,1.2),.47)
    for i in range(4):box(b,'Spine_Fin',iron,(0,16.72-1.8*i,-21.69),(6.8,.65,.83),.12)

def pelvis(b):
    shell(b,'Hips',dark,[(51,11.3,11.7),(55,21,15.4),(61,22,17.1),(65,16,15)],.38)
    shell(b,'Waist_Guard',dark,[(53.5,4.2,5.6,0,10.22),(60.4,7.55,7.42,0,9.69),(65,6.4,4.8,0,8)],.32)
    box(b,'Buckle',iron,(0,62.34,11.96),(7.5,4.5,2.41),.49)
    for s in [-1,1]:
        # Viewer-left tab removed in D04. Only a recessed navy chassis remains there.
        front(b,'Belt_Frame',dark,[(s*5.4,59.8,10),(s*11.78,63.44,7.4),(s*14.05,58,6.5),(s*9.87,55.77,8.1)],7,.42)
    front(b,'Hip_Ivory_R',white,[(5.34,60.57,11.31),(6.6,59.76,10.94),(12.8,63.43,8.49),(11.64,66.08,8.93),(10.64,66.1,9.29),(5.34,62.98,11.31)],6.2,.31)
    box(b,'Pouch_Carrier',ink,(-16.25,58.64,-2.4),(13.65,4.44,9.2),.7)
    for x in (-22.2,-17.16):
        box(b,'Pouch',dark,(x,56.69,.21),(5.02,10.6,6.85),.52,(-6,0,-7))
        box(b,'Pouch_Face',iron,(x-.25,55.98,3.51),(4.1,7.71,1.11),.31,(-6,0,-7))
        box(b,'Pouch_Strap',dark,(x+.38,60.87,3.24),(4.74,2.89,2.19),.33,(-6,0,-7))
        box(b,'Clip',ink,(x+.22,59.96,4.45),(1.81,2.52,.71),.19,(0,0,-7))
        box(b,'Clip_Silver',iron,(x+.22,60.06,4.77),(1.22,1.63,.36),.11,(0,0,-7))
        for i in range(2):box(b,'Pouch_Seam',dark,(x-.38-.22*i,55.3-i*1.69,4.16+.17*i),(2.44,.48,.45),.08,(-6,0,-7))
