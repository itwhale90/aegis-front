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
          "steel": (.21,.18,.305), "ivory": (.78,.69,.84), "ion": (.12,.71,1.), "core": (.5,1.,1.)}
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

import json
profiles=json.loads((base/"02-blueprint/profiles.json").read_text(encoding="utf8"))
def profile(part,name):
    return next(row[2] for row in profiles[part]["layers"] if row[0]==name)

# Contoured armor plates extruded normal to the reference silhouette.
def facet(j,n,t,poly,depth,axis="z",bevel=.45):
    objmesh=bpy.data.meshes.new(n)
    verts=[]
    for face in depth:
        for u,v in poly:
            h=face(u,v) if callable(face) else face
            verts.append(point((u,v,h) if axis=="z" else (h,v,u))-origins[j])
    count=len(poly)
    faces=[tuple(range(count)),tuple(reversed(range(count,count*2)))]
    for i in range(count):
        k=(i+1)%count
        faces.append((i,k,k+count,i+count))
    objmesh.from_pydata(verts,[],faces)
    bm=bmesh.new()
    bm.from_mesh(objmesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
    bm.to_mesh(objmesh)
    bm.free()
    objmesh.materials.append(bpy.data.materials[t])
    obj=bpy.data.objects.new(n,objmesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=bones[j]
    if bevel:
        mod=obj.modifiers.new("Rim","BEVEL")
        mod.width=bevel
        mod.segments=1
        mod.limit_method="ANGLE"

# Compact face, swept split brow and a single recessed sensor.
shell("neck","Helmet","joint",(0,84,3,12,12),(0,90,2,21,19),(0,96,1,18,18),(0,100,-1,10,11))
shell("neck","Crown","steel",(0,95,2,15,16),(0,99,0,13,13),(0,101,-1,6,8))
facet("neck","Muzzle","mask",profile("face","Mask"),[9,lambda x,y:16.1-abs(x)*.24])
facet("neck","Visor","ion",profile("face","Glass"),[14,lambda x,y:16.65-abs(x)*.22],bevel=.08)
facet("neck","Diadem","ivory",profile("face","Diadem"),[
    lambda x,y:13-.38*abs(x)-max(y-95,0)*2.65,
    lambda x,y:18-.36*abs(x)-max(y-95,0)*2.65],bevel=.25)
shell("waist","Breast","joint",(0,65,3,22,15),(0,70,4,31,19),(0,80,2,36,22),(0,84,1,31,19))
z("waist","Pectoral","ivory",(0,78,8,26,10),(0,77,15,16,7),(0,76,17,8,5))
shell("waist","Belt","steel",(0,58,1,16,14),(0,62,1,20,17),(0,65,1,17,15))
shell("Hull","Guard","ivory",(0,49,9,5,5),(0,57,9,13,8),(0,61,8,10,5))
for side,s in (("L",-1),("R",1)):
    sh,el,wr,gr,hip,kn,an,pack,jet=[k+side for k in
        ["shoulder","elbow","wrist","grip","hip","knee","ankle","booster","jetMount"]]
    def wing(j,n,t,*rows):
        z(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    def plate(j,n,t,*rows):
        shell(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    wing("neck","Temple","ivory",(9,91,9,5,6),(11,93,0,5,5),(14,96,-8,.4,.6))
    wing("neck","Jaw","steel",(8,88,3,7,10),(8,88,11,5,8),(5,85,15,3,3))
    wing("waist","Rib","joint",(12,74,7,16,14),(11,74,14,12,11),(10,73,16.2,8,7))
    wing("waist","ChestV","ivory",(14,81,8,7,5),(11,80,15,7,4),(5,77,17,5,5))
    wing("waist","RibSeat","mask",(13,73,13,12,11),(11,73,16,10,9))
    wing("waist","Grille","steel",(13,73,14,10,9),(11,73,16.2,9,8))
    wing("waist","BackLatch","steel",(9,76,-10,13,15),(7,77,-14,10,11))
    for y in (71.5,74.5):
        wing("waist","Slits","ion",(11,y,16.1,6,1.35),(11,y,17.3,6,1.2))
    cap="mantle"+side
    origins[cap]=origins[sh]
    bones[cap]=pivot(cap,bones["waist"],origins[sh]-origins["waist"])
    plate(cap,"Shoulder","ivory",(29,76,-2,21,20),(29,82,-2,27,23),(25,89,-3,18,15))
    plate(cap,"BehindRidge","steel",(27,77,-11,16,6),(27,83,-11,18,6),(24,88,-10,14,4))
    plate(cap,"ShoulderEdge","steel",(26,73,-1,14,16),(26,76,-2,20,19))
    plate(cap,"Pauldron","steel",(38,76,-7,7,11),(39,81,-6,8,13),(31,87,-6,7,13))
    plate(cap,"PauldronEdge","ivory",(41,76,-6,3,9),(42,81,-6,3,10),(33,87,-6,3,10))
    for x in (24,27.4,30.8):
        plate(cap,"Rank","ion",(x-1,81,9.55,1.6,.70),(x-.7,82,9.7,1.6,.70),(x+1.4,86.4,7.2,1.6,.70))
    plate(el,"Gauntlet","joint",(29,70,-6,11,11),(32,64,-4,17,18),(34,55,-3,18,17))
    plate(el,"Bracer","steel",(35,55,0,14,15),(34,62,0,15,14),(32,66,-1,10,10))
    plate(el,"BracerCap","ivory",(37,62,0,11,15),(36,65,1,12,14),(34,67,0,8,9))
    plate(el,"BraceLight","steel",(36,56,7,4,2),(34,62,7,4,2))
    plate(el,"BraceSide","ion",(43,57,-2,2,5),(41,64,0,2,5))
    plate(wr,"Cuff","mask",(34,53,-2,18,17),(34,57,-3,19,18))
    plate(gr,"Palm","joint",(38,42,2,22,17),(37,49,1,24,20),(34,56,-2,19,17))
    plate(gr,"Knuckles","steel",(39,43,8,22,8),(38,49,9,21,8),(34,53,6,14,6))
    plate(gr,"PalmGuard","mask",(43,48,5,11,11),(41,54,4,12,10),(38,57,3,9,7))
    plate(gr,"PalmBand","ivory",(44,52,5,9,11),(40,56,4,10,10),(38,58,3,9,9))
    plate(gr,"KnuckleLight","ion",(43,47,11,3,2),(41,53,10.4,3,2))
    # Both claw assemblies pivot exactly at the common grip. Three fingers and opposing thumb.
    def hinge(key,parent,center):
        origins[key]=point(center)
        bones[key]=pivot(key,bones[parent],origins[key]-origins[parent])
        return key
    claw=hinge("claw"+side,gr,frame["skeleton"]["joints"][gr])
    for i in [-1,0,1]:
        x0=39+i*8
        finger=hinge("finger"+str(i+1)+side,claw,(s*x0,43,6))
        x1=x0+2+i*2
        y1=35+abs(i)*2
        axle(finger,"DigitRoot",s,x0,43,5,3.9,3.4)
        plate(finger,"TalonBase","ivory",(x0,44,6,6.3,7),(x0+1.5+i,40,9,6.7,7),(x1,y1,10,5.8,6.1))
        tip=hinge("tip"+str(i+1)+side,finger,(s*x1,y1,10))
        axle(tip,"Hinge",s,x1,y1,10,2.9,2.8)
        plate(tip,"Talon","ivory",(x1,y1+.2,10,5.8,5.9),(x1-1.6,y1-4.6,11,5.2,5.6),
              (x0-5+i*.6,24+abs(i)*2,11.5,.32,.48))
    thumb=hinge("thumb"+side,claw,(s*28,48,5))
    plate(thumb,"ThumbRoot","steel",(29,51,5,6,7),(24,47,8,6,7),(24,45,9,5,6))
    plate(thumb,"Thumb","ivory",(24,46,9,5.5,6),(24,41,12,4.5,6),(28,37,14,.4,.5))

    plate(hip,"Haunch","steel",(12,44,2,13,16),(11,52,1,16,19),(10,57,0,12,15))
    plate(hip,"HipCap","ivory",(14,45,4,13,15),(12,50,4,16,16),(10,54,4,10,12))
    plate(hip,"Cuisses","joint",(12,30,-1,11,13),(12,44,1,16,19),(11,48,1,13,17))
    plate(hip,"KneeShell","steel",(12,29,4,9,7),(12,39,7,12,9),(12,43,6,8,7))
    plate(hip,"KneeBorder","mask",(12,30,8,7,3),(12,39,10,8,3))
    plate(hip,"KneeStripe","ion",(12,30,9.7,3.6,1.5),(12,38,11.8,4.5,1.5))
    plate(kn,"Greave","ivory",(13,10,-1,9,9),(12,20,1,12,14),(12,24,1,14,13),(11,27,0,11,11))
    plate(kn,"CrestPlate","ivory",(13,12,5,6,5),(12,21,8,9,5),(11,24,6,9,5))
    def shin_side(joint,name,x0,x1):
        for layer,tone,points in profiles["shin"]["layers"]:
            if layer==name:
                facet(joint,layer+"Facet",tone,points,[s*x0,s*x1],"x",.7)
    shin_side(kn,"Greave",14,19.3)
    shin_side(kn,"Heel",13,18)
    shin_side(an,"Toe",12,16)
    plate(an,"Sole","steel",(14,0,8,5,9),(13,6,6,9,14),(13,10,2,8,9))
    wing(hip,"Hamstring","steel",(13,40,-9,10,13),(12,39,-11,7,9))
    wing(hip,"Mark","ion",(13,41,-10,6,1.4),(13,41,-11.5,5,1.1))
    wing("waist","RearVent","ion",(6,76,-14,7,1.6),(6,76,-14.5,5,1.5))
    # Cylindrical thrusters. End caps and jet geometry share the nozzle pivot.
    plate(jet,"JetLink","joint",(22,33,-14,8,9),(15,42,-6,8,10))
    plate(jet,"Jet","joint",(23.24,29,-16.2,13,13),(23.24,37,-16.2,14,14),(21,42,-10,10,10))
    plate(jet,"Sleeve","steel",(23.24,29,-16.2,14,14),(23.24,31,-16.2,15,15),(23.24,35,-16.2,15,15),(23.24,36,-16.2,13,13))
    plate(jet,"Exhaust","mask",(23.24,28.2,-16.2,13,13),(23.24,30,-16.2,14,14))
    plate(jet,"ExhaustLight","ion",(23.24,28,-16.2,7.5,7.5),(23.24,29,-16.2,8,8))
    nozzle="nozzle"+side
    # Angle the outer sleeve about the outlet, not the hip hinge.
    from mathutils import Matrix
    axis=origins[nozzle]-origins[jet]
    for engine in bones[jet].children:
        if engine.type=="MESH" and not engine.name.startswith("JetLink"):
            engine.data.transform(Matrix.Translation(axis) @ Matrix.Rotation(-s*.68,4,"Y") @ Matrix.Translation(-axis))
    plate(nozzle,"Jet_Plume","ion",(23.24,8,-16.2,.6,.6),(23.24,20,-16.2,5,5),(23.24,24,-16.2,3.5,3.5))
    plate(nozzle,"Jet_Core","core",(23.24,15,-16.2,.7,.7),(23.24,23,-16.2,4.2,5.5),(23.24,25,-16.2,2,3))
    plate(hip,"KneeFork","joint",(12,39,3,13,11),(13,44,3,15,15),(13,46,3,11,11))
    plate(hip,"HipRail","steel",(18,46,-2,5,15),(15,54,-3,6,18),(11,58,-4,7,11))
    # Separate the engine barrel from its sloping cowling.
    plate("waist","PackSupport","mask",(10,73,-8,10,12),(17,87,-15,10,11),(23,96,-19,9,10))
    axle(pack,"Gimbal",s,22,96,-18,6,7,"steel")
    wing(pack,"Pod","joint",(28,98,-41,14,14),(28,99,-32,20,18),(28,99,-10,21,17),(28,94,1,15,9))
    wing(pack,"Intake","mask",(28,105,-10,16,9),(28,95,4,13,8))
    wing(pack,"IntakeLight","ion",(28,105,-4,5.5,3),(28,99,3.3,5.5,3))
    wing(pack,"Snout","steel",(28,93,-5,16,6),(28,93,4,13,5),(28,94,5,11,4))
    wing(pack,"PodHood","steel",(28,105,-33,16,4),(28,106,-22,18,6),(28,106,-11,17,6),(28,106,-8,16,5))
    wing(pack,"Turbine","mask",(28,99,-53,14,13),(28,99,-49,17,15),(28,99,-37,15,15))
    wing(pack,"TurboRim","steel",(28,99,-54,13,12),(28,99,-50,16,15))
    wing(pack,"TurboDark","mask",(28,99,-54.5,11,10),(28,99,-54,12,11))
    wing(pack,"TurboLight","ion",(28,99,-55,8,7),(28,99,-54,10,10))
    spans=[(24,36.8),(36.7,37.8),(23,39),(30,38.6),(25,36),(38.5,39.2),(34,39.6),(25,38)]
    for (name,tone,points),(inner,outer) in zip(profiles["pod"]["layers"],spans):
        facet(pack,name,tone,points,[s*inner,s*outer],"x",.16 if tone=="ion" else .55)
    wing(pack,"Dock","joint",(21,97,-14,8,10),(19,90,-9,8,9))
# Shrink the complete shell once, keeping the neck pivot in the R15 frame.
for o in bones["neck"].children:
    if o.type=="MESH" and o.name!="Collar":
        for v in o.data.vertices:
            v.co*=.93
export(base/"06-production/blockout.glb")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/"06-production/fenrir.blend"),compress=True)
