"""Heron D05 chest, abdomen and bilateral pelvic guards. SD-02 standard, U."""
from pathlib import Path
import runpy

root=Path(__file__).resolve().parents[4]
tools=runpy.run_path(str(root/'scripts/blender/humanoid-plates.py'))
box,slab,pipe,loft=[tools[k] for k in ('box','slab','pipe','loft')]
white,ink,iron,dark='ivory','mask','steel','joint'

def shell(b,n,m,rows,r=.25):
    def ring(y,w,d,x=0,z=0,q=.2):
        a,c=w/2,d/2
        t=min(w,d)*q
        return [(x+i,y,z+j) for i,j in [(t-a,c),(a-t,c),(a,c-t),(a,t-c),(a-t,-c),(t-a,-c),(-a,t-c),(-a,c-t)]]
    loft(b,n,m,[ring(*row) for row in rows],r)

def front(b,n,m,points,depth,r=.18):
    slab(b,n,m,points,(0,0,-depth),r)

def chassis(b):
    # Keep the lower ribs slim. The mantle and three overlapping breast plates make the volume.
    shell(b,'Power_Frame',ink,[(-6,14,13),(-1,14.44,14),(3,17,15),(9,29,19),(17,32,19),(21,21,16)],.39)
    shell(b,'Belt_Seal',dark,[(-4,16,15),(-2,17,15.7),(.1,18,16)],.24)
    front(b,'Yoke',dark,[(-9.7,6,9),(9.7,6,9),(6.6,-.2,10),(4.55,-.2,11),(3.9,1,11),(-3.9,1,11),(-4.55,-.2,11),(-6.6,-.2,10)],5,.31)
    shell(b,'Belly_Ridge',iron,[(1.76,8.8,3,0,9.69),(4.57,10.63,4,0,9.62),(5.15,11.4,4,0,9.41)],.22)
    shell(b,'Collar',ink,[(17,19,16),(20,18,15),(22,12,11)],.29)
    shell(b,'Collar_Lip',iron,[(18.39,11.49,4,0,8.8),(20.15,12.6,5,0,8.1),(21.27,10.81,4,0,7.62)],.23)
    box(b,'Collar_Ridge',dark,(0,20.23,10.39),(9.44,.92,.69),.19)
    for i,(lo,hi,w0,w1,z0,z1,z2) in enumerate([
       (5.72,11.08,8.47,10.98,10.96,13.95,14.11),
       (11.19,15.92,10.55,11.91,13.97,15.52,15.83),
       (16.02,20.21,11.53,13.16,15.32,15.47,12.14)]):
        shell(b,'Breast',dark,[(lo,w0,6,0,z0-3,.14),(lo+.79,w0+.71,7,0,z1-3.5,.14),(hi,w1,7,0,z2-3.5,.13)],.19)
        y=(lo+hi+.8)/2
        z=(z1+z2)*.5
        angle=(2,5,-44)[i]
        box(b,'Chest_Recess',ink,(0,y,z+.16),(5.63,1.22,.51),.14,(angle,0,0))
        box(b,'Recess_Lip',iron,(0,y-.48,z+.37+(i==2)*.43),(5,.15,.15),.04)
    for s in (-1,1):
        def p(x,y,z):return s*x,y,z
        shell(b,'Pectoral',dark,[(6.72,4.8,15,s*10),(10,10.8,20,s*11),(15.7,12.8,21.7,s*11.1),(20.2,10,16,s*11.3),(22.2,9,13,s*11.2)],.42)
        front(b,'Rib',dark,[p(6.3,10.1,12),p(14.4,11.38,10.01),p(14.18,8.38,9.3),p(11.11,6.38,9.22),p(8.84,6.21,10),p(6.2,8.1,11.8)],4.11,.26)
        front(b,'Pectoral_Plane',iron,[p(5.5,16.1,13.3),p(15.4,17.85,11.43),p(14.6,21.2,9.12),p(5,20.4,10.25)],3.3,.19)
        pipe(b,'Arm_Socket',ink,p(15.42,13.5,-2),p(19.25,13.5,-2),5.45,4.02,12)
        pipe(b,'Arm_Ring',iron,p(17.38,13.5,-2),p(18.36,13.5,-2),4.75,4.5,12)
        shell(b,'Intake',white,[(17.68,5.1,7,s*8.97,9.4),(18.2,6.28,9.1,s*9.24,9.1),
              (24.9,4.95,9,s*10.37,3.95),(26.2,4.18,7.3,s*10.33,3.2)],.24)
        box(b,'Intake_Inset',ink,p(10.07,22.37,10.8),(2.45,4.12,1.67),.19,(-38,0,-s*8))
        for y in (-.72,.34):
            box(b,'Intake_Fin',iron,p(10.07,22.37+y,11.72-.77*y),(1.78,.26,.27),.06,(-38,0,0))
        outline=[p(5.75,11.47,15.2),p(12.7,12.42,13.44),p(13.93,13.11,13.08),p(13.93,17.43,13.08),p(13,18,13.31),p(6.11,17.49,15.11),p(5.61,16.9,15.25)]
        front(b,'Chest_Seal',ink,[(x*1.06,14.84+(y-14.84)*1.15,z-.62) for x,y,z in outline],5.5,.24)
        front(b,'Chest_Trim',white,outline,4.6,.39)
        for x in ([7.42,9.38,11.34] if s<0 else [9.78]):
            box(b,'Chest_Slots',ink,p(x,14.59+(x-8)*.11,15.31-(x-5.75)*.26),(1.06 if s<0 else 4.72,1.86 if s<0 else 1.19,.58),.19,(0,s*14.4,s*6))
        # Visible from the flank just ahead of the shoulder pivot.
        # The side louvers seat on the outermost cheek, clear of the shoulder bearing.
        box(b,'Flank_Port',white,p(16.52,14.1,7.95),(2.69,5.16,4.28),.37,(0,s*9,0))
        box(b,'Flank_Cap',dark,p(16.2,14.08,10.37),(3.73,5.84,1.04),.36,(0,s*9,0))
        for y in (13.3,14.9):
            box(b,'Flank_Slit',ink,p(17.88,y,7.71),(.51,.82,2.56),.11,(0,s*9,0))
        shell(b,'Oblique',dark,[(.23,2.91,11,s*7.62,1),(3,4.7,16,s*8.06,1),(6.96,4.23,17,s*9.64,1)],.21)
        box(b,'Back_Vent',dark,p(8.21,12,-12.61),(6.9,14,7.1),1.05)
        for i in range(4):box(b,'Louver',ink,p(8.21,15.3-i*2.02,-16.11),(4.36,.86,.78),.14)
    box(b,'Backplate',dark,(0,13.3,-16.65),(11.2,15.5,8.75),1.22)
    box(b,'Spine_Aperture',ink,(0,14,-21.08),(8.5,8,1.2),.47)
    for i in range(4):box(b,'Spine_Fin',iron,(0,16.72-1.8*i,-21.69),(6.8,.65,.83),.12)

