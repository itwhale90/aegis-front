"""Run with Blender --background --factory-startup after node scripts/mech/warden-sockets.mjs."""
import bpy, json, math, bmesh, sys
from mathutils import Matrix
from pathlib import Path
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='WARDEN | W-01'
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
standard_args=[arg.removeprefix('--standard-') for arg in sys.argv if arg.startswith('--standard-')]
standard=standard_args[0] if standard_args else None
if standard_args and (len(standard_args)!=1 or not standard.isascii() or not standard.isalnum()
                      or not (root/'scripts'/'blender'/(standard+'-standard.py')).is_file()):
    raise ValueError('Choose one registered standard model')
socket_file=standard+'-standard.json' if standard else 'warden-sockets.json'
sockets={}
for key,flat in json.loads((root/'test-output'/socket_file).read_text()).items():
    n=bpy.data.objects.new('Socket_'+key,None)
    scene.collection.objects.link(n)
    n.empty_display_size=.08
    n.matrix_world=C @ Matrix([flat[i:i+4] for i in range(0,16,4)]).transposed() @ C.transposed()
    sockets[key]=n
colors={'Shell':'f4d5c9','Porcelain':'ffebe1','Shadow':'c4939d','Titanium':'97768c','Grip':'584259','Joint':'342537','Inset':'170f20','Cobalt':'147bff','Ice':'59eaff','Brass':'ffaf42'}
mats={}
for key,h in colors.items():
    mat=bpy.data.materials.new(key)
    mat.use_nodes=True
    col=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    mat.diffuse_color=col
    sh=mat.node_tree.nodes.get('Principled BSDF')
    sh.inputs['Base Color'].default_value=col
    sh.inputs['Roughness'].default_value=.66
    if key in ('Ice','Cobalt'):
        sh.inputs['Emission Color'].default_value=col
        sh.inputs['Emission Strength'].default_value=.65
    mats[key]=mat

def mesh(name,color,verts,faces,bevel):
    data=bpy.data.meshes.new(name)
    data.from_pydata([(x,-z,y) for x,y,z in verts],[],faces)
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data)
    bm.free()
    data.materials.append(mats[color])
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    ob.parent=sockets[part]
    if bevel:
        mod=ob.modifiers.new('Machined edge','BEVEL')
        mod.width=bevel
        mod.segments=1
        mod.angle_limit=.39
        mod.harden_normals=False
    return ob

# Cross sections run from tail to nose (+Z in game coordinates).
def loft(name,color,sections,bevel=.035):
    verts=[]
    for x,y,z,w,h,c in sections:
        a,b=w/2,h/2
        c=min(c,a*.89,b*.89)
        verts.extend((x+u,y+v,z) for u,v in
            ((-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)))
    faces=[tuple(range(8)),tuple(range(len(verts)-8,len(verts)))]
    for j in range(0,len(verts)-8,8):
        for i in range(8):
            k=j+(i+1)%8
            faces.append((j+i,k,k+8,j+i+8))
    return mesh(name,color,verts,faces,bevel)

def box(name,col,x,y,z,w,h,d,c=.07,bevel=.018):
    return loft(name,col,[(x,y,z+sign*d/2,w,h,c) for sign in (-1,1)],bevel)

def hinge(x,y,z,r,d):
    for width,rad,col in [(d,r,'Joint'),(d+.055,r*.73,'Titanium'),(d+.08,r*.43,'Inset'),(d+.09,r*.22,'Brass')]:
        pts=[(x+s*width/2,y+rad*math.sin(i*math.pi/6),z+rad*math.cos(i*math.pi/6)) for s in (-1,1) for i in range(12)]
        mesh('Bearing',col,pts,[tuple(range(12)),tuple(range(12,24))]+[(i,(i+1)%12,12+(i+1)%12,i+12) for i in range(12)],.009)

