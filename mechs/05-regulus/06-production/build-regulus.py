"""Blender 4.5 --background --factory-startup --python mechs/05-regulus/06-production/build-regulus.py"""
import bpy, bmesh, json, math, sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree

production=Path(__file__).resolve().parent
root=production.parents[2]
art=root/'test-output'
art.mkdir(exist_ok=True)
data=json.loads((production.parent/'02-blueprint/joints.json').read_text(encoding='utf-8-sig'))
points={p['id']:Vector((p['X'],-p['Z'],p['Y'])) for p in data['points']}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='REGULUS R1 | Neutral'
def add(name,mesh=None):
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    return obj

base=add('Regulus_R1')
nodes={}
materials={}
for name,tone in [('Graphite',.052),('Steel',.18),('Plate',.37),('Ceramic',.68),('Trim',.49),('Glass',.88)]:
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(tone,tone,tone,1)
    mat.metallic=.12
    mat.roughness=.62
    materials[name]=mat

def joint(key,parent=None,s=0):
    suffix=('L' if s<0 else 'R') if s else ''
    a=add(key+suffix)
    a.empty_display_size=.7
    a.parent=parent or base
    pos=points[key].copy()
    pos.x*=s
    nodes[a.name]=a
    a.location=pos-origins[a.parent.name]
    origins[a.name]=pos
    return a

origins={base.name:Vector()}
def mesh(n,name,tone,vs,faces,edge=.35,group='Armor'):
    m=bpy.data.meshes.new(name)
    m.from_pydata([Vector((x,-z,y))-origins[n.name] for x,y,z in vs],[],faces)
    bm=bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(m)
    bm.free()
    m.materials.append(materials[tone])
    ob=add(group+'_'+name,m)
    ob.parent=n
    if edge:
        mod=ob.modifiers.new('Edge','BEVEL')
        mod.width=edge
        mod.segments=1
        mod.angle_limit=.38
    return ob

def rings(n,name,tone,sections,edge=.34,group='Armor'):
    k=len(sections[0])
    v=sum(sections,[])
    faces=[list(range(k)),list(range(len(v)-k,len(v)))]
    for start in range(0,len(v)-k,k):
        for j in range(k):
            a=start+j
            b=start+(j+1)%k
            faces.append((a,b,b+k,a+k))
    return mesh(n,name,tone,v,faces,edge,group)

def shell(n,name,tone,*rows,edge=.34,group='Armor'):
    sections=[]
    for y,x,z,w,d in rows:
        a,b=w/2,d/2
        c=min(a,b)*.46
        sections.append([(x+i,y,z+j) for i,j in [(-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)]])
    return rings(n,name,tone,sections,edge,group)

def panel(n,name,tone,outline,z,d,s=1,group='Armor',edge=.24):
    return rings(n,name,tone,[[(s*x,y,t) for x,y in outline] for t in (z-d,z)],edge,group)

def tube(n,name,tone,a,b,r,r2=None,group='Frame'):
    vec=(b-a).normalized()
    i=vec.orthogonal().normalized()
    j=vec.cross(i)
    sections=[]
    for pos,radius in ((a,r),(b,r2 or r)):
        section=[]
        for idx in range(12):
            t=idx*math.pi/6
            x,z,y=pos+radius*(math.cos(t)*i+math.sin(t)*j)
            section.append((x,y,-z))
        sections.append(section)
    rings(n,name,tone,sections,.17,group)

def link(a,b,r):
    tube(a,'Spar','Steel',origins[a.name],origins[b.name],r,r*.83)

def hinge(n,r):
    p=origins[n.name]
    h=Vector((r,0,0))
    tube(n,'Pivot','Graphite',p-h,p+h,r)
    tube(n,'Axle','Steel',p-1.08*h,p+1.08*h,r*.62)

