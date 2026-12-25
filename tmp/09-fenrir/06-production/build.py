"""09 Fenrir • R15 neutral frame. Author all profiles in GLB coordinates."""
from pathlib import Path
import runpy
import bmesh

base = Path(__file__).resolve().parents[1]
frame = runpy.run_path(str(base.parents[1]/"scripts/humanoid-frame.py"), init_globals={"base":base})
bpy, Vector, rig, root, bones, origins, point, pivot = (
    frame[k] for k in ("bpy","Vector","rig","root","bones","positions","point","pivot")
)
bones["Hull"], origins["Hull"] = root, Vector()
colors = {"mask": (.019,.015,.04), "joint": (.054,.045,.098),
          "steel": (.21,.18,.305), "ivory": (.78,.69,.84), "ion": (.12,.71,1.)}
for name, rgb in colors.items():
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*rgb,1.)

# Sections with four clipped corners, along Y, Z or X. Rigid meshes share the joint origin.
def shell(joint, name, tone, *sections, axis="y", chamfer=.42):
    verts, faces=[],[]
    a=1-chamfer
    for x,y,z,w,d in sections:
        for i,j in [(-a,-1),(a,-1),(1,-a),(1,a),(a,1),(-a,1),(-1,a),(-1,-a)]:
            u,v=i*w/2,j*d/2
            xyz={"y":(x+u,y,z+v),"z":(x+u,y+v,z),"x":(x,y+u,z+v)}[axis]
            verts.append(point(xyz)-origins[joint])
    faces.append(tuple(range(8)))
    for h in range(0,len(verts)-8,8):
        for i in range(8):
            j=(i+1)%8
            faces.append((h+i,h+j,h+j+8,h+i+8))
    faces.append(tuple(range(len(verts)-8,len(verts))))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(bpy.data.materials[tone])
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=bones[joint]

def z(j,n,t,*rows):
    shell(j,n,t,*rows,axis="z")

def axle(j,n,s,x,y,z,r,d,t="joint"):
    shell(j,n,t,((x-d)*s,y,z,r*1.5,r*1.5),((x-d*.65)*s,y,z,2*r,2*r),
          ((x+d*.75)*s,y,z,2*r,2*r),((x+d)*s,y,z,1.6*r,1.6*r),axis="x",chamfer=.58)

# B: the complete structural layer. No weapon, crest, backpack or decorative plates.
shell("Hull","Pelvis","joint",(0,50,0,15,13),(0,57,0,26,19),(0,62,0,20,15))
shell("waist","Spine","mask",(0,58,0,16,14),(0,68,0,18,14),(0,73,0,23,16))
shell("waist","Core","steel",(0,65,1,18,16),(0,72,1,31,21),(0,80,0,36,22),(0,84,0,23,16))
z("waist","Sternum","joint",(0,75,8,18,15),(0,76,12,14,11),(0,77,14,8,6))
z("waist","Heart","ion",(0,77,13,7,3),(0,77,14.4,6,2))
shell("neck","Collar","mask",(0,80,1,11,10),(0,90,1,10,10))
shell("neck","Skull","steel",(0,84,4,10,13),(0,89,3,18,17),(0,96,2,16,16),(0,99,1,10,10))
z("neck","Sensor","mask",(0,91,9,17,8),(0,90,13,13,7))
z("neck","SensorGlass","ion",(0,91,12,12,3),(0,91,13.4,10,2))
for side,s in (("L",-1),("R",1)):
    sh,el,wr,gr,hip,kn,an=[k+side for k in ["shoulder","elbow","wrist","grip","hip","knee","ankle"]]
    axle("waist","CollarAxle",s,18,79,-2,5,6)
    axle(sh,"Deltoid",s,24,79,-2,7,7,"steel")
    shell(sh,"Bicep","joint",(24*s,81,-2,10,11),(28*s,70,-6,9,9))
    axle(el,"ArmJoint",s,28,71,-6,4.6,5.4)
    shell(el,"Forearm","steel",(28*s,70,-6,9,9),(30*s,65,-5,13,13),(32*s,57,-4,10,10))
    shell(wr,"Hand","joint",(32*s,57,-4,9,10),(32*s,51,-2,10,12),(32*s,48,-1,8,9))
    axle(hip,"Hip",s,9,56,0,6,6)
    shell(hip,"Femur","steel",(8*s,55,0,12,14),(10*s,46,0,14,15),(11*s,29,-2,9,11))
    shell(hip,"KneeLink","mask",(11*s,34,-2,8,8),(11*s,23,-2,8,9))
    axle(kn,"Knee",s,11,24,-2,5.2,5.7)
    shell(kn,"Shin","steel",(11*s,24,-2,9,11),(12*s,19,-3,12,14),(13*s,11,-2,8,8))
    axle(an,"Ankle",s,12.7,10,-2,4,4)
    shell(an,"Foot","joint",(13.8*s,0,4,8,11),(13*s,6,1,10,16),(12.7*s,11,-2,8,9))

