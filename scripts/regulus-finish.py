"""Regulus R9. Refit the lens, outer castings and hand-held lance on R8 sockets."""

def optics():
    remove_panels(neck,'Armor_Visor','Armor_LensCore','Armor_Mask','Armor_Jaw',
                  'Armor_LayerJaw','Armor_Cheek','Armor_LayerCheek')
    # Narrow the light at the corners, not the bridge. Each cross-section
    # carries the rim, lens and hot centre on the same swept surface.
    # x, lower edge, upper edge, front depth at top, depth at bottom
    profile=[(0,85.08,88.43,13.08,12.14),(1.02,85.27,88.64,12.61,11.68),
             (3.38,87.32,89.84,10.76,9.98),(5.05,88.83,90.78,9.1,8.48),
             (5.95,90.18,91.32,7.9,7.6)]
    for s in (-1,1):
        def lens(name,stations,edge):
            sections=[]
            for x,lo,hi,zt,zb in stations:
                sections.append([(s*x,lo,zb),(s*x,hi,zt),(s*x,hi,zt-.32),(s*x,lo,zb-.32)])
            rings(neck,name,'Glass',sections,edge)
        lens('Visor',profile,.027)
        core=[]
        for (x,lo,hi,zt,zb),a,b in zip(profile,[.32,.35,.46],[.74,.73,.68]):
            core.append((x,lo+a*(hi-lo),lo+b*(hi-lo),zb+b*(zt-zb)+.11,zb+a*(zt-zb)+.11))
        lens('LensCore',core,.014)
        rings(neck,'Mask','Graphite',[
            [(s*x,lo-1.22,zb-1.02),(s*x,lo,zb-.61),(s*x,hi,zt-.83),
             (s*x,hi+2.4,zt-1.34),(s*x,hi+2.5,4),(s*x,lo-.72,5)]
            for x,lo,hi,zt,zb in profile],.075)
        faceplate('Jaw','Steel',[(0,83.9,11.88),(1.42,83.98,11.52),(4.5,87.61,8.79),
                  (1.39,85.12,11.64),(0,84.98,12.1)],1.35,s,.045)
        faceplate('Cheek','Graphite',[(5.12,86.12,8.46),(6.42,91.46,7.21),
                  (12.62,93.07,-.36),(11.59,89.69,-.57)],2.1,s)
        rings(neck,'LayerCheek','Ceramic',[
            [(s*6.35,86.94,7.47),(s*7.21,89.18,7.24),(s*7.03,89.61,6.77),(s*6.15,87,6.21)],
            [(s*8.8,88.29,5.41),(s*9.8,90.96,5.33),(s*9.32,91.53,4.16),(s*8.45,88.52,3.93)],
            [(s*11.42,90.46,.84),(s*12.14,92.39,.76),(s*11.98,92.73,-.13),(s*11.17,90.31,-.45)]
        ],.11)
    # Sink the diadem into the black gasket while keeping its tips and the
    # socket heights fixed. Clear the sides of the lens all the way to profile.
    for ob in neck.children:
        if ob.name.startswith(('Armor_Blade','Armor_Brow','Armor_LayerBrow')):
            for v in ob.data.vertices:
                v.co.z-=1.33*max(0,1-abs(v.co.x)/13)
        if ob.name.startswith('Frame_Sensor'):
            ob.scale.y*=.85
    for ob in waist.children:
        if ob.name.startswith(('Armor_Mantle','Armor_Escutcheon','Armor_RimGuard')):
            for v in ob.data.vertices:
                h=v.co.z+origins['waist'].z
                v.co.y+=max(0,h-83.5)*.69

