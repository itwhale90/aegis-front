"""Heron-D lower body, D05. Neutral joint-local coordinates in SD-02 units."""
from pathlib import Path
import runpy

root = next(p for p in Path(__file__).resolve().parents if (p / 'scripts/blender/humanoid-plates.py').is_file())
tools = runpy.run_path(str(root / 'scripts/blender/humanoid-plates.py'))
box, pipe, loft, slab = (tools[k] for k in ('box', 'pipe', 'loft', 'slab'))
blue, white, ink, iron, dark, light = 'crimson', 'ivory', 'mask', 'steel', 'joint', 'ion'


def shell(parent, name, tone, rows, bevel=.22):
    """Chamfered horizontal slices (height, width, rear, front, x, corner)."""
    def ring(y, w, back, front, x, corner):
        a, b = x - w/2, x + w/2
        return [(u, y, v) for u, v in (
            (a+corner, front), (b-corner, front), (b, front-corner),
            (b, back+corner), (b-corner, back), (a+corner, back),
            (a, back+corner), (a, front-corner))]
    loft(parent, name, tone, [ring(*r) for r in rows], bevel)


def hub(parent, name, center, half, radius):
    """Capped axle with concentric seals visible on either side."""
    x,y,z = center
    pipe(parent, name+'_Pin', ink, (x-half,y,z), (x+half,y,z), radius, n=16)
    for face in (-1,1):
        def at(delta):
            return x+face*(half+delta), y, z
        pipe(parent, name+'_Rim', iron, at(-.14), at(.31), .83*radius, .77*radius, 16)
        pipe(parent, name+'_Seal', ink, at(.30), at(.41), .63*radius, n=16)
        pipe(parent, name+'_Cap', dark, at(.40), at(.71), .53*radius, .46*radius, 12)


