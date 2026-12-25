"""R8: add the forms in 01-reference/original.png on the R6 rig, in design XYZ."""
def remove_panels(parent,*names):
    for obj in list(parent.children):
        if obj.name.split('.')[0] in names:
            bpy.data.objects.remove(obj,do_unlink=True)

# A tall gold crest and a shorter ivory spear sit on separate planes.
# The dark saddle is visible in the gap even at grazing angles.
remove_panels(neck,'Armor_LayerSpireEdge')
rings(neck,'SpireSocket','Graphite',[
    [(-2.6,94,10),(0,93.4,13.3),(2.6,94,10),(0,95,6)],
    [(-2.35,98.45,11.1),(0,96.7,14.4),(2.35,98.45,11.1),(0,99,7.9)],
    [(-1.3,104.8,8.2),(0,104.5,10.1),(1.3,104.8,8.2),(0,105,7)]
],.075)
rings(neck,'SpireFore','Ceramic',[
    [(-1.95,98.1,12.36),(0,96.5,14.57),(1.95,98.1,12.36),(0,98.4,10.42)],
    [(-1.64,103.5,12.5),(0,103.1,14.29),(1.64,103.5,12.5),(0,103.6,11.14)],
    [(-.1,112.1,11.77),(0,112.15,12.13),(.1,112.1,11.77),(0,112,11.62)]
],.055)
rings(neck,'SpireBand','Plate',[
    [(-2.92,96.1,11.84),(0,93.93,14.7),(2.92,96.1,11.84),(0,96.7,9.2)],
    [(-2.69,99.21,12.21),(0,97.32,14.96),(2.69,99.21,12.21),(0,99.21,10.11)],
    [(-2.08,99.58,11.76),(0,97.82,14.65),(2.08,99.58,11.76),(0,99.6,10.45)]
],.055)

# Give the gold diadem a longer swept tip and leave the eye clearance intact.
for obj in neck.children:
    if obj.name=='Armor_Spire':
        for v in obj.data.vertices:
            height=v.co.z+origins['neck'].z
            v.co.y+=max(0,1-abs(height-105)/11)*1.6
    if obj.name.startswith('Armor_Blade'):
        for v in obj.data.vertices:
            f=max(0,(abs(v.co.x)-7)/8.6)
            v.co.x+=math.copysign(2.15*f,v.co.x)
            v.co.y+=2.3*f
            v.co.z+=.5*f