waist=joint('waist')
neck=joint('neck',waist)
joint('crown',neck)
joint('crest',neck)
link(waist,neck,4)
shell(neck,'Sensor','Steel',(86,0,4,8,9),(95,0,5,12,12),(98,0,5,9,10),group='Frame')
hinge(waist,4)
hinge(neck,3)
shell(base,'Pelvis','Steel',(66,0,0,12,11),(59,0,0,21,12),(51,0,1,11,10),group='Frame')
shell(waist,'Core','Graphite',(67,0,1,10,10),(79,0,0,21,16),(84,0,0,14,11),group='Frame')
shell(waist,'Chest','Plate',(68,0,1,11,13),(77,0,4,25,26),(84,0,3,21,19))
panel(waist,'Heart','Graphite',[(-6,80),(6,80),(3,70),(-3,70)],17.4,5)
panel(waist,'Reactor','Glass',[(-3.6,78),(3.6,78),(1.8,72),(-1.8,72)],18.1,1.4)
shell(neck,'Helmet','Plate',(84.5,0,6,9,12),(91,0,5,21,21),(97,0,4,17,18),(100,0,4,11,10))
panel(neck,'Mask','Graphite',[(-9,94),(9,94),(5,87),(0,84),(-5,87)],15.2,6)
panel(neck,'Visor','Glass',[(-6,91.7),(0,90),(6,91.7),(3,88),(0,87),(-3,88)],15.9,2)
shell(neck,'Spire','Trim',(94,0,12,6,5),(107,0,9,4,4),(points['crest'].z,0,6.64,.4,.5),edge=.1)
panel(base,'Apron','Ceramic',[(-5,64),(5,64),(4,55),(1,50),(-1,50),(-4,55)],15,8)
shell(waist,'Backbone','Steel',(70,0,-10,12,9),(86,0,-11,18,9),group='Frame')

