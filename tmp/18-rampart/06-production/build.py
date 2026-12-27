"""RAMPART | dimensions authored in right-handed glTF coordinates (Y up, Z forward)."""
from pathlib import Path
import runpy, math, bmesh
base=Path(__file__).resolve().parents[1]
f=runpy.run_path(str(base.parents[1]/'scripts/blender/humanoid-frame.py'), init_globals={'base':base})
bpy,V,root,bones,P,point,pivot,read=[f[k] for k in ('bpy','Vector','root','bones','positions','point','pivot','read')]
design=read("02-blueprint/design.json")
bones['Hull'],P['Hull']=root,V()
# The assembled draft is current. Earlier GLBs are read-only comparisons.
colors=dict(joint='40344e',mask='211b35',ivory='d1b6bb',steel='374887',gold='ffbc11',amber='ffac17',ion='40ebff',core='b0ffff')
for key,hexcode in colors.items():
    m=bpy.data.materials.new(key)
    m.diffuse_color=(*[((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(hexcode)],1)
    m.roughness=.53

def mount(n,j,p):
    P[n]=point(p)
    bones[n]=pivot(n,bones[j],P[n]-P[j])

def mesh(j,n,t,verts,faces,r=0):
    m=bpy.data.meshes.new(n)
    m.from_pydata([point(v)-P[j] for v in verts],[],faces)
    bm=bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(m)
    bm.free()
    m.materials.append(bpy.data.materials[t])
    obj=bpy.data.objects.new(n,m)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=bones[j]
    if r:
        mod=obj.modifiers.new("Cut edges","BEVEL")
        mod.width=r
        mod.segments=1
        mod.limit_method='ANGLE'
    return obj

def loft(j,n,t,loops,r=0):
    m=len(loops[0])
    vertices=sum(loops,[])
    faces=[tuple(range(m)),tuple(range(len(vertices)-m,len(vertices)))]
    for k in range(0,len(vertices)-m,m):
        for i in range(m):
            b=k+(i+1)%m
            faces.append((k+i,b,b+m,k+i+m))
    return mesh(j,n,t,vertices,faces,r)

def plate(j,n,t,poly,back,front,r=.35):
    return loft(j,n,t,[[(x,y,z(x,y) if callable(z) else z) for x,y in poly] for z in (back,front)],r)
def box(j,n,t,x,y,z,w,h,d,r=.65):
    return plate(j,n,t,[(x+i*w/2,y+k*h/2) for i,k in ((-1,1),(1,1),(1,-1),(-1,-1))],z-d/2,z+d/2,r)
def shell(j,n,t,*rows,c=.4):
    a=1-c
    return loft(j,n,t,[[(x+i*w/2,y,z+k*d/2) for i,k in ((-a,-1),(a,-1),(1,-a),(1,a),(a,1),(-a,1),(-1,a),(-1,-a))] for x,y,z,w,d in rows])
def tube(j,n,t,center,axis,*rows,N=16):
    A=V(axis).normalized()
    # Use the same polygon phase for paired oblique pivots.
    mirror=A.x<0
    if mirror: A.x=-A.x
    B=A.orthogonal().normalized()
    C=A.cross(B)
    ring=[B*math.cos(2*math.pi*i/N)+C*math.sin(2*math.pi*i/N) for i in range(N)]
    if mirror:
        A.x=-A.x
        for v in ring: v.x=-v.x
    return loft(j,n,t,[[V(center)+A*h+v*r for v in ring] for h,r in rows])
def link(j,n,t,a,b,w):
    axis=V(b)-V(a)
    tube(j,n,t,a,axis,(-.3,w*.78),(1,w),(axis.length-1,w),(axis.length+.3,w*.78),N=8)

A=design['anchors']
axisX=(1,0,0)
axisZ=(0,0,1)
for s,side in [(-1,'L'),(1,'R')]:
    mount('shield'+side,'grip'+side,A['grip'+side])
    mount('mantle'+side,'waist',A['shoulder'+side])
    for first,last,r in [('shoulder','elbow',5),('elbow','wrist',5.5),('wrist','grip',4),('hip','knee',6),('knee','ankle',5.8),('ankle','toe',4),('jetMount','nozzle',3)]:
        j=first+side
        link(j,'FrameRod','joint',A[j],A[last+side] if last!='toe' else (17*s,5,8),r)
        tube(j,'Pivot','mask',A[j],axisX,(-r,r*.8),(-.8*r,r),(r*.8,r),(r,r*.8),N=12)
    link('waist','Crossbar','joint',(0,79,0),A['shoulder'+side],6)
    link('Hull','Socket','joint',(0,56,0),A['hip'+side],6)
    link('knee'+side,'DriveLink','joint',A['knee'+side],A['jetMount'+side],4)
link('Hull','Stem','mask',(0,52,0),A['waist'],7)
link('waist','Spine','joint',A['waist'],A['neck'],8)
link('neck','Skull','joint',A['neck'],(0,98,1),6)

def save(path):
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",export_apply=True,export_yup=True,export_animations=False)
# Center stack. Keep the small, inset face in a cut-out between the shoulders.
# R08: carry the depth through the belt and return the upper chest into the shoulders.
shell('Hull','Pelvis','joint',(0,44,-1,18,17),(0,53,-2,34,26),(0,60,-2,26,18))
shell('waist','Abdomen','mask',(0,57,-1,24,20),(0,63,-1,27,22),(0,69,-1,34,24),(0,73,1,38,27))
shell('waist','Thorax','joint',(0,63,1,29,20),(0,70,1,46,31),(0,78,1,49,33),(0,83,0,47,29),(0,86,-2,33,24))
# Fold the front apron around the pelvic pivot. Its rim sits above the inset bridge.
shell('Hull','Belt','steel',(0,49,6,26,15),(0,55,6,39,17),(0,60,5,32,14),c=.32)
shell('Hull','Gorget','ivory',(0,44,13,8,8),(0,46,14,10,10),(0,54,14.5,13,12),
      (0,57,14,15,13),(0,60,10,20,12),c=.35)
box('Hull','BeltSeat','mask',0,59.6,14,11,5.2,8,1.1)
plate('Hull','BeltCap','ivory',[(-5,60.8),(-3.9,62.6),(3.9,62.6),(5,60.8),(3.3,58.4),(-3.3,58.4)],12.5,18.5,.68)
# R14. Surround the grille with a stepped seat. Keep the shoulders behind the lip.
shell('waist','Abdomen','mask',(0,61,0,24,24),(0,63,1,25,25),(0,66,1,29,24))
for y in (63.2,65.4):
    box('waist','Thorax','joint',0,y,12,21,1.55,4,.46)
# Three grille slats use the same inclined plane as the shell.
def breast_z(y):
    return 23.9+(y-75)*.21
plate('waist','Abdomen','mask',[(-6.6,79),(6.6,79),(6.6,70.5),(5.2,69),(-5.2,69),(-6.6,70.5)],18,lambda x,y:breast_z(y)+.18,.28)
shell('waist','Battery','steel',(0,65,10,14,11),(0,68,12,16,16),
      (0,70,13,18,2*(breast_z(70)-13)),(0,79.5,14,18,2*(breast_z(79.5)-14)),
      (0,82,13,17,17),(0,84,10,15,13),c=.23)
shell('waist','Backplane','mask',(0,66,-10,22,8),(0,72,-14,30,13),(0,83,-14,30,14),(0,87,-12,25,12))
shell('Hull','Lumbar','joint',(0,45,-10,17,10),(0,49,-14,27,14),(0,55,-14,30,13),(0,60,-10,24,9))
shell('waist','SensorBase','steel',(0,95,-10,17,10),(0,100,-10,17,12),
      (0,106,-10,13,11),(0,107,-10,10,9),c=.23)
plate('waist','ScannerFrame','mask',[(-5.25,104.5),(5.25,104.5),(6.25,99),(-6.25,99)],-6,-3.1,.39)
plate('waist','Scanner','amber',[(-3.62,103.65),(3.62,103.65),(4.16,101.18),(-4.16,101.18)],-4,-2.78,.25)
# R09. A recessed face inside a low swept brow, with an independent central spine.
shell('neck','Mask','mask',(0,83.2,5,12,13),(0,86.4,5.6,17,17.6),(0,91,4,20,17.8),
      (0,95,1,19,16),(0,97,0,14,14),c=.32)
# R13. Rearward helmet return, recessed neck ring and articulated side bearings.
shell('neck','Helmet','joint',(0,87,-1,15,12),(0,91,-1.4,21,16),(0,95,-1,21,16),(0,98,0,15,13))
tube('neck','Socket','mask',(0,83,2),(0,1,0),(-2,6),(.75,7),(2.4,6),N=12)
shell('neck','Crest','ivory',(0,92,-5,12,7.6),(0,95,-4.6,16,10),
      (0,98.3,-2,14,11),(0,99.85,0,6,9))
box('neck','Mask','mask',0,90.6,-8.7,10,3.7,2.4,.73)
for y in (90,91.3):
    box('neck','Helmet','joint',0,y,-9.84,7.5,.55,.7,.18)
shell('neck','Crest','ivory',(0,90.7,10,6,11),(0,95.6,7.2,8.7,14.4),
      (0,98.5,4.9,10.5,12.8),(0,100,2.3,6.8,11.4),c=.29)
# The bracket and lens follow the slope of the crown. The brow turns down at both temples.
def crest_z(x,y):
    return 16.89-(y-91)*.34
plate('neck','ScannerBezel','mask',[(-2.63,96.27),(2.63,96.27),(2.48,91.18),(-2.48,91.18)],
      12,crest_z,.28)
plate('neck','Bindi','amber',[(-1.83,95.52),(1.83,95.52),(1.7,91.98),(-1.7,91.98)],
      13,lambda x,y:crest_z(x,y)+.32,.21)
# Same section order on both halves for continuous bevels around the visor.
def brow_section(x,base,top,z,rear):
    return [(x,base,rear),(x,base,z-.56),(x,base+.48,z),(x,top-1.36,z),
            (x,top,z-1.7),(x,top,rear+.7),(x,top-.7,rear)]
brow=[(2.7,88.8,91.8,17.35,12),(5.85,90.25,96.4,15.85,7.3),
      (8.6,90.35,96.9,14.9,3),(9.8,93.4,97.3,14.15,1),
      (12.85,93.4,97.3,13.55,.25),(14.05,92.65,96.5,13,.2),
      (15.2,89.65,95.25,12,.5),(16.15,90.35,93.4,10.9,.7)]
loft('neck','Brow','ivory',[brow_section(-x,*q) for x,*q in reversed(brow)]+
     [brow_section(x,*q) for x,*q in brow])
shell('neck','Chin','steel',(0,82.9,11,5,5.5),(0,84,12.5,6.55,7.5),
      (0,85.45,13,6.9,7.8),(0,86.4,12.8,4.5,4.8),c=.34)
for s,side in [(-1,'L'),(1,'R')]:
    def panel(j,n,t,path,back,front,r=.5):
        return plate(j,n,t,[(s*x,y) for x,y in path],back,front,r)
    sh,el,wr,mant,hi,kn,an,jet,noz=[k+side for k in ('shoulder','elbow','wrist','mantle','hip','knee','ankle','jetMount','nozzle')]
    # Dark collar arches are fixed to the torso and sit behind the helmet.
    panel('waist','ReturnDuct','mask',[(7.9,95),(10.5,100.5),(14.5,102),(18.4,101.9),
          (23,97.5),(23,89),(18.8,89),(18.8,95),(16.5,97.5),(13.5,97.5),(11.4,94)],-11,-1,.53)
    panel('waist','DuctRim','joint',[(8.7,95.7),(11.1,100.25),(14.5,101.4),(18,101.3),
          (22.25,97.3),(22.25,91),(19.5,91),(19.5,95.7),(17,98.25),(13.2,98.25),(11,95)],-2,.5,.55)
    box('waist','NeckGuard','joint',s*13.8,86.2,9,7.6,5.45,9,1.45)
    # Split lenses narrow toward the nose. A dark gasket separates them from the brow.
    def face_z(x,y):
        return 16.48-abs(x)*.34
    panel('neck','EyeSeal','mask',[(0,90.65),(6.7,92),(7.8,88.4),(4,85.7),(0,85.9)],10,face_z,.16)
    panel('neck','Visor','amber',[(1.02,87.97),(3,88.12),(5.41,89.05),(5.11,87.98),(3.08,86.94),(1.6,86.98)],
          13.45,lambda x,y:face_z(x,y)+.27,.09)
    panel('neck','Cheek','joint',[(4.5,86.55),(7.85,88.5),(8.4,85.2),(6.8,83.45),(4.25,84.2)],7,
          lambda x,y:16.5-abs(x)*.27+(y-85)*.26,.85)
    # Recessed dark liner at the hooked temple, behind the ivory return.
    panel('neck','BrowLiner','mask',[(8.2,90.4),(9.9,94.25),(13.1,94.2),(15.38,90.25),
          (13.9,89.7),(12.65,91.6),(10.9,91.6),(9.42,89.5)],5,lambda x,y:16.85-abs(x)*.33,.14)
    panel('neck','Ear','joint',[(7.2,91),(10.3,92.8),(12.4,90.5),(10.6,88.1),(8.7,87.8)],2,10.5,.59)
    tube('neck','Temple','mask',(s*9,89.6,2),(s,0,0),(-2,3.9),(2.5,3.9),(3.4,3.1),N=8)
    tube('neck','Helmet','joint',(s*9,89.6,2),(s,0,0),(2.85,2.55),(3.8,2.2),N=8)
    panel('neck','Temple','mask',[(9.3,92.9),(13.1,92.8),(13,88.8),(10,87.3)],-1,7.25,.4)
    # Shoulder shells stay above the rotating upper arms.
    tube(mant,'Armature','joint',(s*30,85,0),[s,0,0],(-12,7.5),(-7,8.6),(6,8.6),(9,6.8),N=10)
    # R15. Shoulder rolls into the seam above the upper arm.
    def shoulder_z(x,y):
        return 15.15-abs(x-28*s)*.29-(y-88)*.32
    panel(mant,'Shoulder','ivory',[(20,82),(18,88),(22,96),(32,96),(40,89),(39,83),(34,82),(30,77.8),(26,78.5)],-8,shoulder_z,1.55)
    shell('waist','Pectoral','steel',(s*16,69,10,13,11),(s*18,72,12,16,16),
          (s*18,79.5,12,17,18.6),(s*17,82.5,10,16,15),(s*15,84.6,10,12,13),c=.33)
    shell('waist','Yoke','ivory',(s*11,71,14,4.2,12),(s*11.4,73,16.5,5.2,12),
          (s*11.4,79.5,17.4,5.2,12),(s*10.8,83.7,12,5.2,11),c=.25)
    shell('waist','LatchSeat','joint',(s*18,64,8,8,9),(s*18,66,9,11,11),(s*18,72,10,14,13))
    def skirt_z(x,y):
        return 17.25-(abs(x)-17)*.32-(y-52)*.46
    panel('Hull','Skirt','ivory',[(13.6,59),(20.8,59.4),(27,48.4),(25,46.7),(16.6,48)],6,skirt_z,1.1)
    panel('Hull','BeltWing','ivory',[(5,59),(10,60.5),(13,58),(12,54),(5,53)],9,lambda x,y:21-(abs(x)-5)*.85-(y-54)*.37,.82)
    panel('Hull','HipHinge','joint',[(10,60),(14,60),(18,56),(14,51),(11,53)],4,14,.8)
    panel('Hull','HipCap','steel',[(6,52),(12,56),(19,53),(17,48),(10,44),(7,44)],7,lambda x,y:19.3-(abs(x)-6)*.36-(y-50)*.18,.8)
    panel('waist','Flank','joint',[(19,70),(24,81),(28,79),(26,72),(23,69)],2,17,.9)
    panel('Hull','RearSkirt','steel',[(11,59),(21,56),(24,48),(20,45),(11,49)],lambda x,y:-19+(y-45)*.45,-5,1.2)
    shell('waist','Sill','joint',(s*11,63,4,7,9),(s*14,66,8,10,12),(s*16,70,10,11,14))
    box('Hull','Hinge','mask',s*16,53,-16,7,3.5,2,.65)
    shell(sh,'UpperArm','joint',(s*38,66,-12,11,11),(s*37,69,-10,14,15),(s*34,76,-6,16,17),(s*29,85,-1,16,17))
    tube(sh,'Pivot','mask',(s*37,69,-11),axisX,(-7,4.4),(7,4.4),N=10)
    shell(el,'Bracer','ivory',(s*46,53,6,13,14),(s*44,56,5,17,17),
          (s*41.5,63,-3,17,18),(s*38,68,-10,13,16))
    tube(el,'Pivot','mask',(s*39,67,-10),(s,0,0),(4,5.3),(7.6,5.3),(8.5,4.4),N=10)
    tube(el,'Port','joint',(s*39,67,-10),(s,0,0),(8,3.6),(9.1,3),N=8)
    shell(wr,'Thumb','mask',(s*46,48,5,12.5,10),(s*46,52,5,13,10.6),(s*46,54,5,11.8,10))
    shell(wr,'Fist','joint',(s*46,42,5,9,9),(s*46,44,5,13,12),(s*46,50,5,14,13),(s*46,52,5,12,12))
    def fore_z(x,y):
        return 14.65-(y-56)*1.1
    shell(hi,'Cuisses','steel',(s*14,53,0,16,16),(s*15,43,-1.4,20,19),(s*16,29,-.4,17,17))
    # R16. The open cheek cutouts frame a short hexagonal knee window.
    shell(kn,'Shin','joint',(s*17,13,-1,12,12),(s*16,22,-1,17,17),(s*16,31,-1,18,18))
    panel(kn,'KneeHood','ivory',[(4.85,33),(10,39.2),(21,39.2),(27.15,33.2),(27,29),(24,26),(21.2,30),(11,30),(7.7,26),(4.55,28.7)],-6,
          lambda x,y:14.3-.23*(y-31)-.23*abs(abs(x)-16),1.25)
    panel(kn,'KneeHood','ivory',[(4.6,22.6),(8.2,26.8),(12,23.8),(20,23.8),(24,26.8),(27.4,22.5),
          (26.9,18.7),(24.8,16.1),(22.7,17.7),(21.5,14.42),(10.5,14.42),(9.3,17.7),(7.2,16.1),(5.1,18.7)],-7,
          lambda x,y:14.25-.23*(24-y)-.24*abs(abs(x)-16),1.23)
    for tone,z,bevel in [('mask',14.35,.36),('steel',16.05,1)]:
        w=8.45 if tone=='mask' else 7.66
        panel(kn,'Knee',tone,[(16-w,28.65),(11.45,34.2),(20.55,34.2),(16+w,28.65),(20.15,20.65),(11.85,20.65)],7,z,bevel)
    panel(kn,'KneeHood','ivory',[(4.15,32),(7.1,37.5),(9.9,37.5),(8.2,31),(7.6,27),(4,27.7)],-4,8,.91)
    panel(kn,'KneeHood','ivory',[(22.1,37.5),(24.9,37.5),(27.85,32),(28,27.7),(24.4,27),(23.8,31)],-4,8,.91)
    tube(kn,'Pivot','mask',(s*16,28,1),(s,0,0),(6,4.9),(10.2,4.9),(11,4.2),N=8)
    shell(an,'Boot','joint',(s*17,0,5,15.5,21.5),(s*17,4,5.9,16.5,22.5),(s*17,8,3,14.5,17),(s*17,12,-.3,13,14))
    panel(an,'Instep','ivory',[(9.1,5.3),(9.6,10.4),(12.15,14.4),(21.85,14.4),(24.4,10.4),
          (24.9,5.3),(22.7,3.9),(20.3,6.25),(13.7,6.25),(11.3,3.9)],-6,
          lambda x,y:15.1-(y-5)*.72-.31*abs(abs(x)-17),1.03)
    direction=V(A[noz])-V(A[jet])
    tube(jet,'Thruster','joint',A[noz],direction,(-11,4),(-9,6.2),(-2,6.2),(0,5.4))
    tube(jet,'Thruster','joint',A[noz],direction,(-9.3,6.36),(-8.5,6.57),(-6.3,6.57),(-5.8,6.1))
    tube(jet,'Throat','mask',A[noz],direction,(-4.95,6.21),(-4.35,6.21))
    tube(jet,'Throat','mask',A[noz],direction,(-1,4.6),(.32,4.6))
    tube(jet,'Exhaust','ion',A[noz],direction,(.32,3.1),(.55,3.1))


make_shield=runpy.run_path(str(base/'06-production/shield.py'))['make_shield']
cx,cy,cz=design['shield']['center']
for s,side in [(-1,'L'),(1,'R')]:
    make_shield('shield'+side,s,(cx*s,cy,cz),box,tube,plate,loft)
    p='booster'+side
    center=A[p]
    ax=(s,0,0)
    # R17. A keyed bracket ties the drum to the two dorsal sockets.
    link(p,'Mount','joint',(s*11,85,-16),(s*22,105,-16),4.3)
    tube(p,'Cap','joint',(s*14,91,-16),ax,(-5,5.2),(4.6,5.2),(5.7,4.2),N=10)
    tube(p,'RimSeat','mask',(s*14,91,-16),ax,(5.5,3.25),(6.3,3.25),N=8)
    panel(p,'Collar','steel',[(7.6,88),(12,90),(16,95),(12,99),(15.5,101),(23,97),(20,91),(14,85)],-22,-19,.63)
    tube(p,'RimSeat','mask',center,ax,(-20.45,7.6),(-19,9.35),(-15,9.35))
    tube(p,'Cap','joint',center,ax,(-21.4,5.2),(-20,5.9),(-18.8,6),N=8)
    tube(p,'RimSeat','mask',center,ax,(9.2,11.42),(10.1,11.75),(11.25,11.75),(12.1,11.47),N=20)
    tube(p,'Tank','ivory',center,ax,(-19,9),(-17,11.5),(17,11.5),(19,10),N=20)
    tube(p,'Collar','steel',center,ax,(-10.5,11.65),(-9.5,13.18),(-2,13.18),(-.85,11.65),N=16)
    tube(p,'Cap','joint',center,ax,(16,11),(19,11),(21,9),N=20)
    tube(p,'Rim','amber',center,ax,(21,7.8),(21.3,7.8),N=20)
    tube(p,'Hub','joint',center,ax,(21.3,5.8),(21.8,5.5),N=20)
    panel(p,'Handle','steel',[(18,119),(18,123),(19,124),(31,124),(35,120),(34,117),(28,117),(26,119)],-21,-11,.8)
    for z in [-1,1]:
        box(p,'RimSeat','mask',s*21.2,101.3,-16+z*12.27,4.9,1.4,1.2,.23)
    box(p,'Lug','steel',s*22,117,-16,7,7,11,1)
for s,side in [(-1,'L'),(1,'R')]:
    j,p='shield'+side,'booster'+side
    center,ax=A[p],(s,0,0)
    exec(compile((base/'06-production/trim.py').read_text(encoding='utf-8-sig'),'trim.py','exec'))
    bones['nozzle'+side].scale.z=.001
save(base/'06-production/blockout.glb')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'06-production/rampart.blend'),compress=True)
