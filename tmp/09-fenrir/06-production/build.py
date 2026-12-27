"""09 Fenrir • R15 neutral frame. Author all profiles in GLB coordinates."""
from pathlib import Path
import runpy
import bmesh

base = Path(__file__).resolve().parents[1]
frame = runpy.run_path(str(base.parents[1]/"scripts/blender/humanoid-frame.py"), init_globals={"base":base})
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
    shell(sh,"Bicep","joint",(24*s,81,-2,8,8),(28*s,70,-6,6.5,7))
    axle(el,"ArmJoint",s,28,71,-6,3.75,3.9)
    shell(el,"Forearm","steel",(28*s,70,-6,7,7),(30*s,65,-5,7.8,8),(32*s,57,-4,8,8))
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
# F23. Fold a single continuous collar around the top edge of both vents.
# X, Y, Z, height, depth. A flat central chin transitions to the high sides.
collar=[(3.7,78.4,19.3,5.2,5.1),(6.7,82.7,17.2,4.9,5.5),
        (14.8,84.1,10.6,5,6.7),(16.6,83.7,7,4.3,6)]
shell("waist","Pectoral","ivory",*[(-x,*r) for x,*r in reversed(collar)],*collar,axis="x",chamfer=.36)
z("waist","Throat","mask",(0,82,10,20,9),(0,82,16,11,6),(0,81.5,18,7,4))
shell("waist","KeelPlate","steel",(0,63,7,6,4),(0,69,11,11,6),(0,75,12,13,7))
shell("waist","Belt","steel",(0,58,1,14,12),(0,62,1,17,14),(0,65,1,15,14))
# The central tasset stays under the waist while the thigh caps pivot independently.
shell("Hull","Apron","mask",(0,46.8,9.5,6,6),(0,55,9,12,7),(0,58,7,13,6))
shell("Hull","Guard","ivory",(0,48,12.5,4.6,4),(0,55.5,13.5,9,5),(0,58.6,10.5,10.2,5),chamfer=.24)
for side,s in (("L",-1),("R",1)):
    sh,el,wr,gr,hip,kn,an,pack,jet=[k+side for k in
        ["shoulder","elbow","wrist","grip","hip","knee","ankle","booster","jetMount"]]
    def wing(j,n,t,*rows):
        z(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    def plate(j,n,t,*rows):
        shell(j,n,t,*[(s*x,y,z0,w,d) for x,y,z0,w,d in rows])
    wing("neck","Temple","ivory",(9,91,8,5,5),(12,92,1,4,4),(15,94,-6,.3,.4))
    wing("neck","Jaw","steel",(8,88,3,6,8),(7,87,12,4.5,6),(3,84,17,3,2),(1,83,19,1.2,.5))
    wing("waist","Rib","joint",(12,74,6,13,14),(10,74,11,12,11),(9,73,14.6,8,7))
    wing("waist","BackLatch","steel",(9,76,-10,13,15),(7,77,-14,10,11))
    # Grille slopes out to each side, away from the breastplate.
    def rib_panel(name,tone,shape,depth):
        front=lambda x,y:depth-.60*(abs(x)-11)+.21*(y-73)
        facet("waist",name,tone,[(s*x,y) for x,y in shape],[lambda x,y:front(x,y)-2,front],bevel=.12)
    rib_panel("RibSeat","mask",[(4.8,76),(6.5,80.5),(15.5,82),(17.5,73),(10,67.8),(5.3,69)],17.1)
    rib_panel("Grille","steel",[(5.8,75.8),(7,79.4),(14.8,80.8),(16.4,73.3),(10,68.9),(6,69.9)],17.6)
    for y,width in [(71,5.3),(74.3,6.7)]:
        rib_panel("Slits","ion",[(7.5,y),(7.5+width,y+width*.39),
            (7.5+width,y+width*.39+1.45),(7.5,y+1.45)],18.1)
    cap="mantle"+side
    origins[cap]=origins[sh]
    bones[cap]=pivot(cap,bones["waist"],origins[sh]-origins["waist"])
    # F22. Flared outer pauldron. Each stripe shares the lateral plate plane.
    plate(cap,"ShoulderEdge","joint",(27,75,-1,12,12),(29,80,-2,20,18),(27,86,-2,14,15))
    plate(cap,"Shoulder","ivory",(27,77,-2,14,14),(27,83,-2,15,19),(25,89,-2,14,15))
    def side_plate(name,tone,shape,inside,outside,bevel):
        def plane(x):
            return lambda z,y:s*(x-.62*(y-77))
        facet(cap,name,tone,shape,[plane(inside),plane(outside)],"x",bevel)
    shell_edge=[(-13,78),(-10,86),(-6,89),(6,89),(11.5,85),(11,76),
                (7.5,75.4),(4,78),(-6,78),(-9,76),(-13,76)]
    side_plate("Pauldron","ivory",shell_edge,30.4,43.5,.96)
    side_plate("BehindRidge","steel",[(-14,77),(-15,81),(-11,87),(-9,87),(-11,78)],38,43,.25)
    for z0 in (-5.8,-1.5,2.8):
        side_plate("Rank","ion",[(z0,81.4),(z0+2.1,81.4),
                   (z0+3.2,86.2),(z0+1.1,86.2)],43.1,43.82,.08)
    # F17. Keep the elbow link exposed between the shoulder and the large glove.
    plate(el,"ArmLink","joint",(28,70,-6,7,7),(29,67,-5,7.1,7.2),(32,54,-4,7.4,7.5))
    plate(el,"CuffArmor","steel",(29.5,68,-4,6,8),(31,63,-3,6.5,8))
    plate(wr,"Gauntlet","joint",(32,60,-4,9,9),(33,58,-3,12,12),(34,55,-3,15,14))
    plate(wr,"Cuff","mask",(34,51,-2,14,14),(34,56,-2,16,16))
    # F16. Palm normal faces inward. Fingers run in a shallow arc across Z.
    plate(gr,"Palm","joint",(41,43,3,12,23),(39,48,3,17,26),(34,55,0,14,15))
    plate(gr,"PalmPad","mask",(36,43,4,8,19),(34,48,4,9,21),(33,52,1,9,12))
    wing(gr,"BackPlate","steel",(41,47,-10,10,9),(43,48,-5,11,12),
         (43,48,7,11,12),(41,47,15,10,10))
    # F18. Coplanar rim and inset on the dorsal face. The light clears the shell.
    def dorsal(name,tone,outline,start,end,bevel=.35):
        facet(gr,name,tone,outline,[lambda z,y:s*(start-.35*(y-49)),
                                    lambda z,y:s*(end-.35*(y-49))],"x",bevel)
    dorsal("WristCowl","ivory",[(-10,49),(-9,56),(-5,60),(6,60),(10,57),(10,51)],
           39,51)
    dorsal("Socket","mask",[(-5.1,47),(-5.1,56),(-4.2,58),(4.2,58),(5.1,56),(5.1,47)],46,52.2)
    dorsal("KnuckleLight","ion",[(-3,49),(-3,56),(3,56),(3,49)],52,52.6,.09)
    wing(gr,"Brow","steel",(42,42,-11,10,4),(47,44,-7,14,6),(48,45,2,15,6),(46,47,10,13,6),(42,44,16,10,6))
    def hinge(key,parent,center):
        origins[key]=point(center)
        bones[key]=pivot(key,bones[parent],origins[key]-origins[parent])
        return key
    claw=hinge("claw"+side,gr,frame["skeleton"]["joints"][gr])
    # The centre talon retains the calibrated contact point in a slash.
    digits=[
        ((41,44,13.4),(42.5,35,14.2),(35.2,23.6,13.6),.91),
        ((42,43,4),(44,33,5),(36,20,2.8),1.05),
        ((41,44,-5.4),(42.6,35,-5.4),(36,24,-5.2),.86)
    ]
    for i,((x0,y0,z0),(x1,y1,z1),(x2,y2,z2),w) in enumerate(digits):
        finger=hinge("finger"+str(i)+side,claw,(s*x0,y0,z0))
        axle(finger,"DigitRoot",s,x0,y0,z0,3.6*w,3.7*w)
        plate(finger,"Knuckle","joint",(x0+.45,y0-2,z0,7*w,7*w),
              (x0,y0+2,z0,8*w,8*w),(x0-1,y0+5,z0-1,7*w,7*w))
        plate(finger,"TalonBase","ivory",(x0+.4,y0-1,z0,6.4*w,6*w),
              (x1-.4,y0-5,z1,7.4*w,7*w),(x1,y1,z1,6.3*w,6.35*w))
        tip=hinge("tip"+str(i)+side,finger,(s*x1,y1,z1))
        axle(tip,"Hinge",s,x1,y1,z1,2.1*w,2.2*w)
        plate(tip,"Talon","ivory",(x1,y1+.6,z1,6.2*w,6.3*w),
              (x1-.95,y1-3.5,z1,5.75*w,5.5*w),
              (x1+.49*(x2-x1),y1+.65*(y2-y1),z1+.5*(z2-z1),3.5*w,3.3*w),
              (x2,y2,z2,.12,.18))
    thumb=hinge("thumb"+side,claw,(s*32,49,10))
    wing(thumb,"ThumbRoot","joint",(33,48,7,10,10),(31,47,13,9,9),(30,46,16,7,7))
    plate(thumb,"Thenar","steel",(28,43,17,7,7),(30,47,15,8,8),(32,50,13,7,7))
    hook=hinge("thumbTip"+side,thumb,(s*28,44,17))
    plate(hook,"Thumb","ivory",(28,45,17,6,6),(27.5,41,18,6,6),
          (28.5,37,19,4.5,4.5),(31.5,33,19,.15,.18))

    plate(hip,"Haunch","steel",(12,44,2,12,14),(11,52,1,14,15),(10,57,0,11,14))
    # A stepped ivory arch covers the upper edge and outside of the thigh.
    arch=[(7.6,50.2,8.1,4.9,6.4),(12.5,51.6,10.2,6,8.5),(14.8,50.8,9.6,6.3,10),
          (17,48.3,7.9,6.3,12),(19.6,45.8,6.3,7.6,12.5),(21,44.4,5,6,10)]
    shell(hip,"CapSeal","mask",*[(s*x*.96,y-1,z-1.2,h+.4,d-.5) for x,y,z,h,d in arch],axis="x",chamfer=.36)
    shell(hip,"HipCap","ivory",*[(s*x,y,z+.6,h,d) for x,y,z,h,d in arch],axis="x",chamfer=.36)
    plate(hip,"Cuisses","joint",(12,30,-1,11,13),(12,44,1,16,19),(11,48,1,13,17))
    # Upper knee and illuminated inset follow the thigh. Lower guard pivots with the shin.
    plate(hip,"KneeShell","steel",(12,26,3,11,10),(12,36,8,15,11),(12,43,8,14,11),(12,48,6.4,11.5,10))
    plate(hip,"KneeBorder","mask",(12,25,7.5,7,5),(12,28,9,9,5),(12,37,13,9,4),(12,39,12.5,7,4))
    plate(hip,"KneeStripe","ion",(12,27.5,11.5,4.2,1.4),(12,36.8,15.2,5.1,1.4))
    plate(kn,"Greave","joint",(13,8,1,7,8),(12,16,1,10,11),(12,23,0,11,12),(11,26,0,10,10))
    # A planar shin sweeps under the recessed knee lamp. Leave a dark ankle break.
    shell(kn,"ShinPlate","ivory",(s*13,9,6,7.5,7),(s*12,22,5,11.5,12),
          (s*12,26,3,14,12),(s*12,29,2,12,9),chamfer=.24)
    plate(kn,"AnkleSeal","mask",(13,7.4,3,10,12),(13,9,4,11,13))
    def shin_side(joint,name,x0,x1):
        for layer,tone,points in profiles["shin"]["layers"]:
            if layer==name:
                facet(joint,layer+"Facet",tone,points,[s*x0,s*x1],"x",.7)
    shin_side(kn,"Greave",13,20)
    shin_side(kn,"Bevel",13,20.1)
    shin_side(kn,"Inlay",14,18)
    shin_side(kn,"Heel",13,18)
    shin_side(an,"Spur",15,19)
    wing(an,"BootRim","joint",(13,6,7,9.5,6),(13,6,10,9.5,6),(13,5,12,9,4))
    shin_side(an,"Toe",12,16)
    plate(an,"Sole","steel",(14,-4,14,4,5),(14,0,10,7,10),(13,6,7,8,13),(13,10,2,8,9))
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
    # Layer a dark outer brow behind the white cap. Its forward edge clears the torso.
    shell(hip,"HipRail","steel",(9*s,56,-3,3,7),(14*s,55.7,-2,3.5,7),
          (19*s,53,-1,4.4,7),(22.5*s,46,-2,1.6,6),axis="x",chamfer=.36)
    # Separate the engine barrel from its sloping cowling.
    plate("waist","PackSupport","mask",(10,73,-8,10,12),(17,87,-15,10,11),(23,96,-19,9,10))
    axle(pack,"Gimbal",s,22,96,-18,6,7,"steel")
    # F10. One continuous spine between two flush lightning-shaped cheeks.
    wing(pack,"Pod","joint",(28,98,-46,15,12),(28,99,-37,20,16),(28,99,-9,21,15),(28,96,3,15,10))
    wing(pack,"Intake","mask",(28,105,-11,14,7),(28,96,5,13,8))
    wing(pack,"IntakeLight","ion",(28,105.5,-7,6.4,3.2),(28,99.3,4.25,6.4,3.2))
    wing(pack,"Snout","steel",(28,93,-5,16,5),(28,93,5,13,4),(28,94,6,11,3))
    wing(pack,"PodHood","steel",(28,105,-45,13,5),(28,105,-36,17,7),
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
    # F19. Broad white saddle joins the lateral panels across the top.
    wing(pack,"Saddle","ivory",(28,111.3,-50,21.6,1.4),(28,110.1,-44,22.8,4.7),
         (28,109.1,-36,22.9,5.2),(28,108.3,-31,22,4.3))
    # Taper the complete shell in pod space, keeping the outlet axis and mount fixed.
    for obj in bones[pack].children:
        if obj.type!="MESH" or obj.name.startswith("Gimbal"):
            continue
        for vertex in obj.data.vertices:
            pos=vertex.co+origins[pack]
            longitudinal=-pos.y
            nose=max(0,min(1,(longitudinal+23)/29))
            tail=max(0,min(1,(-longitudinal-36)/14))
            pos.x=s*28+(pos.x-s*28)*(.83-.19*nose-.12*tail)
            pos.z=99+(pos.z-99)*(.90-.08*nose)
            vertex.co=pos-origins[pack]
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