for s in (-1,1):
    arm=joint('shoulder',waist,s)
    elbow=joint('elbow',arm,s)
    wrist=joint('wrist',elbow,s)
    hand=joint('grip',wrist,s)
    hip=joint('hip',base,s)
    knee=joint('knee',hip,s)
    ankle=joint('ankle',knee,s)
    toe=joint('toe',ankle,s)
    pod=joint('booster',waist,s)
    joint('packTop',pod,s)
    jet=joint('jetMount',hip,s)
    nozzle=joint('nozzle',jet,s)
    for n,r in [(arm,4.1),(elbow,3.2),(wrist,2.6),(hip,4),(knee,3.6),(ankle,2.5)]:
        hinge(n,r)
    for a,b,r in [(waist,arm,3),(arm,elbow,2.8),(elbow,wrist,2.5),(wrist,hand,2),(hip,knee,3.3),(knee,ankle,2.55),(ankle,toe,.45)]:
        link(a,b,r)
    tube(base,'Hip','Steel',Vector((0,0,59)),origins[hip.name],3.7)
    shell(neck,'Blade','Ceramic',(90,s*1.8,15,3.6,3),(94,s*5,15,8,4),(100,s*10,9,7,3),(106,s*16,4,.4,.5),edge=.16)
    panel(neck,'Ear','Plate',[(6,94),(12,99),(17,99),(11,93),(7,90)],8,8,s)
    panel(waist,'Collar','Ceramic',[(4,84),(12,83),(11,75),(7,78),(4,78)],15,10,s)
    shell(waist,'Mantle','Plate',(75.5,20*s,1,10,16),(80,27*s,0,28,25),(88,27*s,-2,22,19),(92,26*s,-3,15,13))
    panel(waist,'CrestPlate','Trim',[(13,85),(22,91),(34,89),(41,84),(32,78),(25,77),(17,73),(12,78)],13,8,s)
    panel(waist,'Escutcheon','Steel',[(13,86),(19,91),(28,91),(25,82),(17,76),(13,79)],14,2,s)
    panel(waist,'MantleCap','Ceramic',[(28,91),(35,89),(39,85),(33,81),(25,81)],13.8,3,s)
    shell(arm,'Bicep','Steel',(73,26*s,-4,7,7),(71.5,27*s,-5,8.5,8.5))
    shell(elbow,'Bracer','Ceramic',(69,28*s,-6,9,10),(66,29*s,-5,12,12),(58,31*s,-4,9,10))
    shell(elbow,'Cuff','Steel',(62,31*s,-4,11.5,12),(57,32*s,-4,11,10))
    shell(hand,'Fist','Graphite',(57,32*s,-3,8,9),(52,32*s,-2,10,10),(47,32*s,-2,7,7))
    for i in range(3):
        x=s*(29+3*i)
        shell(hand,'Digit','Steel',(54,x,2,2.8,4),(49,x,2,2.5,3),edge=.18)
    shell(base,'Fauld','Plate',(66,13*s,1,9,12),(59,16*s,1,12,17),(52,18*s,2,8,16))
    panel(base,'HipTrim','Trim',[(5,66),(12,63),(11,60),(6,62)],11,6,s)
    shell(hip,'UpperLeg','Steel',(56,s*8,0,9,11),(46,s*10,0,11,13),(39,s*10,0,10,12))
    shell(hip,'Cuisses','Ceramic',(42,s*10,0,10,13),(36,s*10,-1,13,17),(28.5,s*11,-2,7,10))
    shell(knee,'Greave','Ceramic',(24.5,s*11,-2,11,12),(20,s*12,-2,14,15),(10,s*13,0,7,10))
    panel(knee,'KneeGuard','Steel',[(7,26),(15,26),(12,20),(10,20)],6,6,s)
    shell(ankle,'Boot','Plate',(13,13*s,-3,8,9),(8,13*s,0,10,11),(0,13.82*s,5.84,1.1,1.2),edge=.14)
    shell(arm,'JointCollar','Plate',(75,26*s,-3,8,9),(72,27*s,-5,9,9),group='Frame')
    tube(waist,'SocketBeam','Steel',Vector((0,0,79)),origins[arm.name],3)
    tube(waist,'PackStrut','Steel',Vector((s*6,11,82)),origins[pod.name],3.5,group='Pack')
    shell(pod,'Engine','Plate',(90,28*s,-16,16,17),(103,28*s,-15,18,19),(111,28*s,-15,14,15),(114.7059,28*s,-15,9,12),group='Pack')
    shell(pod,'Cap','Ceramic',(101,s*28,-14,18.5,19),(109,s*28,-14,14,16),group='Pack')
    for z in (-24, -4):
        panel(pod,'Grille','Graphite',[(23,104),(33,104),(33,93),(23,93)],z,2,s,'Pack')
        for y in [95,98,101]:
            panel(pod,'Vane','Trim',[(25,y),(31,y),(31,y+1.6),(25,y+1.6)],z+.6,1,s,'Pack',.12)
    shell(pod,'Wing','Ceramic',(102,s*37,-14,6,6),(96,s*41,-16,11,8),(85,s*53,-24,7,5),(78,s*58,-27,.5,.7),group='Pack')
    shell(pod,'Vane','Plate',(94,s*37,-15,6,6),(82,s*42,-18,10,9),(61,s*51,-27,7,5),(51,s*57,-31,.6,.8),group='Pack')
    shell(pod,'Tip','Trim',(67,s*49,-24,6,3),(60,s*52,-26,7,4),(51,s*57,-31,.8,1),group='Pack')
    tube(hip,'JetStrut','Steel',Vector((s*10,1,45)),origins[jet.name],2.4,group='Pack')
    a,b=origins[jet.name],origins[nozzle.name]
    tube(jet,'Thrust','Steel',a,b,4.5,5.1,'Pack')
    tube(jet,'Sleeve','Plate',a,a.lerp(b,.68),5.2,5.6,'Pack')
    tube(jet,'Exhaust','Glass',a.lerp(b,.94),b+1.2*(b-a).normalized(),3,3,'Pack')
    shell(jet,'SideFin','Plate',(48,s*17,-7,6,6),(43,s*21,-9,9,7),(33,s*30,-18,.7,.8),group='Pack')

