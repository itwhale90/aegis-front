"""Warden V shell set. Executed inside build-warden.py with --variant-v."""
scene.name='WARDEN V | Sheet 05'
def clear_socket(key,keep=()):
    for obj in list(sockets[key].children):
        if not obj.name.startswith(keep):
            bpy.data.objects.remove(obj,do_unlink=True)

# Vertical octagonal sections: height, centre x/z, width, depth, chamfer.
def vertical(name,color,rings,edge=.024):
    verts=[]
    for y,x,z,w,d,c in rings:
        a,b=w/2,d/2
        verts.extend((x+u,y,z+v) for u,v in (
            (-a+c,-b),(a-c,-b),(a,-b+c),(a,b-c),(a-c,b),(-a+c,b),(-a,b-c),(-a,-b+c)))
    faces=[tuple(range(8)),tuple(range(len(verts)-8,len(verts)))]
    for j in range(0,len(verts)-8,8):
        for i in range(8):
            k=j+(i+1)%8
            faces.append((j+i,k,k+8,j+i+8))
    return mesh(name,color,verts,faces,edge)

part='Head'
clear_socket(part)
box('Neck','Joint',0,-.36,-.11,.57,.46,.59)
loft('Dark optical housing','Joint',[(0,.08,-.62,.85,.62,.13),(0,.03,.36,1.03,.81,.15),(0,-.05,.71,.82,.61,.095)])
loft('Helmet shell','Shell',[(0,.28,-.59,.87,.61,.14),(0,.43,-.14,1.14,.56,.15),(0,.375,.38,1.09,.47,.11),(0,.265,.81,.81,.27,.05)])
box('Visor recess','Inset',0,-.012,.695,.905,.332,.16)
box('Lens','Cobalt',0,-.024,.794,.755,.238,.055,.05,.007)
box('Lens core','Ice',0,-.005,.827,.676,.145,.02,.025,.004)
loft('Jaw','Grip',[(0,-.267,.39,.77,.27,.06),(0,-.245,.745,.58,.21,.035)])
loft('Center fin','Porcelain',[(0,.88,-.70,.17,.96,.02),(0,.92,-.51,.194,.82,.025),(0,.71,-.235,.156,.32,.024)],.016)
for s in (-1,1):
    box('Ear module','Grip',s*.506,.084,-.22,.235,.41,.73,.048)
    box('Cheek','Shell',s*.448,-.018,.367,.145,.404,.411,.043)
part='Hull'
clear_socket(part,('Backbone','Radiator','Reactor','Thrust strut','Vector pod','Pod lid','Emitter','Nozzle'))
loft('Chest shell','Shell',[(0,.19,-.53,1.47,.87,.18),(0,.13,-.14,1.82,1.08,.25),(0,.135,.58,1.75,.92,.17),(0,.14,1.035,1.16,.63,.095)])
loft('Sternum wedge','Grip',[(0,-.27,.43,1.04,.75,.11),(0,-.357,.79,.81,.63,.05),(0,-.203,1.007,.68,.31,.05)])
box('Vent frame','Inset',0,.028,1.034,.91,.235,.092,.034)
box('Status strip','Cobalt',0,.037,1.09,.731,.122,.03,.018,.004)
for s in (-1,1):
    loft('Shoulder bridge','Porcelain',[(s*.59,.47,-.52,.365,.35,.041),(s*.58,.566,.21,.37,.228,.04),(s*.564,.442,.64,.31,.163,.035)])
    for y in (1.14,1.23):
        box('Nozzle vanes','Cobalt',s*.87,y,-1.829,.46,.025,.035,.007,.003)
