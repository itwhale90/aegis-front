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
    shell(an,"Foot","joint",(13.8*s,0,4,7,10),(13*s,6,1,9,13),(12.7*s,11,-2,8,9))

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
shell("neck","Helmet","joint",(0,84,3,11,12),(0,90,2,21,19),(0,95,0,17,17),(0,98,-2,11,12))
z("neck","Crown","steel",(0,96,-10,10,4),(0,96,-2,15,8),(0,94,9,15,7),(0,93,14,8,6))
facet("neck","Muzzle","mask",profile("face","Mask"),[9,lambda x,y:18-abs(x)*.42],bevel=.22)
facet("neck","Visor","ion",profile("face","Glass"),[14,lambda x,y:18.45-abs(x)*.41],bevel=.06)
facet("neck","Diadem","ivory",profile("face","Diadem"),[
    lambda x,y:14-.34*abs(x)-max(y-95,0)*2.85,
    lambda x,y:20.6-.34*abs(x)-max(y-95,0)*2.85],bevel=.18)
# F12. Sweep the chest in towards a narrow sternum and keep the waist recessed.
shell("waist","Breast","joint",(0,65,3,17,13),(0,70,4,25,17),(0,80,2,31,21),(0,84,1,26,17))
z("waist","Pectoral","ivory",(0,78,11,19,8),(0,76,17,12,6),(0,75,19,7,5))
shell("waist","Belt","steel",(0,58,1,14,12),(0,62,1,17,14),(0,65,1,15,14))
shell("Hull","Guard","ivory",(0,49,9,5,5),(0,57,9,13,8),(0,61,8,10,5))
for side,s in (("L",-1),("R",1)):
    sh,el,wr,gr,hip,kn,an,pack,jet=[k+side for k in
        ["shoulder","elbow","wrist","grip","hip","knee","ankle","booster","jetMount"]]
    def wing(j,n,t,*rows):
        z(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    def plate(j,n,t,*rows):
        shell(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    wing("neck","Temple","ivory",(9,91,8,5,5),(12,92,1,4,4),(15,94,-6,.3,.4))
    wing("neck","Jaw","steel",(8,88,3,6,8),(7,87,12,4.5,6),(3,84,17,3,2),(1,83,19,1.2,.5))
    wing("waist","Rib","joint",(12,74,6,13,14),(10,74,13,12,11),(9,73,17,8,7))
    wing("waist","ChestV","ivory",(15,81,7,6,5),(11,80,14,6,5),(6,76,18,5,5))
    wing("waist","BackLatch","steel",(9,76,-10,13,15),(7,77,-14,10,11))
    # Grille slopes out to each side, away from the breastplate.
    def rib_panel(name,tone,shape,depth):
        front=lambda x,y:depth-.60*(abs(x)-11)+.21*(y-73)
        facet("waist",name,tone,[(s*x,y) for x,y in shape],[lambda x,y:front(x,y)-2,front],bevel=.12)
    rib_panel("RibSeat","mask",[(5,76),(15,80),(17,72),(10,66),(5,68)],17.6)
    rib_panel("Grille","steel",[(6,75),(15,79),(16,72),(10,67),(6,69)],18.1)
    for y in (69.3,72.6):
        rib_panel("Slits","ion",[(8,y),(14,y+2.6),(14,y+4.1),(8,y+1.55)],18.6)
    cap="mantle"+side
    origins[cap]=origins[sh]
    bones[cap]=pivot(cap,bones["waist"],origins[sh]-origins["waist"])
    plate(cap,"Shoulder","ivory",(28,75,-2,19,19),(29,81,-2,26,26),(25,89,-3,16,16))
    plate(cap,"BehindRidge","steel",(27,76,-12,16,6),(27,82,-12,18,7),(24,88,-10,14,5))
    plate(cap,"ShoulderEdge","joint",(27,73,-1,13,14),(27,76,-2,19,17))
    plate(cap,"Pauldron","steel",(39,75,-5,6,13),(39,81,-5,9,15),(31,87,-5,7,13))
    plate(cap,"PauldronEdge","ivory",(42,75,-6,3,9),(42,81,-6,4,11),(33,87,-6,3,11))
    for x in (26,29.6,33.2):
        plate(cap,"Rank","ion",(x-2,81,11.15,2.1,.65),(x-.25,86.6,7,2.1,.65))
    # F09. Taper at the elbow. Keep a band of shadow between cuff and palm.
    plate(el,"Gauntlet","joint",(30,68,-6,10,11),(32,61,-4,14,14),(34,55,-3,15,14))
    plate(el,"CuffArmor","steel",(32,65,-4,12,12),(34,59,-2,14,14),(35,55,-2,13,13))
    plate(wr,"Cuff","mask",(34,51,-2,14,14),(34,56,-2,16,16))
    plate(gr,"Palm","joint",(38,42,3,16,14),(37,47,2,21,18),(34,54,-1,15,15))
    plate(gr,"PalmPad","mask",(32,44,5,10,12),(31,48,4,11,14),(32,52,0,9,10))
    # Arched metacarpal shield across, rather than along, the fingers.
    wing(gr,"BackPlate","steel",(47,45,-10,9,8),(46,48,-5,14,13),
         (41,49,4,17,14),(36,48,11,13,10),(35,46,14,8,6))
    plate(gr,"WristCowl","ivory",(42,49,2,14,15),(40,56,1,13,15),(36,60,-1,10,12))
    plate(gr,"Socket","mask",(45,47,7.4,12,11),(45,54,7.4,12,12),(43,57,6.8,10,11))
    plate(gr,"KnuckleLight","ion",(46,48,8.6,9,10),(46,53,8.5,9,11),(45,56,8,8.8,11))
    wing(gr,"Brow","joint",(49,44,-10,9,6),(48,45,-5,12,7),(44,46,5,13,7),
         (37,45,12,14,6),(34,44,15,8,5))
    def hinge(key,parent,center):
        origins[key]=point(center)
        bones[key]=pivot(key,bones[parent],origins[key]-origins[parent])
        return key
    claw=hinge("claw"+side,gr,frame["skeleton"]["joints"][gr])
    # Knuckles sweep in depth. A distinct joint separates each finger
    # from its blade. The outer digit is shorter and curls in first.
    digits=[
        ((36,46,11),(36,39,14),(28,30.5,16),.93),
        ((42,43,4),(44,33,5),(36,20,2.8),1.05),
        ((49,44,-5),(53,34,-6),(47,21,-2),.78)
    ]
    for i,((x0,y0,z0),(x1,y1,z1),(x2,y2,z2),w) in enumerate(digits):
        finger=hinge("finger"+str(i)+side,claw,(s*x0,y0,z0))
        axle(finger,"DigitRoot",s,x0,y0,z0,4*w,3.6*w)
        plate(finger,"Knuckle","steel",(x0+.8,y0-3.5,z0,7.6*w,8.3*w),(x0,y0+1,z0,8.4*w,9*w),
              (x0-2,y0+5,z0-1,7*w,7*w))
        plate(finger,"TalonBase","ivory",(x0,y0-1,z0,5.2*w,6*w),
              (x1,y0-4,z1,7.2*w,7.5*w),(x1,y1,z1,6.6*w,6.5*w))
        tip=hinge("tip"+str(i)+side,finger,(s*x1,y1,z1))
        axle(tip,"Hinge",s,x1,y1,z1,2*w,2.05*w)
        # Short heel and long cutting face. The index hooks toward the thumb.
        plate(tip,"Talon","ivory",(x1,y1+.75,z1,6.45*w,6.4*w),
              (x1-.75,y1-3,z1,6.1*w,5.9*w),
              (x1+.55*(x2-x1),y1+.60*(y2-y1),z1+.55*(z2-z1),3.8*w,3.4*w),
              (x2,y2,z2,.12,.18))
    thumb=hinge("thumb"+side,claw,(s*28,49,6))
    wing(thumb,"ThumbRoot","joint",(30,49,3,10,9),(27,48,12,8,9),(26,47,15,7,7))
    wing(thumb,"Thenar","steel",(27,48,12,8,8),(26,47,16,7,7),(26,45,18,6,6))
    hook=hinge("thumbTip"+side,thumb,(s*26,46,17))
    plate(hook,"Thumb","ivory",(26,48,16,5,6),(26,44,19,5.4,6),(26,40,20,4,5),(29,36,19,.12,.18))

    plate(hip,"Haunch","steel",(12,44,2,12,14),(11,52,1,14,15),(10,57,0,11,14))
    plate(hip,"HipCap","ivory",(14,43,6,10,10),(12,49,6,14,15),(10,54,5,10,11))
    plate(hip,"Cuisses","joint",(12,30,-1,11,13),(12,44,1,16,19),(11,48,1,13,17))
    plate(hip,"KneeShell","steel",(12,27,2,9,7),(12,40,9,12,10),(12,44,7,8,7))
    plate(hip,"KneeBorder","mask",(12,28,6,7,3),(12,40,13,8,3))
    plate(hip,"KneeStripe","ion",(12,29,8.6,4,1.5),(12,39,14.4,4.9,1.5))
    plate(kn,"Greave","ivory",(13,8,1,8,9),(12,16,4,11,13),(12,23,1,13,14),(11,27,0,11,11))
    def shin_side(joint,name,x0,x1):
        for layer,tone,points in profiles["shin"]["layers"]:
            if layer==name:
                facet(joint,layer+"Facet",tone,points,[s*x0,s*x1],"x",.7)
    shin_side(kn,"Greave",14,18)
    plate(kn,"ShinRidge","ivory",(13,10,4,4,4),(12,19,10,9,6),(12,25,6,9,6))
    shin_side(kn,"Heel",13,18)
    shin_side(an,"Toe",12,16)
    plate(an,"Sole","steel",(14,-4,14,4,5),(14,0,10,7,10),(13,6,7,9,14),(13,10,2,8,9))
    wing(hip,"Hamstring","steel",(13,40,-9,10,13),(12,39,-11,7,9))
    wing(hip,"Mark","ion",(13,41,-10,6,1.4),(13,41,-11.5,5,1.1))
    wing("waist","RearVent","ion",(6,76,-14,7,1.6),(6,76,-14.5,5,1.5))
    # Cylindrical thrusters. End caps and jet geometry share the nozzle pivot.
    plate(jet,"JetLink","joint",(22,33,-14,8,9),(15,42,-6,8,10))
    plate(jet,"Jet","joint",(23.24,29,-16.2,13,13),(23.24,37,-16.2,14,14),(21,42,-10,10,10))
    plate(jet,"Sleeve","steel",(23.24,29,-16.2,14,14),(23.24,31,-16.2,15,15),(23.24,35,-16.2,15,15),(23.24,36,-16.2,13,13))
    plate(jet,"Exhaust","mask",(23.24,27.9,-16.2,13,13),(23.24,30,-16.2,14,14))
    plate(jet,"ExhaustLight","ion",(23.24,27.5,-16.2,5.2,5.2),(23.24,29,-16.2,7,7))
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
    plate(hip,"HipRail","steel",(17,46,1,4,7),(14,53,0,6,11),(11,56,-2,6,9))
    # Separate the engine barrel from its sloping cowling.
    plate("waist","PackSupport","mask",(10,73,-8,10,12),(17,87,-15,10,11),(23,96,-19,9,10))
    axle(pack,"Gimbal",s,22,96,-18,6,7,"steel")
    # F10. One continuous spine between two flush lightning-shaped cheeks.
    wing(pack,"Pod","joint",(28,98,-46,15,12),(28,99,-37,20,16),(28,99,-9,21,15),(28,96,3,15,10))
    wing(pack,"Intake","mask",(28,105,-11,14,7),(28,96,5,13,8))
    wing(pack,"IntakeLight","ion",(28,105.5,-7,6.4,3.2),(28,99.3,4.25,6.4,3.2))
    wing(pack,"Snout","steel",(28,93,-5,16,5),(28,93,5,13,4),(28,94,6,11,3))
    wing(pack,"PodHood","steel",(28,106,-45,13,5),(28,107,-36,17,8),
         (28,105,-23,17,8),(28,104,-11,17,7),(28,103,-8,15,5))
    wing(pack,"Turbine","mask",(28,99,-59,14,12),(28,99,-55,17,14),(28,99,-41,15,15))
    wing(pack,"TurboRim","steel",(28,99,-60,13,12),(28,99,-56,16,15))
    wing(pack,"TurboDark","mask",(28,99,-60.5,11,10),(28,99,-60,12,11))
    wing(pack,"TurboLight","ion",(28,99,-61,8,7),(28,99,-60,10,10))
    spans=[(20,36.8),(36.7,37.8),(17,39),(23,38.6),(21,36),(38.5,39.2),(34.8,39.6)]
    for (name,tone,points),(inner,outer) in zip(profiles["pod"]["layers"],spans):
        facet(pack,name,tone,points,[s*inner,s*outer],"x",.16 if tone=="ion" else .55)
        if name=="Flash":
            # Mirror the white fairing about this pod's own X=±28 axis.
            facet(pack,"FlashInner",tone,points,[s*(56-outer),s*(56-inner)],"x",.55)
    wing(pack,"Dock","joint",(21,97,-14,8,10),(19,90,-9,8,9))
# Shrink the complete shell once, keeping the neck pivot in the R15 frame.
for o in bones["neck"].children:
    if o.type=="MESH" and o.name!="Collar":
        for v in o.data.vertices:
            v.co.x*=.78
            v.co.y*=.86
            v.co.z*=.82
export(base/"06-production/blockout.glb")
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/"06-production/fenrir.blend"),compress=True)