def export(path):
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",export_apply=True,export_yup=True)

export(base/"04-model/frame.glb")

# C: Fenrir. The visor remains recessed under a silver V-shaped brow.
shell("neck","Helmet","joint",(0,84,4,13,14),(0,90,3,21,21),(0,97,1,18,18),(0,100,1,11,12))
shell("neck","Crown","joint",(0,94,5,19,18),(0,98,3,17,18),(0,102,-2,11,13))
z("neck","Muzzle","mask",(0,89,10,18,12),(0,89,15,13,9),(0,88,17,7,5))
shell("neck","Visor","ion",(0,86.6,17,4,1.3),(0,90.2,16.9,12.7,2.2),(0,91,16.4,13,2.4))
shell("neck","Brow","ivory",(0,92,17,3,3),(0,94,14,14,9),(0,96,10,8,6),(0,98,6,2,2))
shell("waist","Breast","joint",(0,65,3,22,15),(0,70,4,33,20),(0,80,2,40,23),(0,84,1,31,19))
z("waist","Pectoral","ivory",(0,78,8,33,12),(0,78,15,18,9),(0,77,17,8,5))
shell("waist","Belt","steel",(0,58,1,16,14),(0,62,1,20,17),(0,65,1,17,15))
shell("Hull","Guard","ivory",(0,49,9,7,5),(0,57,9,14,9),(0,61,8,10,5))
for side,s in (("L",-1),("R",1)):
    sh,el,wr,gr,hip,kn,an,pack,jet=[k+side for k in
        ["shoulder","elbow","wrist","grip","hip","knee","ankle","booster","jetMount"]]
    def wing(j,n,t,*rows):
        z(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    def plate(j,n,t,*rows):
        shell(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    wing("neck","Ear","ivory",(5,93,16,5,4),(8,97,8,5,5),(12,106,-14,.5,.65))
    wing("neck","Temple","ivory",(9,91,9,5,6),(11,93,0,5,5),(14,96,-8,.4,.6))
    wing("neck","Jaw","steel",(8,88,3,7,10),(8,88,11,5,8),(5,85,15,3,3))
    wing("waist","Rib","joint",(12,74,7,16,14),(11,74,14,12,11),(10,73,16.2,8,7))
    for y in (72,75):
        wing("waist","Slits","ion",(11,y,15.1,6,1.45),(11,y,16.5,5.7,1.5))
    cap="mantle"+side
    origins[cap]=origins[sh]
    bones[cap]=pivot(cap,bones["waist"],origins[sh]-origins["waist"])
    plate(cap,"Shoulder","ivory",(26,76,-2,19,19),(27,83,-2,24,22),(24,89,-3,16,15))
    plate(cap,"ShoulderEdge","steel",(26,73,-1,14,16),(25,76,-2,18,19))
    for x in (23,26,29):
        wing(cap,"Rank","ion",(x,82,8,1.6,4),(x,82,9.3,1.4,3.6))
    plate(el,"Gauntlet","joint",(29,70,-6,11,11),(32,64,-4,17,18),(34,55,-3,18,17))
    plate(el,"Bracer","steel",(35,55,0,14,15),(34,64,0,16,14),(32,68,-1,11,10))
    plate(el,"BracerCap","ivory",(37,63,0,11,15),(36,66,1,12,14),(34,69,0,8,9))
    plate(el,"BraceLight","ion",(36,58,7,5,2),(34,64,7,5,2))
    plate(el,"BraceSide","ion",(43,57,-2,2,5),(41,64,0,2,5))
    plate(wr,"Cuff","mask",(34,53,-2,18,17),(34,57,-3,19,18))
    plate(gr,"Palm","joint",(38,42,2,22,17),(37,49,1,24,20),(34,56,-2,19,17))
    plate(gr,"Knuckles","steel",(39,43,8,22,8),(38,49,9,21,8),(34,54,6,14,6))
    # Both claw assemblies pivot exactly at the common grip. Three fingers and opposing thumb.
    claw="claw"+side
    origins[claw]=origins[gr]
    bones[claw]=pivot(claw,bones[gr],Vector())
    x,y,back=frame["skeleton"]["joints"][gr]
    for i in [-1,0,1]:
        x0=abs(x)+7+i*8
        axle(claw,"DigitRoot",s,x0,43,5,3.8,3.1)
        plate(claw,"Talon","ivory",(x0,44,6,6.1,7),(x0+2+i*2.1,38,11,5.8,6),
              (x0+2+i*2.7,32+abs(i),10,4.8,5.5),(x0+i*2.3-5,y-26+abs(i)*2.5,back+4,.45,.55))
    plate(claw,"Thumb","ivory",(28,49,3,7,7),(24,46,7,5,8),(24,41,11,4,6),(28,37,13,.45,.45))

    plate(hip,"Haunch","steel",(12,44,2,13,16),(11,52,1,16,19),(10,57,0,12,15))
    plate(hip,"HipCap","ivory",(12,47,4,15,15),(12,51,4,16,16),(11,54,4,12,12))
    plate(hip,"Cuisses","joint",(12,30,-1,11,13),(12,44,1,16,19),(11,48,1,13,17))
    plate(hip,"KneeShell","steel",(12,29,4,9,7),(12,39,7,12,9),(12,43,6,8,7))
    plate(hip,"KneeBorder","mask",(12,30,8,7,3),(12,39,10,8,3))
    plate(hip,"KneeStripe","ion",(12,32,9.7,4,1.5),(12,38,11.6,5,1.5))
    plate(kn,"Greave","ivory",(13,10,-1,9,11),(12,21,0,14,14),(11,25,0,13,14),(11,28,-1,10,11))
    plate(kn,"CrestPlate","ivory",(12,13,5,5,3),(12,20,8,9,5),(12,23,8,6,3))
    plate(an,"Sole","steel",(14,0,7,6,9),(13,7,5,9,12),(13,10,2,7,8))
    # Calf engines and their visible exhaust rings
    plate(jet,"JetLink","joint",(22,33,-14,8,9),(15,42,-6,8,10))
    plate(jet,"Jet","steel",(23.24,29,-16.2,12,13),(22,37,-13,15,16),(21,42,-10,10,10))
    plate(jet,"Exhaust","mask",(23.24,27,-16.2,10,11),(23.24,30,-16,13,14))
    plate(jet,"ExhaustLight","ion",(23.24,26.6,-16.2,6,7),(23.24,28,-16.2,7,7))
    # Swept, longitudinal nacelles. Their lower struts stay on the backpack joints.
    plate("waist","PackSupport","mask",(10,73,-8,10,12),(18,88,-16,11,13),(26,97,-18,9,10))
    wing(pack,"Pod","joint",(28,98,-35,15,14),(28,99,-26,20,19),
         (28,99,-6,21,17),(28,95,1,16,11))
    wing(pack,"Intake","mask",(28,102,-7,14,7),(28,94,3,13,9))
    wing(pack,"IntakeLight","ion",(28,104,-5,8,3),(28,95,3.5,8,3))
    wing(pack,"PodHood","steel",(28,104,-30,17,6),(28,105,-10,20,9),(28,102,-4,16,5))
    wing(pack,"PodRim","ivory",(34,101,-28,7,10),(36,102,-10,6,9),(35,98,1,4,4))
    wing(pack,"PodFin","ivory",(36,99,-7,6,6),(36,104,-18,6,6),(36,108,-23,6,7),(36,111,-36,.4,.4))
    wing(pack,"PodSide","ion",(38.5,99,-27,2,3),(38.6,98,-10,2,3))
    wing(pack,"Turbine","mask",(28,98,-40,14,14),(28,98,-33,17,17))
    wing(pack,"TurboLight","ion",(28,98,-40.4,8,8),(28,98,-39,10,10))
# Shrink the complete shell once, keeping the neck pivot in the R15 frame.
for o in bones["neck"].children:
    if o.type=="MESH" and o.name!="Collar":
        for v in o.data.vertices:
            v.co*=.93
export(base/"06-production/blockout.glb")
