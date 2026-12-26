# Rear capacitor and body trim.
box(p,'HandleFoot','steel',s*31,117,-16,4,7,7,.7)
tube(p,'Pin','joint',(s*34,120.65,-16),ax,(-2,2.46),(2.65,2.46),(3.36,1.79),N=8)
tube(p,'RimSeat','mask',(s*34,120.65,-16),ax,(3.32,1.1),(3.55,1.1),N=8)
tube(p,'RimSeat','mask',center,ax,(19.8,9.5),(21.15,8.6),(21.15,7.95),N=20)
tube(p,'CollarEdge','ivory',center,ax,(13.5,11.7),(16.9,11.7),(17.8,11),N=20)
for e in [-1,1]:
    box(p,'VentFrame','joint',33*s,106,-16+e*11,13.8,10,2.3,.68)
    for dx in [-3.6,0,3.6]:
        box(p,'Cell','amber',33*s+dx,106,-16+e*12,2.13,5.84,1,.33)
box('waist','Anchor','steel',s*11,85,-14,10,10,11,1)
box('waist','Port','joint',s*11,85,-20.8,9,9,4,.79)
tube('waist','Backplane','mask',(s*11,85,-22.5),(0,0,-1),(0,2.7),(1,2.7),N=8)
for dx in [-3,3]:
    for y in [82,88]:
        tube('waist','Backplane','mask',(s*11+dx,y,-22.5),(0,0,-1),(0,.53),(.54,.53),N=6)
box('waist','Slat','joint',0,78+s*3,-21,14,3,1,.4)
# The rim and orange lights follow the armor rather than floating in front of it.
tow=[(s*x,y,z) for x,y,z in [(15.15,70.3,17.7),(15.15,66,17.2),(16.25,64.9,16.8),(19.75,64.9,16.8),(20.85,66,17.2),(20.85,70.3,17.7)]]
for start,end in zip(tow,tow[1:]):
    axis=V(end)-V(start)
    tube('waist','Tow','ivory',start,axis,(-.45,1.03),(axis.length+.45,1.03),N=8)
for anchor in [tow[0],tow[-1]]:
    tube('waist','Tow','ivory',anchor,axisZ,(-2,1.5),(.6,1.65),(1.45,1.27),N=8)
panel('waist','SideBezel','joint',[(15,78),(22,78),(22,73.5),(15,73.5)],19,lambda x,y:21.1+(y-75)*.17,.45)
panel('waist','Headlight','amber',[(16,77),(21.4,77),(21.4,74.5),(16,74.5)],20,lambda x,y:21.55+(y-75)*.17,.2)
if s==1:
    for x in [-4,0,4]:
        for name,t,w,h,z in [('GrilleTrim','mask',1.79,4.1,.38),('Cell','amber',1.08,3.32,.7)]:
            plate('waist',name,t,[(x-w,75+h),(x+w,75+h),(x+w,75-h),(x-w,75-h)],20,lambda x,y:breast_z(y)+z,.18)
    box('Hull','Buckle','joint',0,53,20.35,3.8,2.1,1.05,.22)
mant='mantle'+side
panel(mant,'MarkerSeat','joint',[(24,92.5),(32,92.5),(34.4,88),(23,88)],10,lambda x,y:shoulder_z(x,y)+.36,.3)
panel(mant,'Marker','amber',[(24.9,91.67),(31.7,91.67),(33,88.86),(24.1,88.86)],10.5,lambda x,y:shoulder_z(x,y)+.77,.18)
panel('Hull','SkirtTrim','joint',[(15.25,56.8),(20.15,56.55),(23.45,49.6),(18.35,50)],7,lambda x,y:skirt_z(x,y)+.2,.28)
panel('Hull','SkirtLight','amber',[(16.2,56.1),(19.5,55.9),(22.28,50.4),(18.9,50.74)],8,lambda x,y:skirt_z(x,y)+.57,.14)
# R21. A separate blue wrap follows the outside of the ivory shoulder.
# Each cross-section runs from the front lip to the rear return.
def wrap(name,tone,rings,bevel):
    loops=[]
    for y,x,w,front,back in rings:
        f=min(2.1,w*.3)
        loops.append([(s*u,y,z) for u,z in [
            (x,front-f),(x+f,front),(x+w-f,front),(x+w,front-4),
            (x+w,back+4.35),(x+w-f,back),(x+f,back),(x,back+1.5)]])
    loft(mant,name,tone,loops,bevel)
wrap('MantleSeal','mask',[
    (78.85,36.65,4,4.4,-5.7),(82.6,36.6,6.2,7.2,-8),
    (86.5,36.2,6.55,8.5,-8.55),(91.3,33.5,6.45,8.1,-8.15),
    (95,30,6.35,6.6,-7.05),(96.1,29,5.4,5.2,-6.05)],.35)
wrap('MantleWrap','steel',[
    (79.45,37.2,4.55,4.15,-5.25),(82.95,37.25,6.7,6.8,-7.6),
    (86.5,37.1,7,8,-8.45),(91.2,34.55,6.9,7.65,-7.65),
    (95.1,31.05,6.65,6.1,-6.75),(96.35,30,5.7,5.25,-5.85)],.67)
# Bearing under the wrap.
tube(mant,'Drive','joint',(s*30,86,0),(s,0,0),(6,8.35),(8,8.35),(9.5,5.6),N=8)
kn='knee'+side
box(kn,'KneeTrim','mask',s*16,27.45,16.1,5.85,8.35,1,.47)
box(kn,'KneeLight','amber',s*16,27.45,16.75,3.55,6.4,.6,.25)
an='ankle'+side
# Recess the ankle joint in a dark gasket between the ceramic greave and instep.
tube(an,'Gasket','mask',(s*17,14,1),(0,1,0),(-1.4,7.45),(-.95,8.1),(.55,8.1),(1.25,7.6),N=10)
box(an,'Sole','mask',s*17,1.1,5,16.2,2.2,23.2,.64)
panel(an,'ToeCap','joint',[(11.4,1.25),(11.4,4.3),(13.2,7.4),(20.8,7.4),(22.6,4.3),(22.6,1.25)],9,lambda x,y:20-.58*y,.57)
# Closed articulated hand. Fingers curl below the transverse handle.
wr,el='wrist'+side,'elbow'+side
for i in [-1,0,1]:
    x=s*(46.85+3.88*i)
    y=.65*abs(i)+.26*i
    shell(wr,'Finger','joint',(x,44+y,10.25,3.1,3.7),(x,47+y,11.1,3.48,6.05),(x,51+y,10.65,3.35,6.05),(x,52+y,10,2.62,3.5))
    box(wr,'Finger','joint',x,44.25+y,8.05,3.38,3.85,5.12,.76)
panel(wr,'Thumb','joint',[(39,52.6),(42,53.8),(44.5,50.1),(43.5,46.5),(40.1,47.7)],6,13.98,.75)
panel(el,'Port','joint',[(38.6,62.8),(46.6,62.8),(48.5,56.6),(40.5,56.6)],2,fore_z,.44)
panel(el,'Pivot','mask',[(41.5,61.4),(45,61.4),(45.9,58.2),(42.4,58.2)],3,lambda x,y:fore_z(x,y)+.29,.32)
for x,y in [(40,62),(45.85,62),(41.3,57.5),(47.25,57.5)]:
    tube(el,'Pivot','mask',(s*x,y,fore_z(x,y)),(0,1.1,1),(-.55,.48),(.25,.48),N=6)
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