part='Head'
loft('Helmet core','Grip',[(0,.03,-.62,.81,.80,.16),(0,0,.22,1.08,.79,.14),(0,-.1,.68,.77,.56,.11)])
loft('Swept brow','Porcelain',[(0,.54,-.67,.89,.41,.11),(0,.47,-.29,1.17,.55,.13),(0,.33,.54,1.11,.42,.08),(0,.28,.82,.87,.31,.055)])
box('Visor recess','Inset',0,-.015,.693,.87,.387,.17)
box('Lens','Cobalt',0,-.01,.789,.708,.254,.042,.05,.008)
box('Lens core','Ice',0,.025,.814,.598,.128,.019,.025,.004)
loft('Jaw','Joint',[(0,-.28,.36,.77,.23,.06),(0,-.29,.73,.59,.14,.04)])
loft('Center fin','Shell',[(0,.91,-.65,.13,.72,.026),(0,.91,-.52,.19,.89,.03),(0,.71,-.19,.16,.32,.02)],.016)
hinge(0,-.02,-.14,.21,1.06)
part='Hull'
box('Backbone','Joint',0,.05,-.15,1.37,1.09,1.19,.2)
loft('Sternum','Shell',[(0,.19,-.68,1.58,1.13,.18),(0,.17,.06,1.94,1.23,.29),(0,.17,.61,1.71,1.01,.19),(0,.16,.98,1.22,.61,.12)],.055)
loft('Abdominal guard','Grip',[(0,-.25,.46,1.23,.64,.13),(0,-.31,.96,.76,.42,.08)])
box('Vent','Inset',0,-.12,.987,.88,.19,.11,.035)
box('Status strip','Cobalt',0,-.095,1.046,.69,.071,.018,.013,.005)
box('Reactor','Grip',0,.34,-.88,1.41,1.57,.65,.14)
for i in range(4):
    box('Radiator','Inset',0,.75-i*.21,-1.222,.65,.1,.055,.02,.01)
for s in (-1,1):
    loft('Collar rail','Porcelain',[(s*.56,.68,-.41,.28,.16,.035),(s*.54,.71,.12,.26,.16,.04),(s*.46,.57,.62,.18,.09,.02)],.012)
    box('Chest latch','Titanium',s*.48,.26,.969,.094,.117,.046,.018,.006)
    x=s*.87
    box('Thrust strut','Joint',x,.77,-.78,.42,.89,.54)
    loft('Vector pod','Grip',[(x,1.11,-1.67,.84,.87,.19),(x,1.24,-1.32,1.04,1.02,.17),(x,1.25,-.28,.96,.78,.12)])
    loft('Pod lid','Titanium',[(x,1.44,-1.56,.89,.37,.12),(x,1.58,-1.21,.94,.38,.11),(x,1.54,-.29,.92,.28,.09)])
    for end,z in [(-1,-1.69),(1,-.25)]:
        box('Nozzle','Inset',x,1.2,z,.79,.55,.19,.1)
        box('Emitter','Cobalt',x,1.2,z+end*.105,.51,.27,.039,.045,.006)
        box('Emitter core','Ice',x,1.235,z+end*.127,.39,.11,.02,.02,.004)
part='Waist'
for i in range(3):
    box('Spine','Joint' if i!=1 else 'Titanium',0,.34+.16*i,0,1.02-.09*(i%2),.17,.79)
