"""RAMPART | dimensions authored in right-handed glTF coordinates (Y up, Z forward)."""
from pathlib import Path
import runpy, math, bmesh
base=Path(__file__).resolve().parents[1]
f=runpy.run_path(str(base.parents[1]/'scripts/humanoid-frame.py'), init_globals={'base':base})
bpy,V,root,bones,P,point,pivot,read=[f[k] for k in ('bpy','Vector','root','bones','positions','point','pivot','read')]
design=read("02-blueprint/design.json")
bones['Hull'],P['Hull']=root,V()
# R01–R06 are frozen comparisons. Rebuild only the current R07.
colors=dict(joint='493957',mask='211b35',ivory='e3cdce',steel='3c5298',gold='ffbc11',amber='ffac17',ion='40ebff',core='b0ffff')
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
    B=A.orthogonal().normalized()
    C=A.cross(B)
    ring=[B*math.cos(2*math.pi*i/N)+C*math.sin(2*math.pi*i/N) for i in range(N)]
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
# R07: the cuirass projects forward of the visor, the articulated belt sits behind it.
shell('Hull','Pelvis','joint',(0,44,-1,18,17),(0,53,-2,34,26),(0,60,-2,26,18))
shell('waist','Abdomen','mask',(0,57,-2,24,18),(0,63,-3,25,18),(0,69,-1,34,24),(0,73,1,38,27))
shell('waist','Thorax','joint',(0,63,1,29,20),(0,70,3,46,33),(0,78,3.5,51,39),(0,83,1,47,32),(0,86,-2,33,24))
plate('Hull','Gorget','ivory',[(-10,59),(-5,59),(0,55),(5,59),(10,59),(8,48),(4,44),(-4,44),(-8,48)],6,lambda x,y:14-(y-49)*.28,1.2)
box('Hull','Belt','steel',0,59,7,17,5,8,1.2)
# Each row follows the same swept chest profile, tapering under the lower lip.
shell('waist','Battery','steel',(0,63,8,14,10),(0,68,15,18,18),(0,72,19,20,20),
      (0,79,19,20,20),(0,81.5,16,18,20),(0,84,11,15,16),c=.22)
shell('waist','Backplane','mask',(0,66,-10,22,8),(0,72,-14,30,13),(0,83,-14,30,14),(0,87,-12,25,12))
shell('Hull','Lumbar','joint',(0,45,-10,17,10),(0,49,-14,27,14),(0,55,-14,30,13),(0,60,-10,24,9))
box('waist','SensorBase','steel',0,100,-10,16,16,11,3)
box('waist','Scanner','amber',0,102,-4,10,3,2,.5)
shell('neck','Mask','mask',(0,83,5,12,13),(0,88,4,21,21),(0,95,1,23,20),(0,98,0,15,16))
shell('neck','Helmet','ivory',(0,92,2,27,20),(0,95,2,29,23),(0,99,1,19,18),(0,100,1,10,13))
for s,side in [(-1,'L'),(1,'R')]:
    def panel(j,n,t,path,back,front,r=.5):
        return plate(j,n,t,[(s*x,y) for x,y in path],back,front,r)
    sh,el,wr,mant,hi,kn,an,jet,noz=[k+side for k in ('shoulder','elbow','wrist','mantle','hip','knee','ankle','jetMount','nozzle')]
    # Brow sweeps into side cheeks and the center sensor.
    panel('neck','Brow','ivory',[(0,96),(6,96),(9,98),(13,97),(15,94),(14,90),(12,93),(9,93),(6,91),(0,90)],5,lambda x,y:16.5-abs(x)*.44,.55)
    panel('neck','EyeSeal','mask',[(0,90),(9,93),(9,87),(3,85),(0,85)],9,lambda x,y:16.45-abs(x)*.32,.24)
    panel('neck','Visor','amber',[(.6,89),(7.8,91.4),(6.8,88.4),(2.4,86.7),(.6,87)],12.9,lambda x,y:16.85-abs(x)*.32,.09)
    box('neck','Cheek','joint',s*8,86,11,4,4,6,1)
    # Shoulder shells stay above the rotating upper arms.
    tube(mant,'Armature','steel',(s*30,84,0),[s,0,0],(-12,9),(-7,10),(8,10),(12,7.5),N=10)
    panel(mant,'Shoulder','ivory',[(21,80),(18,88),(22,96),(33,96),(41,88),(40,83),(34,83),(30,79)],-8,lambda x,y:14-abs(x-28*s)*.29,1.55)
    shell('waist','Pectoral','steel',(s*14,65,8.5,11,10),(s*17.5,71,15.7,15,19),
          (s*18,79,15.5,18,21),(s*16,83,13,17,16),(s*16,85,10,13,13),c=.32)
    shell('waist','Yoke','ivory',(s*10.3,67,15,3.5,8),(s*11.5,72,22.75,5.4,12),
          (s*11.5,79,22.75,5.4,12),(s*10.8,82,18.5,5.6,13),(s*10,84,13,5.2,12),c=.3)
    panel('waist','Flank','joint',[(19,70),(24,81),(28,79),(26,72),(23,69)],2,17,.9)
    panel('Hull','RearSkirt','steel',[(11,59),(21,56),(24,48),(20,45),(11,49)],lambda x,y:-19+(y-45)*.45,-5,1.2)
    shell('waist','Sill','joint',(s*11,62,4,7,10),(s*14,66,9,10,14),(s*16,70,12,11,17))
    box('Hull','Hinge','mask',s*16,53,-16,7,3.5,2,.65)
    shell(sh,'UpperArm','joint',(s*29,85,-1,16,17),(s*36,73,-9,15,17),(s*38,68,-12,12,12))
    shell(el,'Bracer','ivory',(s*38,69,-11,13,16),(s*41,64,-5,18,20),(s*46,54,6,14,15))
    box(wr,'Fist','joint',46*s,49,6,14,13,13,2)
    panel('Hull','Skirt','ivory',[(9,59),(16,60),(22,58),(28,48),(20,45),(9,50)],-6,lambda x,y:16-abs(x-13*s)*.37-(y-49)*.38,1.3)
    shell(hi,'Cuisses','steel',(s*14,53,0,16,16),(s*15,43,0,22,22),(s*16,29,1,18,19))
    shell(kn,'Shin','ivory',(s*16,34,1,20,20),(s*16,26,0,23,23),(s*17,15,-2,14,16))
    panel(kn,'KneeHood','ivory',[(5,32),(7,39),(11,44),(21,44),(27,37),(27,31),(23,27),(8,27)],-7,12,2)
    panel(kn,'Knee','steel',[(8,31),(12,37),(20,37),(24,31),(21,21),(12,21)],8,16,1.3)
    shell(an,'Boot','joint',(s*17,0,4,13,19),(s*17,5,4,16,21),(s*17,11,0,12,14))
    shell(an,'Instep','ivory',(s*17,7,1,16,17),(s*17,11,0,17,20),(s*17,16,-1,12,14))
    direction=V(A[noz])-V(A[jet])
    tube(jet,'Thruster','joint',A[noz],direction,(-11,4),(-9,6.2),(-2,6.2),(0,5.4))
    tube(jet,'Throat','mask',A[noz],direction,(-1,4.6),(.32,4.6))
    tube(jet,'Exhaust','ion',A[noz],direction,(.32,3.1),(.55,3.1))

