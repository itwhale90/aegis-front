"""42D D05 • mirrored SD-02 shoulder-to-fingers module, socket-local U."""
from pathlib import Path
from math import sin, cos, radians
import runpy
import json

root = next(p for p in Path(__file__).resolve().parents if (p / 'scripts/blender/humanoid-plates.py').is_file())
tools = runpy.run_path(str(root / 'scripts/blender/humanoid-plates.py'))
box, pipe, loft, slab = (tools[k] for k in ('box', 'pipe', 'loft', 'slab'))
blue, white, ink, iron, dark = 'crimson', 'ivory', 'mask', 'steel', 'joint'
crest = json.loads((root / 'art/factions/marks.json').read_text(encoding='utf8'))['duchy']['paths']


def shell(parent, name, tone, rows, bevel=.22):
    """Horizontal sections (height, width, rear, front, x, corner)."""
    def ring(y, w, back, front, x, corner):
        a, b = x - w/2, x + w/2
        return [(u,y,v) for u,v in (
            (a+corner,front), (b-corner,front), (b,front-corner),
            (b,back+corner), (b-corner,back), (a+corner,back),
            (a,back+corner), (a,front-corner))]
    loft(parent, name, tone, [ring(*r) for r in rows], bevel)


def shoulder(b, s):
    # The mantle rides on a separate waist mount, not on the moving humerus.
    def at(x,y,z): return s*x,y,z
    pipe(b, 'Cap_Socket', ink, at(-11.3,3.7,0), at(-6.1,3.7,0), 5.4, n=12)
    pipe(b, 'Cap_Bearing', iron, at(-9.14,3.7,0), at(-7.19,3.7,0), 4.9, n=12)
    shell(b, 'Cap', dark, [
        (-2.35,10.9,-5.4,5.4,-.15*s,1.8), (-1.43,14.4,-6.7,7.05,-1.05*s,1.8),
        (5.64,15.07,-7.14,7.77,-1.27*s,1.82), (7.7,14.5,-7.12,7.4,-1.04*s,2.13),
        (10.95,10.3,-5.68,3.84,-3.24*s,1.82)], .27)
    # The final loft ring itself forms the sloping brow.
    box(b, 'Cap_Slot', ink, at(-.68,4.2,7.85), (7.86,1.67,.58), .24)
    box(b, 'Cap_Slot_Lip', iron, at(-.68,3.52,8.14), (6.86,.21,.14), .05)
    box(b, 'Shoulder_Hinge', ink, at(6.51,2.68,0), (2.66,10.68,7.9), .47)
    box(b, 'Shoulder_Lock', iron, at(6.94,2.68,3.94), (1.16,7.66,.49), .16)
    # Slight toe-in. Only the outer face gets the gold leaf, including in rear obliques.
    c,t = cos(radians(12)),sin(radians(12))
    def pt(u,v,h): return at(8.8+h*c-u*t,2.5+v,u*c+h*t)
    def rect(w,h,k): return [(-w+k,h),(w-k,h),(w,h-k),(w,k-h),(w-k,-h),(k-w,-h),(-w,k-h),(-w,h-k)]
    def planar(n,m,outline,h,thick,r):
        slab(b,n,m,[pt(u,v,h) for u,v in outline],(-s*c*thick,0,-t*thick),r)
    planar('Mount',iron,rect(4,5.22,.82),-.72,.94,.14)
    planar('Badge_Rim',blue,rect(6.55,8.48,1.09),.64,1.4,.24)
    planar('Badge_Enamel',blue,rect(5.99,7.92,.94),.84,.36,.14)
    planar('Backing',dark,rect(5.95,7.38,1),-.745,.3,.08)
    for u in (-4.45,4.45):
        for v in (-6,6):
            pipe(b,'Bolt_Base',ink,pt(u,v,.76),pt(u,v,1.01),.97,n=10)
            pipe(b,'Bolt',iron,pt(u,v,1),pt(u,v,1.34),.79,.56,8)
            pipe(b,'Bolt_Drive',white,pt(u,v,1.31),pt(u,v,1.36),.3,n=6)
    for poly in crest:
        planar('Roen','gold',[(.267*(u-16),.267*(16-v)) for u,v in poly],.92,.13,0)