variant='r1'
weapon_only='--lance' in sys.argv
if weapon_only and '--face' not in sys.argv:
    raise ValueError('Use --face r10 --lance')
if '--face' in sys.argv:
    variant=sys.argv[sys.argv.index('--face')+1]
    if weapon_only and variant!='r10':
        raise ValueError('Detailed lance uses the r10 rig')
    if variant not in ('r2','r3','r4','r5','r6','r8','r9','r10'):
        raise ValueError('Expected r2 through r6, r8, r9 or r10 (r7 uses r6 geometry)')
    script=production/'regulus-face.py'
    exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
    if variant in ('r8','r9','r10'):
        script=production/'regulus-detail.py'
        exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
    if variant in ('r9','r10'):
        script=production/'regulus-finish.py'
        exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
    if variant=='r10':
        script=production/'regulus-armor.py'
        exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
    scene.name='REGULUS '+variant.upper()+' | Neutral'
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        space=area.spaces.active
        space.overlay.show_extras=False
        space.shading.color_type='MATERIAL'
        space.region_3d.view_location=(0,0,60)
        space.region_3d.view_distance=185
bpy.context.preferences.filepaths.save_version=0
# Inspect only moving outer plates against adjacent rigid assemblies.
def check_clearance(degrees):
    deps=bpy.context.evaluated_depsgraph_get()
    def tree(obj):
        ob=obj.evaluated_get(deps)
        return BVHTree.FromPolygons([ob.matrix_world@v.co for v in ob.data.vertices],
                                    [p.vertices[:] for p in ob.data.polygons])
    for suffix in ['L','R']:
        groups=[]
        for keys in [('shoulder','elbow','wrist','grip'),('waist','booster','Regulus_R1','neck'),('knee','ankle'),('hip','jetMount')]:
            objects=[o for k in keys for o in (base if k=='Regulus_R1' else nodes[k+('' if k in ('waist','neck') else suffix)]).children
                     if o.type=='MESH' and o.name.startswith(('Armor','Pack'))]
            groups.append([(o.name,tree(o)) for o in objects])
        for a,b in [(0,1),(2,3),(0,3),(0,2)]:
            for name,t in groups[a]:
                for name2,u in groups[b]:
                    if t.overlap(u):
                        raise ValueError(('CONTACT',degrees,suffix,name,name2))
for arm_angle in range(0,31,5):
  for angle in range(0,31,5):
    for s in ['L','R']:
        nodes['shoulder'+s].rotation_euler.y=math.radians(arm_angle*(1 if s=='L' else -1))
        nodes['knee'+s].rotation_euler.x=math.radians(angle)
    bpy.context.view_layer.update()
    check_clearance((arm_angle,angle))
print('PASS: 49 pose pairs')
for joint_node in nodes.values():
    joint_node.rotation_euler=(0,0,0)
bpy.context.view_layer.update()
if weapon_only:
    # The R15 exporter consumes the assembled rig. Keep the standalone lance with intermediates.
    temp=root/'test-output'
    temp.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(temp/'regulus-equipped.glb'),export_format='GLB',export_apply=True,export_yup=True)
    # Export at the grip origin so all existing poses remain interchangeable.
    art=temp
    variant='lance'
    mount=bpy.data.objects['lance']
    mount.parent=None
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [mount,*mount.children]:
        obj.select_set(True)
else:
    bpy.ops.wm.save_as_mainfile(filepath=str(art/f'regulus-{variant}.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(art/f'regulus-{variant}.glb'),export_format='GLB',export_apply=True,export_yup=True,use_selection=weapon_only)