box('neck','Chin','joint',0,84.55,12,6,3.5,7,1)
box('neck','ScannerBezel','joint',0,94,16,5.2,5.4,.9,.45)
box('neck','Bindi','amber',0,94,16.55,3.6,3.8,.65,.3)

for s,side in [(-1,'L'),(1,'R')]:
    j='shield'+side
    cx,cy,cz=design['shield']['center']
    def shield(n,t,poly,z,d,r=.45):
        plate(j,n,t,[(cx*s+x,cy+y) for x,y in poly],cz+z,cz+d,r)
    # Pivot, ribbed carrier and inset face. Local front +Z, stripes printed in one direction.
    box(j,'Coupler','joint',s*46,52,13,9,11,10,1)
    tube(j,'Ring','joint',(cx*s,cy,cz),axisZ,(-7,6),(-6,8),(-3,8))
    shield('Rib','joint',[(-14,28),(14,28),(16,15),(16,6),(15.7,2),(15.7,-18),(6,-33),(-6,-33),(-15.7,-18),(-15.7,2),(-16,6),(-16,15)],-5,1,.8)
    shield('Tower','ivory',[(-16,25),(-16,31),(-14,33),(-8,33),(-8,28),(-4,28),(-4,33),(4,33),(4,28),(8,28),(8,33),(14,33),(16,31),(16,25),(12,21),(-12,21)],-5,4.3,.65)
    shield('Face','steel',[(-12,19),(-9,23),(9,23),(12,19),(10,6),(6,2),(5,-23),(-5,-23),(-6,2),(-10,6)],.4,4,.6)
    shield('Heel','ivory',[(-10,-23),(10,-23),(6,-32),(-6,-32)],-4,4,.8)
    for e in [-1,1]:
        shield('Rail','ivory',[(e*x,y) for x,y in [(11,20),(16,16),(16,6),(15.95,2),(15.95,-19),(6,-32),(4,-31),(5,-19),(6,2),(10,6)]],-4,5,.7)
    shield('Lip','joint',[(-16,26),(16,26),(16,15),(-16,15)],-4,0,.55)
    p='booster'+side
    center=A[p]
    ax=(s,0,0)
    link(p,'Mount','joint',(s*11,80,-10),(s*22,105,-16),6)
    tube(p,'Tank','ivory',center,ax,(-19,9),(-17,11.5),(17,11.5),(19,10),N=20)
    tube(p,'Collar','steel',center,ax,(-10,11.8),(-9,13),(-2,13),(-1,12),N=16)
    tube(p,'Cap','joint',center,ax,(16,11),(19,11),(21,9),N=20)
    tube(p,'Rim','amber',center,ax,(21,7.8),(21.3,7.8),N=20)
    tube(p,'Hub','joint',center,ax,(21.3,5.8),(21.8,5.5),N=20)
    box(p,'Handle','steel',s*26,121,-16,16,6,10,1.4)
    box(p,'Lug','steel',s*22,117,-16,7,7,11,1)
for s,side in [(-1,'L'),(1,'R')]:
    j,p='shield'+side,'booster'+side
    center,ax=A[p],(s,0,0)
    exec(compile((base/'06-production/trim.py').read_text(encoding='utf-8-sig'),'trim.py','exec'))
    bones['nozzle'+side].scale.z=.001
save(base/'06-production/blockout.glb')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'06-production/rampart.blend'),compress=True)
