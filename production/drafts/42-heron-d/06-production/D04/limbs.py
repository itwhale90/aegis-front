"""D04 Heron field limbs. Neutral joint-local coordinates in SD-02 units."""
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


def hub(parent, name, s, width, radius):
    def axis(x): return s*x, 0, 0
    pipe(parent, name+'_Pin', ink, axis(-width), axis(width), radius, n=12)
    pipe(parent, name+'_Ring', iron, axis(width-.15), axis(width+.5), radius*.86, radius*.76, 12)
    pipe(parent, name+'_Axis', dark, axis(width+.41), axis(width+.76), radius*.58, n=12)


def arm(b, d, s):
    upper, elbow, wrist, grip = (b(k) for k in ('shoulder','elbow','wrist','grip'))
    pipe(upper, 'Humerus', dark, (0,0,0), d('shoulder','elbow'), 4.5, 3)
    shell(upper, 'Sleeve', white, [
        (-8.9,7.3,-8.4,1.1,2.6*s,1.7), (-6.5,8.9,-8.9,2.4,2.3*s,1.9),
        (-2.2,8.7,-7.9,3.6,1.3*s,1.6), (-1,7,-6.1,2.2,1.1*s,1.5)])
    hub(elbow, 'Elbow', s, 3.85, 3.03)
    pipe(elbow, 'Radius', dark, (0,0,0), d('elbow','wrist'), 2.98, 2.72)
    # Continuous ivory shell, a flatter outer plane for the three inset louvers.
    shell(elbow, 'Bracer', white, [
        (-12.1,6.5,.1,7.3,3.8*s,1.1), (-8.7,8.8,-1.6,8.1,3.2*s,1.5),
        (-5,10.3,-2.2,9.9,2.1*s,1.8), (-2.4,8.4,-1.8,8.6,1.3*s,1.6),
        (-1.2,5.3,.1,6.6,1.5*s,1.15)])
    for i in range(3):
        box(elbow, 'Bracer_Gill', ink, ((6.96+i*.14)*s,-4.51,1.5+i*2.1),
            (.65,2.05,1.01),.09,(13,0,14*s))
        box(elbow, 'Bracer_Slot', ink, (3.48*s,-5.45-i*1.52,9.8-i*.73),
            (1.98,.73,.52),.085,(26,0,0))
    shell(elbow, 'Cuff', white, [
        (-15.5,5.85,-.6,6.9,4.15*s,1.1), (-14.7,6.6,-.8,7.4,4*s,1.45),
        (-12.45,6.52,-.9,7.45,3.9*s,1.45)], .2)
    pipe(wrist, 'Wrist', ink, (0,.8,0), d('wrist','grip'), 2.8, 2.62)
    # Local +Z follows the barrel. Keep the trigger channel open along Y.
    box(grip, 'Hand_Palm', dark, (1.85*s,.18,-.78), (4.5,7.9,7.55), .8)
    box(grip, 'Hand_Plate', iron, (3.93*s,1.05,-.81), (1.44,5.14,5.66), .49)
    box(b('thumb'), 'Hand_Thumb', dark, (-2.77*s,1.1,-2.46), (2.7,4.87,4.26), .66, (10,10*s,17*s))
    box(b('thumb'), 'Hand_Thumb_Tip', iron, (-3.06*s,-1.11,-1.15), (2.46,2.72,3.04), .41, (-20,5*s,0))
    for i in range(3):
        y = 1.75 - 2.4*i
        box(b('digits'), 'Hand_Finger', iron, (.98*s,y,3.36), (5.5,2.2,2.98), .39, (0,-7*s,0))
        box(b('tips'), 'Hand_Fold', dark, (-2.25*s,y-.04,2.66), (2.78,2.17,3.66), .44, (0,26*s,0))
    if s > 0:
        # The support wrist rolls -85 degrees, making -X the upper contact face.
        box(grip, 'Hand_Pad', dark, (-3.8,1.5,-.1), (2.83,5,6.13), .46)

