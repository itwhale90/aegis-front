"""R11 paired shields. Local origin is the plate centre, +Z faces out."""
def make_shield(j,side,center,box,tube,plate,loft):
    cx,cy,cz=center
    def flat(name,tone,path,z0,z1,r=.25):
        plate(j,name,tone,[(cx+x,cy+y) for x,y in path],cz+z0,cz+z1,r)
    def cut(name,tone,base,face,back,rim,top):
        # Independently cut the wide outer bevel and the thin inside edge.
        assert len(base)==len(face)
        loft(j,name,tone,[[(cx+x,cy+y,cz+z) for x,y in ring]
                           for ring,z in [(base,back),(base,rim),(face,top)]])
    def mirrored(half):
        return half+[(-x,y) for x,y in reversed(half)]
    def disk(name,tone,x,y,*profile):
        tube(j,name,tone,(cx+x,cy+y,cz),(0,0,1),*profile,N=12)
    def bolt(x,y,z,sign):
        def octagon(w):
            return [(x+i*w,y+k*w) for i,k in [(-.62,1),(.62,1),(1,.62),(1,-.62),
                                               (.62,-1),(-.62,-1),(-1,-.62),(-1,.62)]]
        flat('LockSeat','mask',octagon(1.31),z-sign*.38,z+sign*.14,.09)
        flat('Lock','joint',octagon(.88),z+sign*.08,z+sign*.42,.1)

    # Continuous load-bearing insert under the three ceramic sections.
    flat('Rib','mask',mirrored([(13,26),(14,18),(15,15),(15,4),(12.7,-1),
         (12.7,-16),(8,-25),(5,-31)]),-4.45,1.28,.42)
    cut('Tower','ivory',
        mirrored([(2.95,33),(2.95,27.2),(7.15,27.2),(7.15,33),(11.7,33),
                  (15.2,29.4),(15.2,20.4),(12.85,18.25),(9.3,21.85)]),
        mirrored([(2.38,31.55),(2.38,26.25),(7.9,26.25),(7.9,31.55),(11.05,31.55),
                  (12.15,30.45),(12.15,23.8),(11.65,23.35),(9.2,23.35)]),-5,2.3,5)
    # Shadow at the foot of each merlon remains visible at tactical scale.
    for e in (-1,1):
        box(j,'Notch','joint',cx+e*5.05,cy+27.25,cz-1.05,4.18,.45,6.25,.14)
        for x in (3.04,7.06):
            box(j,'Notch','joint',cx+e*x,cy+29.64,cz-1.65,.24,4.7,6.4,.08)
    # A T-shaped steel inlay surrounds the recessed charge window.
    flat('Face','steel',mirrored([(9.55,22.35),(12.8,18.5),(9.3,15.5),(9.3,6.35),
         (7.3,4.35)]),.84,3.73,0)
    for e in (-1,1):
        flat('Face','steel',[(e*x,y) for x,y in [(2.72,4.35),(7.3,4.35),(6.1,3.15),
            (6.1,-10.8),(3.42,-14.4),(3.42,-18.9),(1.8,-18.9),(1.8,-14.24),
            (3,-12.65),(3,4.02)]],.84,3.73,0)
    flat('Face','steel',[(-3.42,-18.9),(3.42,-18.9),(3.42,-23.8),(-3.42,-23.8)],.84,3.73,0)
    cut('Heel','ivory',mirrored([(8.95,-21.7),(8.95,-26.3),(5.75,-33)]),
        mirrored([(6.8,-23.9),(5.6,-26.2),(4.32,-30.55)]),-4.95,2.75,5.03)
    for e in (-1,1):
        def flank(points):
            return [(e*x,y) for x,y in points]
        cut('Rail','ivory',
            flank([(12.4,18.1),(15.84,15.15),(15.84,4.1),(13.3,-1.25),(13.3,-16.7),
                   (8.8,-25.6),(5.6,-32.85),(3.08,-30),(3.08,-14.3),
                   (5.85,-10.55),(5.85,2.62),(9.12,6.15),(9.12,15)]),
            flank([(12.26,16.75),(13.65,15.35),(13.65,4.3),(10.48,-.8),(10.48,-16.5),
                   (6.63,-24.2),(4.35,-30.55),(3.63,-30.55),(3.63,-14.65),
                   (6.64,-10.92),(6.64,2.25),(9.88,5.82),(9.88,14.38)]),-4.95,2.58,5.05)
        # Narrow gaskets close the line between raised plates without widening the shield.
        if e==-side:
            flat('Gasket','joint',flank([(13.3,29),(16,28),(16,14.6),(13.3,14.9)]),-4.7,1.34,.27)
            flat('Gasket','joint',flank([(12.6,6.8),(16,5.54),(16,-14.35),(12.6,-18)]),-4.72,.11,.4)
        for x,y in [(15.84,11.2),(13.3,-13.5)]:
            # Side inspection caps sit flush to keep the closed-guard clearance.
            tube(j,'SideCap','mask',(cx+e*x,cy+y,cz+1.34),(e,0,0),
                 (-.25,1.02),(.16,1.02),N=8)
        bolt(e*11.82,11.95,5.05,1)
        bolt(e*8.68,-15.32,5.05,1)

    # Thin heraldry follows the same reading direction on both shields.
    flat('Rook','ivory',mirrored([(.96,19.75),(.96,18.51),(1.62,18.51),(1.62,19.75),
         (3.32,19.75),(3.32,17.15),(2.28,16.5),(2.28,13.68),(3.08,13.15),(3.08,11.65)]),3.67,3.95,0)
    for x in [-6.45,-3.47,-.49,2.49]:
        flat('Hatch','gold',[(x,7.1),(x+1.84,7.1),(x+4,10.28),(x+2.16,10.28)],3.66,3.93,0)
    flat('Socket','mask',mirrored([(2.54,4.72),(3.18,4.05),(3.18,-12.6),
         (1.89,-14.21),(1.89,-19.05)]),1.13,2.55,.22)
    flat('AmberLine','amber',mirrored([(1.7,1.85),(2.03,1.46),(2.03,-12.13),
         (.83,-13.53),(.83,-17.52)]),2.41,3.1,.15)

    # Back: a dark spine, two bolted carriers, bearing and claws around the grip.
    flat('Cowl','joint',mirrored([(9.1,21.5),(11.25,19.2),(11.25,15.2),(8.15,11.6)]),-5.16,-4.1,.43)
    flat('Vent','mask',[(-6.2,21.45),(6.2,21.45),(4.35,18.08),(-4.35,18.08)],-5.52,-5,.27)
    flat('BackPlate','joint',mirrored([(7.32,-13.9),(9.55,-16.66),(6.94,-25.75)]),-5.22,-4,.6)
    flat('Brace','mask',mirrored([(7.12,-16.3),(9.18,-18.38),(8.85,-19.3),(6.76,-17.42)]),-5.43,-5.09,.09)
    box(j,'Axle','joint',cx,cy+2.8,cz-4.95,19.3,3.45,2.4,.43)
    disk('Ring','mask',0,2.8,(-7.3,4.8),(-6.7,5.4),(-4,5.4))
    disk('Bearing','joint',0,2.8,(-8.1,3.78),(-7.52,4.49),(-6.8,4.49))
    disk('Coupler','steel',0,2.8,(-8.96,2.34),(-8.57,2.85),(-7.83,2.85))
    # The handle crosses the actual grip at X ±46, Y 49, Z 6.
    tube(j,'Handle','mask',(cx,cy-3,cz-14),(1,0,0),(-8.4,1.63),(8.4,1.63),N=10)
    for e in (-1,1):
        bolt(e*8.32,16.96,-5.16,-1)
        bolt(e*5.52,-21.6,-5.22,-1)
        box(j,'Strut','joint',cx+e*8.65,cy+4.58,cz-5.67,4.15,11.14,3.32,.66)
        for y in [7.75,1.32]:
            disk('Pin','mask',e*8.65,y,(-7.55,.88),(-7.05,.88))
        # C-section return brackets. The open portion exposes the rear bearing.
        bracket=[(-5.8,3.1),(-12.85,3.1),(-15.5,.5),(-15.5,-6.8),
                 (-12.8,-9.5),(-6.1,-9.5),(-6.1,-6.6),(-11.36,-6.6),
                 (-12.4,-5.55),(-12.4,-1.11),(-11.2,.09),(-5.8,.09)]
        loft(j,'Jaw','joint',[[(cx+e*x,cy+y,cz+z) for z,y in bracket]
                            for x in (6.65,10.1)],.42)
        tube(j,'HandleCap','joint',(cx,cy-3,cz-14),(e,0,0),
             (9.4,1.63),(10.26,1.63),(10.56,1.22),N=8)
