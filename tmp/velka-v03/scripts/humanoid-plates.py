"""Rigid hard-surface primitives. Vertices are socket-local, in GLB axes and U."""
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

def color(name, value):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [((int(value[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)] + [1]
    mat.metallic = .15
    mat.roughness = .55

def mesh(parent,name,tone,points,faces,bevel=0):
    m=bpy.data.meshes.new(name)
    m.from_pydata([(x,-z,y) for x,y,z in points],[],faces)
    bm=bmesh.new()
    bm.from_mesh(m)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(m)
    bm.free()
    m.materials.append(bpy.data.materials[tone])
    ob=bpy.data.objects.new(name,m)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent=parent
    if bevel:
        b=ob.modifiers.new("Rim","BEVEL")
        b.width=bevel
        b.angle_limit=.46
    return ob

def loft(parent,name,tone,rings,bevel=0):
    n=len(rings[0])
    last=n*(len(rings)-1)
    faces=[tuple(range(n)),tuple(range(last,last+n))]
    for i in range(last):
        j=i+1 if (i+1)%n else i+1-n
        faces.append((i,j,j+n,i+n))
    return mesh(parent,name,tone,sum(rings,[]),faces,bevel)

def shell(parent,name,tone,sections,bevel=0,sides=8):
    """Horizontal contours of (y, width, depth, x, z)."""
    def ring(y,w,d,x=0,z=0):
        return [(x+w*.5*math.sin(i*math.tau/sides),y,z+d*.5*math.cos(i*math.tau/sides)) for i in range(sides)]
    return loft(parent,name,tone,[ring(*row) for row in sections],bevel)

def slab(parent,name,tone,outline,depth,bevel=0):
    """Outline is the visible surface. Extrude away from its local normal."""
    back=[tuple(a+b for a,b in zip(v,depth)) for v in outline]
    return loft(parent,name,tone,[outline,back],bevel)

def box(parent,name,tone,c,d,b=.55,rot=(0,0,0)):
    a=Euler(tuple(math.radians(x) for x in rot)).to_matrix()
    def face(z):
        return [tuple(Vector(c)+a@Vector((x*d[0]/2,y*d[1]/2,z*d[2]/2))) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    return loft(parent,name,tone,[face(-1),face(1)],b)

def pipe(parent,name,tone,a,b,r,end=None,n=8):
    axis=(Vector(b)-Vector(a)).normalized()
    x=axis.orthogonal().normalized()
    y=axis.cross(x)
    def rim(v,w):
        return [tuple(Vector(v)+w*(x*math.cos(i*math.tau/n)+y*math.sin(i*math.tau/n))) for i in range(n)]
    return loft(parent,name,tone,[rim(a,r),rim(b,end if end!=None else r)])

def socket(frame,key,parent,like):
    bones=frame["bones"]
    bones[key]=frame["pivot"](key,bones[parent],frame["positions"][like]-frame["positions"][parent])
    return bones[key]