def leg(b, d, s):
    hip, knee, ankle = (b(k) for k in ('hip','knee','ankle'))
    x,y,z = d('hip','knee')
    pipe(hip, 'Femur', dark, (0,0,0), (x,y,z), 4.18, 4.4)
    shell(hip, 'Cuisse', white, [
        (-12.5,8.7,-3.6,5.1,3.3*s,2), (-9.5,10.87,-6.45,8.88,3.07*s,2.65),
        (-6,12.4,-6.8,7.5,2.75*s,2.3), (-.62,6.3,-4.22,5.98,1.8*s,1.7)], .3)
    # Blue cap on the lower femur at 41 U. Rotation stays at the shared knee pivot.
    shell(hip, 'KneeSeal', dark, [
        (y,8,-7.4,4,x,1.5), (y+5,9.65,-7.55,7.2,x,2),
        (y+13.7,10.2,-7.3,6.1,x,2.2), (y+22,8.95,-6.7,7.74,x,1.6)])
    shell(hip, 'Knee', blue, [
        (y+11,5.38,1,9.42,x,1.1), (y+12.5,6.01,.53,10.14,x,1.36),
        (y+18.6,7.18,.18,11.15,x,1.25), (y+24.55,5.8,-.11,9.47,x,1.17)], .21)
    x,y,z = d('knee','ankle')
    pipe(knee, 'Tibia', dark, (0,0,0), (x,y,z), 3.93, 3.04)
    shell(knee, 'Greave', white, [
        (-11.55,6.21,-4.37,5.11,x,1.45), (-3.7,8.86,-6.82,7.72,1.64*s,2.2),
        (6.12,11.12,-7,10.12,1.29*s,2.19), (8.12,11.43,-5.56,10.87,1.26*s,2),
        (11.25,9.58,-4.5,7.8,1.2*s,1.5)], .23)
    hub(knee, 'KneePivot', s, 7.68, 3.02)
    # A tapered insert follows the shin's angled front face, with a dark recess.
    def insert(name,mat,w,low,top,fwd):
        slab(knee,name,mat,[
            (s*(1.42-w),top,10.11+fwd), (s*(1.42+w),top,10.11+fwd),
            (s*(2.8+.64*w),low,5.51+fwd), (s*(2.8-.64*w),low,5.51+fwd)], (0,0,-2.3),.11)
    insert('Shin_Recess',ink,2.65,-9.4,5.92,.57)
    insert('Shin',blue,2.16,-8.88,5.43,.96)
    box(knee, 'Greave_Slot', ink, (6.53*s,3.56,4.35), (.82,2.63,1.15), .13, (19,0,4*s))
    box(knee, 'Greave_Vent', ink, (4.72*s,3.56,9.42), (.78,2.48,.69), .08, (15,0,0))
    hub(ankle, 'Ankle', s, 4.25, 2.85)
    shell(ankle, 'Boot',dark,[
        (-10.98,4.41,5.6,13.59,.98*s,.79),(-8,7.68,-5.43,13,1*s,1.35),
        (-3.8,8.54,-4.7,9.55,.33*s,1.88),(-.25,6.39,-3.95,5,0,1.23)], .23)
    shell(ankle, 'Instep',white,[
        (-6.19,4.38,5.1,13.94,.86*s,1.12),(-3.72,5.99,3.13,11.99,.47*s,1.18),
        (-1.3,5.21,1.97,8.66,0,1.11)], .2)
    pipe(knee,'Jetpack_Bracket',dark,(3*s,-5.84,-4.68),(7*s,-6.1,-5.85),3.4,2.77)
    box(knee,'Calf',dark,(3.3*s,-6.7,-6.42),(5.7,4.8,4.8),.72,(13,0,0))


def vernier(rig, side):
    """The calf outlet tucks behind the white greave in neutral."""
    s = -1 if side=='L' else 1
    mount=rig['pivot']('vector'+side,rig['bones']['knee'+side],rig['point']((s*7,-6.1,-5.85)))
    nozzle=rig['pivot']('vernier'+side,mount,rig['point']((0,-3,0)))
    pipe(mount,'Jetpack_Cowl',dark,(0,2.8,0),(0,-1.35,0),2.75,3.29)
    pipe(mount,'Jetpack_Collar',iron,(0,-1.3,0),(0,-2.34,0),3.26,3.4)
    pipe(mount,'Jetpack_Lip',ink,(0,-2.31,0),(0,-3,0),3.41,3.19)
    pipe(nozzle,'Jetpack_End',light,(0,.3,0),(0,-.4,0),2.61)
    pipe(nozzle,'Jet_Exhaust',light,(0,0,0),(0,-6.9,0),2.18,1.43,6)
    pipe(nozzle,'Jet_Core',white,(0,0,0),(0,-3.9,0),2.45,1.2,6)
    for i,r in enumerate([1.43,1.1,.73]):
        box(nozzle,'Jet_Spark',light,(0,-8.1-2.64*i,0),(2*r,1.6*r,2*r),.08)
