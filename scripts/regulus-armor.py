"""R10 castings for REGULUS. All dimensions use the R9 rest sockets."""
# Replace the broad flat pauldron faces with folded sections running from
# the chest to the back. Each section shares a lower lip with its gold trim.
remove_panels(waist,'Armor_MantleCap','Armor_MantleEdge','Armor_RimGuard','Armor_Escutcheon')
remove_panels(base,'Armor_Apron')
shell(base,'Apron','Ceramic',(64,0,11,8.8,7),(61,0,12,9.3,8.7),
      (53,0,12,5.9,6.7),(49.5,0,12,2.5,4.4),edge=.46)
shell(waist,'HeartSeal','Graphite',(71,0,8,11,9),(67,0,7,8.3,9),(64,0,6,7,8))
shell(waist,'HeartTrim','Trim',(68.3,0,12,6.4,4.3),(65.5,0,11,4,4.8),edge=.19)
for s,side in [(-1,'L'),(1,'R')]:
    def form(name,tone,rows,edge=.17):
        rings(waist,name,tone,[[(s*x,y,z) for x,y,z in row] for row in rows],edge)
    form('Escutcheon','Plate',[
        [(13,85.6,10.8),(13.4,80,15.1),(13.7,79,10),(13.9,87,5)],
        [(18.9,91,5.1),(17.1,75.9,16.1),(17,75,10),(20.3,92,-2)],
        [(24.7,92.2,4.4),(23.7,79.7,16.1),(23.9,79,9.2),(25.3,92.1,-3.8)],
        [(28.6,91.9,3.4),(26,81.2,15.3),(26,80.2,10),(29.1,92,-3.6)]
    ])
    form('MantleCap','Ceramic',[
        [(28,91.8,3.6),(25.9,81,15.2),(26,80,9),(28,92,-4)],
        [(32.5,91,4),(30.8,80.9,15.5),(31,78.9,9),(32.7,90.8,-5.5)],
        [(37.8,89,3.6),(35.1,81,14.5),(35,78.8,7),(37.4,88,-6)],
        [(40.5,85.5,2),(40.6,84.3,9),(40.6,81.1,7),(40,83.7,-4.1)]
    ],.34)
    form('RimGuard','Trim',[
        [(s0,y,z),(s0,y-3.1,z-.32),(s0,y-3.1,z-5.3),(s0,y,z-5.1)]
        for s0,y,z in [(12.65,80.48,15.26),(17.05,76.27,16.38),(25.83,81.33,15.83),
                       (30.83,81.18,15.83),(35.18,81.31,14.91),(40.86,84.7,9.41)]
    ])
    form('RimGuard','Trim',[
        [(40.62,84.8,9.6),(40.69,81.45,9.55),(37.6,81.38,8.9),(37.7,84.7,9.6)],
        [(41.1,85.5,4),(41.32,82,4),(37.8,81.8,4),(37.6,85.21,4)],
        [(40.1,83.9,-4),(40.25,80.9,-4),(37,81,-4),(37,83.9,-4)],
        [(36.63,81.7,-9.2),(36.64,79.1,-9.25),(34.4,79,-8.8),(34,81.5,-8.8)]
    ])
    # Keep the wrist joint visible between the ivory shell and the curled fist.
    forearm,hand,shin,ankle,pod=[nodes[k+side] for k in
                                    ('elbow','grip','knee','ankle','booster')]
    remove_panels(forearm,'Armor_Bracer','Armor_Cuff')
    shell(forearm,'Bracer','Ceramic',(69,s*27.8,-5.6,9,8.4),(66.9,s*28.3,-4.1,11.56,12.43),
          (61.3,s*30.76,-3.33,10.45,11.9),(59.4,s*31,-3.5,7,9),edge=.52)
    shell(forearm,'Cuff','Plate',(62,s*30.7,-3.59,11.67,12.34),(60,s*31.4,-3.4,12.6,12.91),
          (57.44,s*31.8,-3.48,10.16,10.76),edge=.32)
    faceplate('Cuff','Plate',[(24.9,61.3,2.72),(30.6,64.3,3.64),(36.59,61.44,2.54),
              (36.1,57.8,1.15),(31.37,59.04,3.95),(26.28,57.8,2)],3.45,s,.22,forearm)
    remove_panels(hand,'Armor_Knuckle')
    shell(hand,'Knuckle','Ceramic',(56,s*31.9,-1.14,7.1,5.7),(54,s*32.01,-.85,9.65,8.43),
          (51.41,s*32,1.52,8.5,5.38),(50.85,s*32,1.19,5.8,4.65),edge=.3)
    # Ankle fins sit behind the boot, leaving the front point unobstructed.
    faceplate('GreaveFin','Ceramic',[(16.3,20.44,-6),(17.5,17.22,-6.36),(16.2,10.2,-7.2),
              (15.15,13.8,-6.4),(15,18.9,-6.01)],3.24,s,.18,shin)
    faceplate('KneeSocket','Graphite',[(7.68,26.22,4.1),(10.9,27.36,6.11),(14.18,26.3,5.67),
              (13.85,23.14,6.44),(10.69,20,7.41),(8.71,22.46,6.43)],3.88,s,.25,shin)
    faceplate('Boot','Plate',[(9.9,10.4,3.3),(13,11.13,5.71),(16.7,9.8,4.3),
              (13.9,.64,6.37),(11.23,4.4,5.53)],3.61,s,.24,ankle)
    # Cowl rising over the top of the front intake, and a rear wrist guard.
    panel(pod,'CapLip','Ceramic',[(20.27,105.07),(23.65,110.1),(32.6,110.1),(36.05,104.87),
          (32,105.5),(24,105.5)],-3.88,5.5,s,'Pack',.32)
    panel(forearm,'Bracer','Ceramic',[(22.93,66.7),(26.64,68.8),(32.59,67.45),(35.04,62.7),
          (27.3,61.91)],-8.7,2,s,edge=.26)