part='Hips'
clear_socket(part,('Pelvic block',))
vertical('Pelvic guard','Shell',[(.32,0,.407,.77,.52,.1),(.074,0,.56,.688,.526,.08),(-.49,0,.48,.391,.413,.06)])
part='Rifle'
clear_socket(part,('Bore','Grip','Front grip'))
loft('Breech','Grip',[(0,.31,-.558,.497,.49,.09),(0,.354,-.29,.65,.66,.111),(0,.35,.442,.592,.61,.085)])
box('Carbine shroud','Titanium',0,.34,.993,.599,.69,1.25,.08,.026)
box('Squared muzzle','Grip',0,.326,1.59,.59,.69,.082,.056)
box('Receiver rail','Titanium',0,.637,.02,.516,.172,.66,.046)
for s in (-1,1):
    part='Rifle'
    box('Receiver seam','Inset',s*.323,.35,.015,.017,.068,.54,.007,.003)
    for z in (.805,1.132):
        box('Cell collar','Joint',s*.3,.338,z,.047,.428,.26,.016,.007)
        box('Charge','Cobalt',s*.33,.339,z,.021,.363,.208,.009,.004)
        box('Indicator','Ice',s*.343,.349,z,.008,.292,.10,.003,.002)
    suffix='L' if s<0 else 'R'
    part='Shoulder'+suffix
    clear_socket(part,('Bearing','Shoulder underlay'))
    pad=vertical('Sloping mantle','Shell',[(.59,0,-.06,.827,.982,.16),(.414,s*.04,-.02,1.18,1.336,.17),(-.298,s*.044,.042,1.223,1.359,.149),(-.482,s*.04,.032,1.034,1.05,.161)])
    for v in pad.data.vertices:
        v.co.z-=s*.262*v.co.x
    if s<0:
        box('Warden marking','Cobalt',s*.653,-.117,.033,.028,.465,.483,.013,.004)
        box('Hollow square','Shell',s*.67,-.117,.033,.019,.25,.26,.007,.003)
    part='Arm'+suffix
    clear_socket(part,('Humerus',))
    vertical('Upper bracer','Shadow',[(-.47,0,0,.59,.71,.11),(-.79,0,0,.63,.68,.1),(-1.02,0,.02,.531,.563,.08)])
    part='Cuff'+suffix
    clear_socket(part,('Radius','Wrist collar'))
    vertical('Forearm shell','Shell',[(-.18,0,-.04,.536,.666,.12),(-.439,s*.04,.03,.829,.865,.16),(-.975,0,.029,.711,.711,.113)])
    part='Hand'+suffix
    clear_socket(part,('Palm',))
    for i in (-1.5,-.5,.5,1.5):
        box('Finger','Titanium',s*.093,-.192,i*.155,.478,.269,.119,.026,.009)
    box('Thumb','Titanium',-s*.207,-.045,.247,.196,.246,.254)
    box('Knuckle shield','Shell',s*.234,.098,-.014,.283,.27,.64,.067)
    part='Thigh'+suffix
    clear_socket(part,('Femur','Knee recess'))
    vertical('Thigh wedge','Shell',[(-.238,0,.04,.733,.853,.149),(-.65,0,.07,.856,.99,.169),(-1.086,-s*.055,.08,.644,.738,.082)])
    vertical('Floating hip skirt','Shell',[(.02,s*.324,-.076,.18,.634,.054),(-.316,s*.435,-.082,.252,.872,.084),(-.712,s*.468,-.126,.135,.626,.051)])
    part='Knee'+suffix
    clear_socket(part,('Bearing',))
    box('Floating knee','Grip',0,-.055,.248,.382,.451,.269,.057)
    part='Shin'+suffix
    clear_socket(part,('Tibia','Ankle socket'))
    vertical('Tapered greave','Shell',[(-.14,0,-.124,.614,.711,.124),(-.485,0,-.069,.88,.951,.159),(-.728,0,-.024,.672,.826,.123),(-1.265,0,-.01,.455,.559,.064)])
    vertical('Ankle cuff','Shell',[(-1.09,0,.03,.604,.706,.108),(-1.398,0,.048,.748,.808,.118),(-1.48,0,.024,.624,.73,.105)])
    part='Boot'+suffix
    clear_socket(part,('Bearing',))
    loft('Pointed foot','Grip',[(0,-.135,-.371,.445,.376,.071),(0,-.21,.23,.46,.47,.081),(0,-.369,.775,.172,.217,.052)])
    box('Instep','Titanium',0,-.124,.163,.411,.321,.312,.066)
