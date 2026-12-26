# R04 hard surface plates. The paired shield coordinate system is identical on both sides.
shield('Socket','mask',[(-4,3),(4,3),(4,-14),(2,-17),(2,-21),(-2,-21),(-2,-17),(-4,-14)],3.9,4.62,.18)
shield('AmberLine','amber',[(-2.6,1.6),(2.6,1.6),(2.6,-13),(1,-16),(1,-19),(-1,-19),(-1,-16),(-2.6,-13)],4.55,5,.12)
shield('Rook','ivory',[(-4,19),(-2,19),(-2,17.7),(-.8,17.7),(-.8,19),(.8,19),(.8,17.7),(2,17.7),(2,19),(4,19),(4,16.5),(2,15.5),(2,12),(3.5,11.5),(3.5,10.5),(-3.5,10.5),(-3.5,11.5),(-2,12),(-2,15.5),(-4,16.5)],3.93,4.24,0)
for x in [-7,-3.8,-.6,2.6]:
    shield('Hatch','gold',[(x,6),(x+2,6),(x+4.5,9),(x+2.5,9)],3.97,4.22,0)
for e in (-1,1):
    for x,y in [(12.7,13),(9,-16)]:
        box(j,'Lock','joint',cx*s+e*x,cy+y,cz+5,2.25,2.4,.7,.27)
    box(j,'Strut','mask',cx*s+e*9,cy+5,cz-5,3.3,20,2,.6)
    box(j,'Clamp','joint',cx*s+e*5,cy-4,cz-8,3,11,7,.75)
    box(j,'Latch','steel',cx*s+e*4,cy-9,cz-10,4,3,6,.5)
box(j,'BackPlate','mask',cx*s,cy-14,cz-5,12,5,1,.5)
box(p,'HandleFoot','steel',s*31,117,-16,4,7,7,.7)
box(p,'Pin','joint',s*26,121,-16,18,3,5,.5)
tube(p,'RimSeat','mask',center,ax,(19.8,9.5),(21.15,8.6),(21.15,7.95),N=20)
tube(p,'CollarEdge','ivory',center,ax,(13.5,11.7),(16.9,11.7),(17.8,11),N=20)
for e in [-1,1]:
    box(p,'VentFrame','joint',33*s,106,-16+e*11,13,9,2,.65)
    for dx in [-3.6,0,3.6]:
        box(p,'Cell','amber',33*s+dx,106,-16+e*12,2.4,6.2,1,.33)
box('waist','Anchor','steel',s*11,85,-14,10,10,11,1)
box('waist','Port','joint',s*11,85,-20,6,6,3,.7)
box('waist','Slat','joint',0,78+s*3,-21,14,3,1,.4)
# Face and torso details
for offset in [0,1]:
    x=17+4*offset
    box('waist','Tow','ivory',s*x,68.5,20,1.7,5.7,2,.34)
box('waist','Tow','ivory',s*19,65.5,20,5.7,1.7,2,.35)
box('waist','SideBezel','joint',s*18.5,76,25.75,7.8,4,2,.5)
box('waist','Headlight','amber',s*18.5,76,26.75,5.8,2.35,.75,.25)
if s==1:
    for x in [-4,0,4]:
        box('waist','GrilleTrim','mask',x,75.5,28.95,3.5,8,.7,.3)
        box('waist','Cell','amber',x,75.5,29.5,2.25,7,.5,.23)
    box('Hull','Buckle','joint',0,57,12,4,1.8,1,.2)
mant='mantle'+side
panel(mant,'MarkerSeat','joint',[(25,92),(33,92),(35,88),(24,88)],11.9,14.5,.25)
panel(mant,'Marker','amber',[(26,91.3),(32.6,91.3),(33.3,89),(25.4,89)],14.45,14.9,.13)
panel('Hull','SkirtTrim','joint',[(14,59),(20,59),(23,53),(17,54)],9,lambda x,y:16.1-(y-49)*.38,.3)
panel('Hull','SkirtLight','amber',[(15,58),(19,58),(21.5,54.3),(18,55)],11,lambda x,y:16.65-(y-49)*.38,.15)
# Faceted outboard guard covering the shoulder axle
tube(mant,'Spall','ivory',(s*30,86,0),(s,0,0),(6,10),(8,10),(11.8,7.75),N=8)
tube(mant,'Drive','joint',(s*30,86,0),(s,0,0),(11,4.5),(12,4),(12.5,3.6),N=8)
tube(mant,'Bolt','steel',(s*30,86,0),(s,0,0),(12,2.8),(12.8,2.8),N=8)
kn='knee'+side
box(kn,'KneeTrim','mask',s*16,27.2,16.1,6.5,9,1,.45)
box(kn,'KneeLight','amber',s*16,27.2,16.75,4.4,7,.6,.25)
box('ankle'+side,'ToeCap','joint',s*17,4,12,12,7,9,1.1)
for i in [-1,0,1]:
    box('wrist'+side,'Finger','joint',46*s+4*i,49,12,3.7,8,4,.7)
box('wrist'+side,'Thumb','mask',41*s,51,11,5,7,7,1)
box('elbow'+side,'Port','joint',44*s,59,8,7,8,3,.6)
noz='nozzle'+side
# Keep the plume axis down in neutral. Motion tilts it around the actual outlet.
for tone,r,h in [('ion',3.25,24),('core',2.15,16)]:
    tube(noz,'Jet_'+tone,tone,A[noz],(0,-1,0),(.25,r),(h*.33,.82*r),(h,.04),N=7)

# A single contact on the attacking plate, sliding to the seam during interception.
if side=='L':
    fx='Jet_ImpactL'
    mount(fx,'shieldL',(-cx,cy,cz+5.65))
    bones[fx].scale=(.001,)*3
    for i,radius in enumerate([21,12,25,14,17,26,16,22]):
        a=math.pi*i/4+.23
        def radial(r,w):
            return (-cx+r*math.cos(a)-w*math.sin(a),cy+r*math.sin(a)+w*math.cos(a))
        plate(fx,'Jet_Ray','amber' if i%2 else 'core',
              [radial(3,0),radial(8,1.9),radial(radius,0),radial(8,-1.9)],25.8,26.9,0)
    tube(fx,'Jet_Flash','core',(-cx,cy,26),axisZ,(0,6.5),(2,4.2),(5,.5),N=8)