remove_panels(waist,'Armor_ChestRidge','Armor_Clavicle','Armor_Heart','Armor_Reactor','Armor_Escutcheon','Armor_MantleCap','Armor_CrestPlate')
panel(waist,'Heart','Graphite',[(-6.7,80),(6.7,80),(6,76),(3.1,69),(-3.1,69),(-6,76)],18.7,4.2)
rings(waist,'Reactor','Glass',[
    [(-4.1,78.8,18),(4.1,78.8,18),(2,71.1,18),(-2,71.1,18)],
    [(-3.65,78.5,19.4),(3.65,78.5,19.4),(1.75,71.8,19.4),(-1.75,71.8,19.4)],
    [(-2.4,77.6,20.5),(2.4,77.6,20.5),(1.3,72.4,20.5),(-1.3,72.4,20.5)]
],.1)
# Chamfered U collar in front of the neck, separate from the two side locks.
rings(waist,'ChestRidge','Ceramic',[
    [(x,top,back),(x,80.9,lip),(x,79.25,lip-.25),(x,79.3,back-1)]
    for x,top,back,lip in [(-6,84,13.15,18.35),(-4.5,84,13.46,19),(-3.3,82.5,14.76,19.5),
                          (3.3,82.5,14.76,19.5),(4.5,84,13.46,19),(6,84,13.15,18.35)]
],.12)
for side,suffix in [(-1,'L'),(1,'R')]:
    elbow,hand,hip,knee,pod,jet=[nodes[key+suffix] for key in ('elbow','grip','hip','knee','booster','jetMount')]
    def plate(parent,name,tone,pts,thick=1.55,edge=.12):
        return faceplate(name,tone,pts,thick,side,edge,parent)
    def strip(parent,name,tone,sections,edge=.11):
        return rings(parent,name,tone,[[(side*x,y,z) for x,y,z in row] for row in sections],edge)
    plate(waist,'IntakeSeal','Graphite',[(5,78.9,18.4),(8.4,84.2,14.54),(13.4,82,14.33),
          (12.1,78,15.82),(7.6,76.45,17.48)],3)
    plate(waist,'Clavicle','Ceramic',[(6.6,79.8,19.2),(9.3,83.76,15.72),(12.71,83.23,14.53),
          (12.3,80.42,16.96),(12.3,78.35,16.37),(9.5,78.4,18.2),(7.3,76.76,18.34)],2.1)
    plate(waist,'ChestFin','Plate',[(4.3,70.25,16.26),(6.96,76.95,17.84),(11.4,76.8,15.4),
          (9.35,73.2,16.6)],3.8)
    # Return the edging around the pauldrons, past the flat front surface.
    strip(waist,'RimGuard','Trim',[
        [(12.6,80.4,14.6),(12.6,77.4,14.3),(12.6,77.4,9),(12.6,80.4,9)],
        [(17.1,76.1,15.06),(17.1,72.65,14.84),(17.1,72.65,8.3),(17.1,76.1,8.3)],
        [(25.5,81,15.02),(25.5,77.36,14.78),(25.5,77.36,8.3),(25.5,81,8.3)],
        [(33.1,80.43,14.99),(33.1,77.14,14.52),(33.1,77.14,9),(33.1,80.43,9)],
        [(40.98,85.65,10.4),(41.24,81.93,11.25),(41.24,81.93,8.2),(40.98,85.65,8.2)],
        [(41.5,85,7),(41.5,81,7),(40.4,81,2),(40.4,85,2)]
    ])
    plate(waist,'Escutcheon','Plate',[(13.4,85.7,12.2),(19.5,91.6,7.9),(28.45,91,7.2),
          (25.27,80.8,15.4),(17.31,75.86,15.49),(13.44,80.3,15.14)],2.4)
    plate(waist,'MantleCap','Ceramic',[(28.86,90.67,7.1),(35.35,89.4,7.4),(40.11,85.37,11.2),
          (33.08,80.23,15.62),(25.97,80.27,15.41)],2.15)
    # Recessed backpack exhaust with a top rail and an outer lip.
    shell(pod,'Rail','Graphite',(109.6,side*28,-14,14.4,16),(112.07,side*28,-14,12.6,15),
          (113.1,side*28,-14,10,13.9),edge=.23,group='Pack')
    panel(pod,'CapLip','Ceramic',[(21.6,108.8),(34.5,108.8),(36.8,104.8),(32.28,104.76),
          (29,105.45),(23,105.45),(20.24,104.44)],-5.15,4.25,side,'Pack')
    panel(pod,'Intake','Graphite',[(21.65,104.9),(34.6,104.9),(33.78,92.65),(22.12,92.65)],-4.5,2,side,'Pack')
    # The white gauntlet has an exposed arm joint, red cuff and knuckle plate.
    plate(elbow,'Bracer','Ceramic',[(23.6,68.8,1.8),(26,66.7,2.36),(31,66.25,2.57),
          (34.15,68.7,.87),(36,62.01,1.97),(29.73,64.41,3.11),(25,61.75,2.61)],2.6)
    plate(elbow,'Cuff','Plate',[(24.91,61.9,3.54),(30,64.05,3.91),(36.78,61.7,3.12),
          (37.2,57,2.23),(31.1,59,3.23),(25.3,57,3.01)],3.16)
    plate(hand,'Knuckle','Ceramic',[(27.31,56.05,1.74),(33.51,56.42,1.7),(37.3,54.75,1.33),
          (37.25,51.36,1.4),(33.29,52.43,3.07),(27.7,52.22,3.32)],3.35)
    # Kneecap and dark socket move with the thigh. The tibia has its own ridge.
    panel(hip,'KneeSocket','Graphite',[(5.66,44.9),(14.26,44.9),(14,38.5),(11,36.03),(6.34,38.3)],8.4,3.8,side)
    panel(hip,'KneeJewel','Trim',[(6.82,44.55),(13.33,44.55),(12.77,39.64),(9.94,38.94),(7.44,39.66)],9.63,2.6,side,edge=.47)
    plate(hip,'Cuisses','Ceramic',[(4.17,40.27,7.26),(7.51,36.34,8.34),(11.55,35.93,9.35),
          (15.78,40.38,7.19),(15,34.18,6.99),(10.65,27.89,9.5),(6.37,34,7.32)],3)
    plate(knee,'Greave','Ceramic',[(6.55,19.65,6.54),(10.55,17,8.5),(15.64,24.26,6.3),
          (17.41,20.13,6.22),(13.1,9.02,8.58),(9.4,12.12,6.28)],2.8)
    plate(base,'HipTrim','Trim',[(8.1,55.9,11.2),(12.24,59.4,11.76),(18.21,58.93,11.04),
          (21.38,53.2,9.15),(16,56.41,11.66),(12.4,56.9,12.22),(8,53.15,11.5)],2.3)
    plate(jet,'JetTrim','Trim',[(17.3,41.6,-3.31),(27.65,37.17,-9.92),(30.2,33.24,-12.17),
          (23.55,34.46,-9.44),(18.68,38.98,-3.47)],3.6)