def leg(b, d, s):
    hip, knee, ankle = (b(k) for k in ('hip','knee','ankle'))
    x,y,z = d('hip','knee')
    pipe(hip, 'Femur', dark, (0,0,0), (x,y,z), 4.18, 4.25)
    # The side skirt narrows at the hip. Its two prongs overlap the top
    # corners of the patella but leave the blue centre panel uncovered.
    shell(hip, 'Cuisse', white, [
        (-11.8,10.9,-4.6,6.92,2.27*s,2.05),
        (-9.6,11.3,-5.5,8.28,2.32*s,2.1),
        (-6.8,10.86,-5.71,8.04,2.03*s,1.89),
        (-4.4,7.52,-5.3,7.54,1.48*s,1.66),
        (.72,4.48,-3.57,5.84,2.15*s,1.1)], .23)
    for f in (-1,1):
        def corner(u,v,w):
            return (2.25+f*u)*s,v,w
        slab(hip,'Cuisse_Lip',white,[
            corner(2.6,-11.6,7.09),corner(3.11,-10.1,7.58),
            corner(5.6,-9.3,6.18),corner(5.63,-11.65,5.54),
            corner(4.91,-13.87,4.5),corner(4.34,-13.78,4.86)],(0,0,-7.05),.17)
    # The patella shell rides the femur. Keep the true SD-02 rotation
    # centre below its lower edge rather than moving a motion socket.
    shell(hip, 'KneeSeal', dark, [
        (y,7.6,-6.4,4,x,1.5), (y+7.6,8.6,-6.85,5.71,x,1.86),
        (y+10.5,8.6,-7.04,8.23,x,1.96), (y+14.1,8.6,-7,8.55,x,2.1),
        (y+21.2,8.3,-6.33,8.01,x,1.6)],.19)
    hub(hip,'Patella',(x,y+16.9,.85),4.58,2.83)
    shell(hip, 'Knee', blue, [
        (y+12.15,4.65,1.76,9.84,x,1.01), (y+13.26,5.56,1.36,10.74,x,1.33),
        (y+19.27,7.64,1.1,12.18,x,1.66), (y+24.32,5.83,.8,8.3,x,1.04)], .17)
    x,y,z = d('knee','ankle')
    pipe(knee, 'Tibia', dark, (0,0,0), (x,y,z), 3.71, 2.67)
    # High ivory cheeks flank a dropped central sill, as in the front drawing.
    def cx(v):
        return x * (.33 - .012*v)
    shell(knee,'Greave',white,[
        (y+2.45,5.34,-2.24,5.87,cx(y+2.45),1.09),(-5.2,7.72,-4.02,7.93,cx(-5.2),1.43),
        (1,10.4,-6.7,9.51,cx(1),2.02),(6.43,11.35,-6.63,10.86,cx(6.43),2.1),
        (9.49,10.8,-5.58,11.63,cx(9.49),1.9)],.19)
    for f in (-1,1):
        def cheek(u,v,w):
            return cx(v)+f*u,v,w
        slab(knee,'Greave_Cheek',white,[
            cheek(1.93,9.25,11.58),cheek(3.38,12.38,9.76),
            cheek(4.24,12.43,9.16),cheek(5.36,9.46,8.97),
            cheek(5.47,7.79,9.11),cheek(3.61,8.43,11.34)],(0,0,-10),.16)
        # Set the vents on the sloped shoulder on both sides of the insert.
        box(knee,'Greave_Vent',ink,cheek(4.02,5.34,10.67),(.85,2.85,1.21),.16,(15,16*f,6*s))
    box(knee,'Side_Vent',ink,(6.07*s,1.52,5.51),(.97,2.96,1.16),.11,(21,0,0))
    hub(knee,'KneePivot',(1.45*s,0,0),5.51,2.98)
    # Chamfered long enamel insert with a continuous border.
    def insert(name,mat,width,low,top,delta):
        def point(u,v):
            return cx(v)+u,v,9.49+.254*v+delta
        w=width
        slab(knee,name,mat,[
            point(-w+.24,top),point(w-.24,top),point(w,top-.31),
            point(.61*w,low+.28),point(.61*w-.23,low),
            point(-.61*w+.23,low),point(-.61*w,low+.28),point(-w,top-.31)],
            (0,0,-1.5),.09)
    insert('Shin_Recess',ink,2.68,-8.06,7.91,.15)
    insert('Shin',blue,2.19,-7.61,7.43,.41)
    hub(ankle,'Ankle',(0,0,0),3.89,2.68)
    # Stepped heel, toe and sole. Keep toe contact at the existing 0 U floor.
    shell(ankle,'Boot',dark,[
        (-10.37,4.24,4.58,13.84,-.49*s,.77),(-8.3,5.87,1.74,13.72,-.55*s,1.23),
        (-6.23,7.03,-5.09,10.74,-.39*s,1.47),(-3.18,6.8,-4.36,7.23,.27*s,1.71),
        (-.92,5.8,-3.62,4.82,0,1.1)],.19)
    shell(ankle,'Boot_Sole',ink,[
        (-10.98,3.82,4.74,13.96,-.47*s,.83),(-10,4.64,4.05,14.11,-.49*s,.93)],.11)
    box(ankle,'Boot_Heel',ink,(.56*s,-6.45,-2.04),(6.28,1.09,6.65),.29)
    shell(ankle,'Instep',white,[
        (-6.41,4.28,5.3,11.72,-.49*s,.93),(-4.71,5.64,2.75,11.14,-.51*s,1.31),
        (-1.49,4.58,2.21,7.54,-.36*s,1.06)],.19)
    pipe(knee,'Jetpack_Bracket',dark,(3*s,-5.84,-4.68),(5.66*s,-5.62,-6.61),3.4,2.77)
    box(knee,'Calf',dark,(3.3*s,-6.7,-6.42),(5.7,4.8,4.8),.72,(13,0,0))
    shell(knee,'Calf_Cowl',white,[
        (-4.26,5.26,-9.03,-3.41,3.68*s,1.3),(.31,6.07,-9.86,-2.48,3.44*s,1.31),
        (6.47,4.91,-6.89,-2.64,3.38*s,1.1)],.22)


def vernier(rig, side):
    """The calf outlet tucks behind the white greave in neutral."""
    s = -1 if side=='L' else 1
    mount=rig['pivot']('vector'+side,rig['bones']['knee'+side],rig['point']((s*5.66,-5.62,-6.61)))
    nozzle=rig['pivot']('vernier'+side,mount,rig['point']((0,-3,0)))
    pipe(mount,'Jetpack_Cowl',dark,(0,2.8,0),(0,-1.35,0),2.75,3.29)
    pipe(mount,'Jetpack_Collar',iron,(0,-1.3,0),(0,-2.34,0),3.26,3.4)
    pipe(mount,'Jetpack_Lip',ink,(0,-2.31,0),(0,-3,0),3.41,3.19)
    pipe(nozzle,'Jetpack_End',light,(0,.3,0),(0,-.4,0),2.61)
    pipe(nozzle,'Jet_Exhaust',light,(0,0,0),(0,-6.9,0),2.18,1.43,6)
    pipe(nozzle,'Jet_Core',white,(0,0,0),(0,-3.9,0),2.45,1.2,6)
    for i,r in enumerate([1.43,1.1,.73]):
        box(nozzle,'Jet_Spark',light,(0,-8.1-2.64*i,0),(2*r,1.6*r,2*r),.08)