part='Hips'
box('Pelvic block','Joint',0,0,0,1.28,.57,.93,.14)
loft('Keel','Shell',[(0,0,.16,.83,.71,.16),(0,-.06,.57,.67,.73,.1),(0,-.085,.71,.47,.52,.09)])
part='Rifle'
box('Receiver','Grip',0,.33,.45,.62,.67,2.12,.09)
box('Upper rail','Titanium',0,.645,.51,.62,.17,1.91,.04)
box('Rear sight','Joint',0,.78,-.16,.38,.16,.44)
box('Grip','Inset',0,-.03,0,.19,.61,.22)
box('Front grip','Joint',-.24,.12,.54,.55,.17,.25)
box('Muzzle rim','Titanium',0,.33,1.54,.59,.66,.2)
box('Bore','Inset',0,.32,1.649,.34,.46,.042,.03,.006)
for s in (-1,1):
    part='Rifle'
    box('Inset panel','Inset',s*.314,.34,.85,.058,.52,.86)
    for z in (.69,1.03):
        box('Cell','Cobalt',s*.35,.34,z,.048,.392,.235,.02,.006)
        box('Charge','Ice',s*.377,.38,z,.014,.23,.13,.005,.002)
    suffix='L' if s<0 else 'R'
    part='Shoulder'+suffix
    hinge(0,0,0,.37,1.02)
    loft('Shoulder underlay','Joint',[(0,-.26,-.62,.96,.63,.12),(0,-.28,.54,1.03,.55,.15)])
    pad=loft('Pauldron','Shell',[(0,.08,-.78,.85,.89,.19),(s*.04,.055,-.44,1.22,1.17,.23),(s*.055,.02,.34,1.28,1.13,.18),(s*.025,-.03,.72,.98,.87,.11)],.049)
    for v in pad.data.vertices:
        v.co.z-=s*.235*v.co.x
    loft('Shoulder ridge','Porcelain',[(s*.05,.55,-.41,.68,.17,.04),(s*.05,.54,.24,.75,.17,.05),(s*.05,.425,.56,.55,.14,.04)],.017)
    for slot in (0,.105):
        box('Shoulder slot','Grip',s*(.23+slot),.09,.723,.056,.159,.028,.013,.004)
    box('Unit insignia','Cobalt',s*.7,-.09,-.02,.049,.43,.44,.02,.004)
    box('Inset enamel','Porcelain',s*.73,-.09,-.02,.019,.22,.23,.005,.002)
    part='Arm'+suffix
    box('Humerus','Joint',0,-.71,0,.47,1.23,.55)
    box('Upper sleeve','Titanium',0,-.78,0,.54,.44,.62)
    part='Elbow'+suffix
    hinge(0,0,0,.21,.46)
    part='Cuff'+suffix
    box('Radius','Grip',0,-.59,0,.55,1.16,.59)
    loft('Gauntlet','Shell',[(0,-.61,-.46,.54,.69,.12),(0,-.57,-.13,.8,.95,.17),(0,-.6,.32,.72,.88,.15),(0,-.57,.48,.43,.63,.07)])
    box('Wrist collar','Titanium',0,-1,.01,.66,.17,.67,.074)
    box('Forearm spline','Porcelain',0,-.58,.453,.29,.49,.095,.05)
    part='Hand'+suffix
    box('Palm','Joint',0,0,0,.48,.48,.57)
    for i in (-1,0,1):
        box('Digit','Grip',s*.13,-.075,i*.177,.41,.32,.164,.038)
    box('Thumb','Titanium',-s*.16,.05,.205,.23,.24,.23)
    part='Thigh'+suffix
    box('Femur','Joint',0,-.72,0,.54,1.37,.64)
    loft('Cuissard','Shell',[(0,-.4,-.54,.67,.74,.14),(0,-.48,-.2,1,1.06,.18),(0,-.55,.34,.87,1.01,.16),(-s*.04,-.64,.63,.61,.79,.12)])
    loft('Hip skirt','Shadow',[(s*.39,-.36,-.39,.23,.54,.09),(s*.48,-.38,-.12,.20,.61,.08),(s*.42,-.425,.31,.21,.49,.055)],.022)
    box('Knee recess','Grip',0,-1.04,.26,.49,.24,.22,.054)
    part='Knee'+suffix
    hinge(0,0,0,.25,.5)
    box('Knee guard','Titanium',0,0,.28,.4,.39,.19,.07)
    part='Shin'+suffix
    box('Tibia','Joint',0,-.78,0,.49,1.49,.55)
    loft('Greave','Shell',[(0,-.62,-.53,.59,.97,.09),(0,-.65,-.19,.9,1.16,.19),(0,-.69,.29,.79,1.01,.17),(0,-.64,.52,.46,.73,.11)])
    box('Calf vent','Grip',0,-.56,-.541,.44,.35,.089,.05)
    for y in (-.49,-.61):
        box('Heat sink','Titanium',0,y,-.598,.345,.054,.04,.01,.004)
    box('Ankle socket','Joint',0,-1.108,.01,.67,.18,.78,.076)
    box('Ankle guard','Shell',0,-1.28,.08,.73,.41,.85,.105)
    part='Boot'+suffix
    hinge(0,0,0,.17,.43)
    loft('Sabatons','Grip',[(0,-.16,-.32,.48,.49,.07),(0,-.16,.19,.55,.53,.1),(0,-.32,.69,.31,.31,.06)])
    box('Instep','Titanium',0,-.26,.35,.47,.37,.33)
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.overlay.show_extras=False
        area.spaces.active.region_3d.view_distance=10
bpy.context.preferences.filepaths.save_version=0
variants=['v','w','x']
selected=[v for v in variants if '--variant-'+v in sys.argv]
if len(selected)>1 or (standard and selected):
    raise ValueError('Choose one Warden variant')
stem='warden'
if standard:
    selected=['x']
if selected:
    for v in variants:
        stem='warden-'+v
        script=root/'scripts'/'blender'/(stem+'.py')
        exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
        if v==selected[0]:
            break
source=root/'tmp/initial-mechs/art/warden/source'
output=root/'tmp/initial-mechs/assets/warden'
if standard:
    stem=standard+'-standard'
    scene.name=stem
    script=root/'scripts'/'blender'/(stem+'.py')
    exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'))
    source=root/'tmp/initial-mechs/art/mechs'/standard
    output=root/'tmp/initial-mechs/assets/mechs'
    for directory in (source,output):
        directory.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(source/(stem+'.blend')),compress=True)
bpy.ops.export_scene.gltf(filepath=str(output/(stem+'.glb')),export_format='GLB',export_apply=True,export_yup=True)