def fittings(s,suffix):
    hip,knee,elbow,hand,pod,jet=[nodes[k+suffix] for k in
                                 ('hip','knee','elbow','grip','booster','jetMount')]
    def plate(parent,name,tone,points,d=1.5,edge=.1):
        return faceplate(name,tone,points,d,s,edge,parent)
    # A folded lip under the shoulder, with a bevel above the gold return.
    plate(waist,'MantleEdge','Plate',[(13.44,85.5,9.47),(19.5,91.76,4.16),
          (28.21,91.2,4.8),(27.71,90.08,6.85),(19.86,90.44,5.31)],1.4)
    plate(waist,'RimGuard','Trim',[(12.34,80.72,14.82),(17.08,76.36,15.48),
          (25.39,81.23,15.45),(25.22,79.94,15.71),(17.08,74.62,15.72),(12.34,79.48,15.19)],1.35)
    plate(waist,'Clavicle','Ceramic',[(5.97,80.42,19.18),(8.59,83.96,15.1),
          (10.68,83.97,15.2),(7.73,79.91,19.52),(6.8,77.34,18.78)],1.85)
    # The raised bezel catches a different plane of light than the chest.
    plate(waist,'ReactorBezel','Plate',[(2,71.26,19.31),(4.26,78.87,18.94),
          (5.7,78.7,18.86),(3.25,70.73,18.96)],1.83)
    plate(waist,'BackTrim','Trim',[(3,77,-14),(9,80,-13),(8,72,-12),(5,70,-11)],2.23)
    # Segmented glove with an opposed thumb and separate curled digits.
    remove_panels(hand,'Armor_Fist','Armor_Digit','Armor_Knuckle')
    shell(hand,'Fist','Graphite',(56,s*32,-3,8.3,8.5),(53,s*32,-2,9,10),
          (48,s*32,-2.7,6,7),edge=.72)
    for i in range(3):
        x=s*(29.38+i*2.82)
        shell(hand,'Digit','Steel',(53.3,x,1.77,2.56,2.8),(50.3,x,2.07,2.55,3.5),
              (47.66+.35*i,x,.47,2.34,3.8),(47.44+.36*i,x,-1.42,2.1,2.3),edge=.29)
    shell(hand,'Thumb','Steel',(54,s*28.6,1.38,3.6,4.4),(51.4,s*27.9,2.54,3.23,4.21),
          (49.5,s*29.2,3.2,2.71,2.94),edge=.4)
    plate(hand,'Knuckle','Ceramic',[(27.46,55.67,2.94),(31.51,57.1,3.18),(35.8,56.26,2.51),
          (36.5,53.13,3.33),(31.7,52.63,4.06),(28,52.87,3.92)],4.73,.32)
    plate(elbow,'Cuff','Plate',[(24.61,60.2,3.27),(30.32,62.55,4.55),(36.8,60.34,3.3),
          (37,57.74,2.6),(31.45,59.13,4.29),(25.5,57.63,3.2)],1.65)
    # White thigh and shin with tapered points and a dark floating patella.
    ankle=nodes['ankle'+suffix]
    remove_panels(ankle,'Armor_Boot')
    shell(ankle,'Boot','Plate',(13,s*12.82,-2.6,6.15,7.66),(8.5,s*13,-1.04,8.64,9.98),
          (2.8,s*13.68,3.42,5.34,5.86),(0,s*13.82,5.84,1.16,1.34),edge=.25)
    remove_panels(hip,'Armor_Cuisses')
    remove_panels(knee,'Armor_Greave','Armor_KneeGuard')
    shell(hip,'Cuisses','Ceramic',(40,s*10,-1,10.55,12.2),(36,s*10.3,-1,11.53,13.7),
          (31.7,s*11,-2,10.4,12.2),(28.56,s*11,-2,5.66,9.5),edge=.65)
    plate(hip,'Cuisses','Ceramic',[(4.13,39.14,5.79),(7.53,36.2,7.91),(10,35.5,9.73),
          (16.23,39.1,5.08),(14.88,33.88,6.15),(10.86,27.81,8.48),(6.19,33.56,6.08)],3,.3)
    shell(knee,'Greave','Ceramic',(23.84,s*11,-2,8.3,9.96),(19.1,s*12,-2,11.7,12.9),
          (13.93,s*12.5,-1.75,9.7,11.3),(10.72,s*13,-1.96,6.6,9.2),edge=.66)
    plate(knee,'KneeSocket','Graphite',[(7.39,26.34,4.64),(11.09,27.32,6.4),(15.66,26,4.6),
          (12.1,18.71,6.37),(9.81,18.81,6.34)],4.66)
    plate(knee,'Greave','Ceramic',[(6.46,22.85,5.89),(11.31,18.5,7.86),(16.54,23.31,5.11),
          (17.32,18.5,5.48),(13.53,9.84,6.95),(8.89,13.09,6.17)],3.76,.22)
    plate(knee,'ShinRidge','Ceramic',[(11.04,18.62,8.37),(13.12,19.58,7.71),
          (14.22,12.6,7.53),(13.44,9.66,7.22)],1.86)
    # Rear nozzle collars and an inset exhaust. All share the real jet axis.
    a,b=origins[jet.name],origins['nozzle'+suffix]
    axis=(b-a).normalized()
    for t in [.63,.83]:
        p=a.lerp(b,t)
        tube(jet,'NozzleRing','Steel',p-axis*.68,p+axis*.68,5.47,5.42,'Pack')
    tube(jet,'NozzleSeal','Graphite',b-.66*axis,b+.63*axis,5.26,5.18,'Pack')
    tube(jet,'Exhaust','Glass',b+.56*axis,b+1.9*axis,4.14,3.43,'Pack')
    tube(jet,'Plume','Glass',b+1.85*axis,b+13.3*axis,2.65,.08,'Jet')
    tube(jet,'Flare','Glass',b+1.65*axis,b+7*axis,3.22,.13,'Jet')
    tube(pod,'EngineSeal','Graphite',Vector((s*35,15,98)),Vector((s*38.6,15,98)),4.85,4.49,'Pack')
    tube(pod,'Hub','Steel',Vector((s*38.61,15,98)),Vector((s*39.65,15,98)),3.26,2.8,'Pack')
    # A cheek on each booster frames the three front vents.
    panel(pod,'Engine','Plate',[(18.85,103),(22.64,105.05),(23.2,93.67),(20.33,92.35)],
          -3.41,6.25,s,'Pack',.26)
    # Rear ceramic shoulders and a recessed grille cap.
    panel(pod,'CapLip','Ceramic',[(22.45,104.55),(23.49,110.6),(32.53,110.6),(33.45,104.55)],
          -21.5,4,s,'Pack')
    panel(pod,'Rail','Graphite',[(24,110.8),(24.65,113.3),(31.35,113.3),(32,110.8)],
          -20.1,3.3,s,'Pack')
    plate(pod,'WingTrim','Trim',[(37,96,-9.4),(42,94,-11.05),(55.15,81.08,-22),
          (58.24,77.73,-25.88),(52,80.35,-21.15),(41,90.66,-10.96)],3.21)
    plate(pod,'WingPanel','Ceramic',[(40.6,79.21,-11.51),(44.4,75.25,-14.07),
          (55.72,56.2,-25.72),(56.91,51.14,-29.76),(48.41,60.11,-19.88)],3.08)
    plate(jet,'SideFin','Plate',[(19.39,45.08,-4.87),(26.61,41.17,-10.24),(31.42,33.68,-13.3),
          (25.16,36.75,-8.19),(21.79,39.1,-4.68)],4.31)

