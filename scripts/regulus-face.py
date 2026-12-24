"""Invoked by build-regulus.py --face r2 through r6, r8, r9 or r10 after creating the R1 rig."""
# Keep shoulder spacing and body fixed; rest the head farther back on its bearing.
neck.location.y+=2.2
origins['neck'].y+=2.2
for ob in list(neck.children):
    if ob.type!='MESH':
        continue
    if ob.name.startswith('Armor') and variant!='r2':
        bpy.data.objects.remove(ob,do_unlink=True)
    elif not ob.name.startswith('Frame_Pivot') and not ob.name.startswith('Frame_Axle'):
        ob.scale=(.88,.88,.92 if 'Spire' not in ob.name else 1)
for key in ('crown','crest'):
    nodes[key].location.z*=.92 if key=='crown' else 1

def faceplate(name,tone,outline,thickness,side=1,edge=.1,parent=neck):
    # Contours run in XYZ. Each vertex has its own depth. A returned perimeter
    # keeps the cheek, eye and brow closed when viewed at grazing angles.
    return rings(parent,name,tone,[[(side*x,y,z-d) for x,y,z in outline]
                                    for d in (0,thickness)],edge)

def sculpt(detailed):
    if detailed:
        # The front lip of the shoulder used to hide the lens in profile.
        # Sweep its upper rim back while keeping the shoulder pivot fixed.
        for ob in list(waist.children):
            if ob.name.startswith('Armor_Collar'):
                bpy.data.objects.remove(ob,do_unlink=True)
            elif ob.name.startswith(('Armor_CrestPlate','Armor_Escutcheon','Armor_MantleCap','Armor_Mantle')):
                for v in ob.data.vertices:
                    y=v.co.z+origins['waist'].z
                    z=-v.co.y-origins['waist'].y
                    v.co.y+=max(0,y-81)*.88*max(0,min(1,(z+5)/10))
    nodes['crown'].location.z=99-origins['neck'].z
    nodes['crest'].location.y=-4-origins['neck'].y
    if variant in ('r5','r6','r8','r9','r10'):
        script=root/'scripts/regulus-precision.py'
        exec(compile(script.read_text(encoding='utf-8-sig'),str(script),'exec'),globals())
        precision_helmet(layered=variant in ('r6','r8','r9','r10'))
    else:
        original_helmet(detailed)
    if not detailed:
        return
    for side in (-1,1):
        # A recessed socket and two sloping ridges frame the neck from below.
        faceplate('Gorget','Steel',[(0,79,17),(6.8,80,15.8),(8.6,84,11.45),
                  (5,83.85,10),(0,83.55,12)],4,side,.17,waist)
        faceplate('ChestRidge','Ceramic',[(0,79.8,19.15),(5.2,79.8,18.17),
                  (7.85,84.5,12.55),(4.8,83.35,13.55),(0,83,15.55)],1.4,side,.16,waist)
        faceplate('Intake','Graphite',[(5.1,80,17.85),(10.6,83.3,15.2),
                  (11.7,79.5,14.55),(8,77.5,16.35)],2.25,side,.12,waist)
        faceplate('Clavicle','Ceramic',[(5.4,80.15,18.53),(8.7,84.3,14.5),
                  (12.5,83.2,13.9),(11,79.2,16.8),(8.2,78.45,18.1)],1.7,side,.11,waist)
    if detailed:
        for ob in waist.children:
            if ob.name.startswith(('Armor_Heart','Armor_Reactor')):
                ob.location.y-=1.1

def original_helmet(detailed):
    # Crown narrows into a swept chin; the face is recessed behind the lens.
    rings(neck,'Helmet','Plate',[
        [(-3,85,-3),(-5,86,2),(-3,86,7),(0,85,8.5),(3,86,7),(5,86,2),(3,85,-3),(0,86,-5)],
        [(-6,89,-5),(-8,90,2),(-6,90,7),(0,89,10),(6,90,7),(8,90,2),(6,89,-5),(0,90,-7)],
        [(-6,96,-5),(-8,95,2),(-6,95,8),(0,94,11),(6,95,8),(8,95,2),(6,96,-5),(0,96,-7)],
        [(-3,98,-3),(-4,99,1),(-3,98,5),(0,98,7),(3,98,5),(4,99,1),(3,98,-3),(0,99,-4)]
    ],.18)
    # The central spear is a tapered diamond, with a ridge along its leading edge.
    rings(neck,'Spire','Trim',[
        [(-2.3,94,9),(0,93,11),(2.3,94,9),(0,94,6)],
        [(-2.1,105,6),(0,104,8.6),(2.1,105,6),(0,105,4)],
        [(-.14,120.8824,4),(0,120.8824,4.24),(.14,120.8824,4),(0,120.8824,3.8)]
    ],.08)
    for side in (-1,1):
        faceplate('Mask','Graphite',[(0,93,13),(7.4,95,8),(7,89,6),
                  (3,86,9),(0,85.1,10.8)],3.2,side)
        # A continuous pair of swept eye panels, closed at the bridge.
        faceplate('Visor','Glass',[(0,90.65,13.48),(5.1,92.4,10.58),
                  (6.7,92.8,8.9),(5.75,90.3,9.22),(2.15,87.8,11.94),(0,87.5,12.55)],1.05,side,.055)
        faceplate('Blade','Trim',[(0,91.65,14),(5.3,94,11.88),(14.8,105,-1.2),
                  (7.6,101,6.9),(2.1,95.8,11.25),(0,94.8,12.9)],2.55,side)
        faceplate('Ear','Plate',[(6,93,7),(9,96,3),(14.3,98,-7),
                  (11,93,-4),(8,90,2)],2.4,side)
        if not detailed:
            continue
        faceplate('LensCore','Glass',[(0,89.85,13.63),(4.65,91.48,10.99),
                  (3.64,90.04,11.52),(.26,88.75,13.29)],.22,side,.025)
        # Stepped metalwork. Thin bevels, deep temple vent, separate jaw return.
        faceplate('BrowSeal','Graphite',[(0,90.95,13.88),(5.8,93.12,11.16),
                  (9,96.9,6.6),(6.3,94.75,10.96),(0,92.1,14.05)],1.28,side,.06)
        faceplate('BrowLip','Ceramic',[(0,91.8,14.25),(5.4,94,12.16),
                  (9.4,98.9,6.78),(5.1,95.38,12.1),(0,93.21,14.32)],.58,side,.07)
        faceplate('Cheek','Ceramic',[(6.9,91.8,8.3),(9,92,4.6),(11.5,92,-1.8),
                  (9,89.1,2.65),(6.1,88.1,8.34)],1.92,side,.13)
        faceplate('Jaw','Steel',[(0,85.1,11.2),(3.25,86.2,9.95),(5.25,88.33,9.62),
                  (2.2,87.35,12),(0,87.04,12.54)],1.3,side)
        faceplate('TempleVent','Graphite',[(7.9,94,4),(9.6,95.25,1),
                  (11.9,95.8,-3),(10.4,94,-1.75)],1.1,side,.04)
        faceplate('SpireEdge','Ceramic',[(0,96,11.3),(.94,98.7,10.2),(.08,118.8,5.2)],.68,side,.04)

if variant!='r2':
    sculpt(variant!='r3')