def arm(b, d, s):
    upper, elbow, wrist, grip = (b(k) for k in ('shoulder','elbow','wrist','grip'))
    pipe(upper, 'Humerus', dark, (0,0,0), d('shoulder','elbow'), 4.5, 2.91)
    shell(upper, 'Sleeve', white, [
        (-9.3,5.6,-7.12,-2.65,3.09*s,1.21), (-7.86,7.16,-8.34,1.15,2.92*s,1.57),
        (-6.33,7.74,-8.6,2.37,2.43*s,1.44), (-2.08,8.15,-7.82,3.59,1.19*s,1.44),
        (-.96,7,-6.1,2.24,1.04*s,1.48)])
    # Double recess around the hinge. The dark spindle remains visible under the cuff.
    pipe(elbow,'Elbow_Pin',ink,(-3.46,0,0),(3.46,0,0),3.08,n=14)
    for axis, name, length in [((0,0,1),'Front',4.12), ((s,0,0),'Outer',3.61)]:
        def pt(offset): return tuple(k*(length+offset) for k in axis)
        pipe(elbow,'Elbow_'+name,ink,pt(-2.31),pt(0),3.04,2.91,16)
        pipe(elbow,'Elbow_Ring',iron,pt(-.04),pt(.45),2.61,2.4,16)
        pipe(elbow,'Elbow_Well',ink,pt(.42),pt(.56),2.09,n=16)
        pipe(elbow,'Elbow_Axis',dark,pt(.51),pt(.86),1.78,1.53,12)
    pipe(elbow, 'Radius', dark, (0,0,0), d('elbow','wrist'), 2.8, 2.62)
    shell(elbow, 'Bracer', white, [
        (-13.04,5.41,.36,6.5,3.84*s,1.11), (-11.94,6.62,-.4,7.56,3.89*s,1.33),
        (-8.75,7.16,-1.48,8.16,3.77*s,1.58), (-6.82,8.67,-2.27,8.68,3*s,1.67),
        (-4.78,9.23,-2.02,9.24,2.26*s,1.55), (-3.13,8.6,-.83,8.05,1.8*s,1.53),
        (-1.55,4.71,.71,5.58,2.29*s,1.16)])
    # Three cut-ins on the forward bevel and matching louvers on the lateral cheek.
    for i in range(3):
        box(elbow, 'Bracer_Gill', ink, (s*(6.72+i*.07),-5.51-i*.38,1.18+i*1.95),
            (.74,1.97,.89),.1,(12,0,12*s))
        box(elbow, 'Bracer_Slot', ink, (s*(4.42+i*.11),-5.68-i*1.39,9.08-i*.369),
            (1.59,.74,.46),.1,(15,0,0))
    pipe(elbow, 'Cuff_Seal', ink, (4*s,-12.37,3.61),(4*s,-14.26,3.61),2.96,n=10)
    shell(elbow, 'Cuff', white, [
        (-16.17,5.13,.17,6.69,4.05*s,1.08), (-15.48,5.98,-.19,7.01,4*s,1.31),
        (-13.78,5.91,-.32,7.26,3.91*s,1.35), (-13.33,5.25,.16,6.63,3.89*s,1.27)], .18)
    pipe(wrist, 'Wrist', ink, (0,.8,0), d('wrist','grip'), 2.7, 2.52)
    # Local +Z follows the barrel. Fingers extend in the rest clip about three grip pivots.
    box(grip, 'Hand_Palm', dark, (1.8*s,.05,-.67), (4.19,7.37,7.08), .77)
    box(grip, 'Hand_Plate', iron, (3.76*s,.62,-.59), (1.27,5.18,5.45), .45)
    box(b('thumb'), 'Hand_Thumb', dark, (-2.6*s,1.23,-2.36), (2.56,4.72,3.73), .69, (10,10*s,17*s))
    box(b('thumb'), 'Hand_Thumb_Tip', iron, (-3.16*s,-1.21,-1.27), (2.13,3.11,2.77), .55, (-20,5*s,0))
    for i in range(3):
        y = 1.75 - 2.4*i
        l = .54 if i==2 else 0
        box(b('digits'), 'Hand_Finger', iron, ((.98+l*.5)*s,y,3.36), (5.5-l,2.14,2.91), .45, (0,-7*s,0))
        box(b('tips'), 'Hand_Fold', dark, ((-2.15+l)*s,y-.04,2.66), (2.73,2.07,3.13), .49, (0,26*s,0))
    if s > 0:
        # The support wrist rolls -85 degrees, making -X the upper contact face.
        box(grip, 'Hand_Pad', dark, (-3.8,1.5,-.1), (2.83,5,6.13), .46)