def rear_armor():
    # The rear plates follow the same mounting axes as the frontal armour.
    shell(base,'TailPlate','Ceramic',(63,0,-6,9.8,6),(59,0,-7,11.7,6.4),(51,0,-6,5.3,4.8),edge=.45)
    shell(waist,'TailPlate','Ceramic',(91,0,-10.5,6.4,6),(86,0,-11,10.7,7.8),
          (84.7,0,-11.5,8,8),edge=.36)
    panel(waist,'TailTrim','Trim',[(-4.12,81.75),(0,80.46),(4.12,81.75),(3.51,78),(0,75.43),(-3.51,78)],
          -13.88,3.96)
    for s in (-1,1):
        panel(waist,'TailTrim','Trim',[(6.72,82.64),(9.26,85.73),(13.22,85.76),(10.76,82.22),
              (10.76,76.35),(7.12,76.42)],-10.73,5,s)
        panel(base,'TailTrim','Trim',[(8.3,56.16),(12.12,59.24),(16.42,58.7),(21.1,53),
              (14.92,56.51),(11.43,56.8),(8.38,54.36)],-5,3.76,s)

optics()
rear_armor()
for side,suffix in [(-1,'L'),(1,'R')]:
    fittings(side,suffix)

def lance():
    # A single handle pivot at the grip. The two white flanges bevel inward
    # to a common penetrating point on the longitudinal axis.
    parent=nodes['gripL']
    mount=add('lance')
    mount.parent=parent
    origins[mount.name]=origin=origins[parent.name]
    forward=Vector((.78,-.70,-.34)).normalized()
    normal=forward.cross(Vector((0,0,1))).normalized()
    up=normal.cross(forward).normalized()
    def point(t,h=0,d=0):
        v=origin+t*forward+h*up+d*normal
        return (v.x,v.z,-v.y)
    def shaft(name,tone,t0,t1,r0,r1):
        tube(mount,name,tone,origin+forward*t0,origin+forward*t1,r0,r1,'Lance')
    def blade(name,tone,sections):
        rings(mount,name,tone,[[point(t,hi),point(t,(hi+lo)/2,w),point(t,lo),
                                 point(t,(hi+lo)/2,-w)] for t,lo,hi,w in sections],.09,'Lance')
    if weapon_only:
        script=root/'scripts/regulus-lance.py'
        exec(compile(script.read_text(encoding='utf-8'),str(script),'exec'),globals())
        detailed_lance(mount,point,shaft)
        return
    shaft('Shaft','Steel',-17,37,1.42,1.52)
    shaft('Pommel','Trim',-19,-15.8,2.66,2.4)
    shaft('Socket','Graphite',-15.9,-12.88,2.41,1.64)
    shaft('Grip','Graphite',-6.5,6.45,1.87,1.87)
    shaft('Collar','Trim',25.5,30.2,2.64,2.66)
    shaft('Socket','Graphite',33.8,38.2,3.72,3.72)
    shaft('Guard','Ceramic',37.1,42.4,5.86,5.64)
    shaft('Socket','Graphite',42,46.5,4.06,3.77)
    blade('Head','Plate',[(43,-3.7,3.7,3.22),(48,-6.29,6.29,4.58),
                         (60,-5.39,5.39,4.06),(84,-.67,.67,1.28),(90,-.12,.12,.22)])
    for sign in (-1,1):
        blade('Edge','Ceramic',[(43,sign*7.8,sign*8.12,.48),(52,sign*4.56,sign*8.65,2.66),
                                (67,sign*2.38,sign*5.86,2.23),(92,sign*.02,sign*.28,.22)])
        face=[(46,0,4.92),(50,2.19,4.59),(58,1.52,4.28),(64,0,4.09),(58,-1.52,4.28),(50,-2.19,4.59)]
        rings(mount,'Light','Glass',[[point(t,h,sign*(z-d)) for t,h,z in face]
                                     for d in [0,1.89]],.12,'Lance')
lance()