def pelvis(b):
    shell(b,'Hips',ink,[(54.5,10.4,11.7),(58,19,15.4),(61,20,16.1),(65,15,15)],.38)
    shell(b,'Waist_Guard',dark,[(53.3,4.26,5.6,0,10.22),(60.4,7.55,7.42,0,9.69),(64.5,6.4,4.8,0,8)],.32)
    shell(b,'Buckle',iron,[(61.5,6.24,3.12,0,12.38),(64.24,7.17,3.12,0,12.38),(65.49,6.32,3.1,0,11.24)],.27)
    for s in [-1,1]:
        front(b,'Belt_Frame',dark,[(s*4.8,58.9,10),(s*11.78,63.44,7.4),(s*10.53,58.37,6.5),(s*8.56,56.46,8.1)],7,.42)
        front(b,'Hip_Ivory_'+('L' if s<0 else 'R'),white,[(s*x,y,z) for x,y,z in [(5.24,60.57,11.31),(6.17,59.93,11.03),(12.16,63.65,8.49),(11.19,66.74,8.93),(10.64,66.82,9.29),(5.24,62.98,11.31)]],6.2,.36)
        pipe(b,'Pelvic_Link',dark,(s*8,57.13,0),(s*12.45,57.13,0),4.24,3.40,16)
        pipe(b,'Pelvic_Rim',iron,(s*12.34,57.13,0),(s*12.59,57.13,0),2.78,2.61,16)
        pipe(b,'Pelvic_Cap',dark,(s*12.53,57.13,0),(s*12.85,57.13,0),2.32,2.12,16)
