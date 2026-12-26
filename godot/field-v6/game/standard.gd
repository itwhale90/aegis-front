extends RefCounted
# Grouped geometry cache is shared across the squad. Transforms are per instance.
static var library:Dictionary={}
static var cache:Dictionary={}
var joints:Dictionary={}
var rest:Dictionary={}
var profile:Dictionary
var guarding:=false
var root:Node3D
var kind:String
var sole:=[Vector3.ZERO,Vector3.ZERO]
var breast:=Vector3.ZERO
var ports:=[]
var gun:=Vector3.ZERO

static func build(data:Dictionary,enemy:bool)->ArrayMesh:
	var geo:=SurfaceTool.new()
	geo.begin(Mesh.PRIMITIVE_TRIANGLES)
	var n:=0
	var c:=Color.WHITE
	for i in range(0,data.v.size(),9):
		if n<data.colors.size() and data.colors[n][0]==i/3:
			var k:String=data.colors[n][1]
			c=Color("f35a48" if enemy else "238bff") if k=="team" else Color(k)
			n+=1
		var a:=Vector3(data.v[i],data.v[i+1],data.v[i+2])
		var b:=Vector3(data.v[i+3],data.v[i+4],data.v[i+5])
		var d:=Vector3(data.v[i+6],data.v[i+7],data.v[i+8])
		var normal:=(b-a).cross(d-a).normalized()
		geo.set_normal(normal)
		geo.set_color(c)
		geo.add_vertex(a)
		geo.add_vertex(d)
		geo.add_vertex(b)
	var mat:=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.vertex_color_is_srgb=true
	mat.roughness=.78
	geo.set_material(mat)
	return geo.commit()

func _init(parent:Node3D,key:String,enemy:bool):
	if library.is_empty():library=JSON.parse_string(FileAccess.get_file_as_string("res://standard.json"))
	kind=key
	root=parent
	var data:Dictionary=library[key]
	profile={"weight":data.weight,"span":.18}
	var scale:float=data.scale
	var base:=Node3D.new()
	parent.add_child(base)
	base.scale=Vector3.ONE*scale
	base.position.y=-data.floor*scale
	var offsets:={}
	for id in data.parts:
		var p:Dictionary=data.parts[id]
		var joint:=Node3D.new()
		var pos:=Vector3(p.pos[0],p.pos[1],p.pos[2])
		var owner:Node3D=joints.get(p.parent,base)
		owner.add_child(joint)
		joint.position=pos
		joints[id]=joint
		rest[id]=pos
		offsets[id]=offsets.get(p.parent,Vector3.ZERO)+pos
		if p.v.is_empty():continue
		var mesh:=MeshInstance3D.new()
		var tag:=key+str(id)+str(enemy)
		if not cache.has(tag):cache[tag]=build(p,enemy)
		mesh.mesh=cache[tag]
		joint.add_child(mesh)
		var low:=INF
		var best:=-INF
		for i in range(0,p.v.size(),3):
			var v:=Vector3(p.v[i],p.v[i+1],p.v[i+2])
			if id.begins_with("knee") and v.y<low:
				low=v.y
				sole[int(id[-1])]=v
			var score:=v.z-absf(v.x)*.6-absf(v.y)*1.3
			if id=="chest" and score>best:
				best=score
				breast=v
			var point:Vector3=(v+offsets[id]-Vector3.UP*data.floor)*scale
			if point.z>gun.z:gun=point

	joints.hipL=joints.hip0
	joints.hipR=joints.hip1

func hover(t:float):
	for key in rest:
		joints[key].position=rest[key]
		joints[key].rotation=Vector3.ZERO
	joints.chest.rotation.x=.033*sin(t*3.1)
	for i in 2:
		joints["hip"+str(i)].rotation.x=.07*sin(t*2+i*2)

func bend(id:String,x:float,y:=0.0,z:=0.0):
	var j:Node3D=joints.chest if id=="neck" else joints.base
	j.rotation+=Vector3(x,y,z)

func defend(t:float,marks:Array):
	for h in marks:
		var age:float=t-h.time
		if age<0 or age>.62:continue
		var w:float=sin(PI*pow(age/.62,.56))*h.power/sqrt(float(profile.weight))
		joints.chest.rotation.x-=.33*w
		joints.chest.rotation.z+=.13*w
		for i in 2:
			joints["hip"+str(i)].rotation.x-=w*(.32 if i==0 else .13)
			if joints.has("arm"+str(i)):joints["arm"+str(i)].rotation.x+=.54*w

func brace(w:float,heavy:bool):
	var bend_amount:=.8 if heavy else .59
	joints.chest.rotation.x+=w*bend_amount
	for i in 2:
		var side:=1 if i==0 else -1
		joints["hip"+str(i)].rotation+=Vector3(-bend_amount-.18*side,0,side*.12)*w
		joints["knee"+str(i)].rotation.x+=w*(.45+.14*side)
		if joints.has("arm"+str(i)):joints["arm"+str(i)].rotation.x-=w*(.44+.19*side)

func target(_h:Dictionary)->Vector3:return joints.chest.to_global(breast)
func foot(i:int)->Vector3:return joints["knee"+str(i)].to_global(sole[i])
func lift_weapon():
	if kind=="cannon":joints.chest.rotation.x*=.38

func flight(w:float):
	for i in 2:
		joints["hip"+str(i)].rotation.x+=.45*w
		joints["knee"+str(i)].rotation.x+=.22*w
		if joints.has("arm"+str(i)):joints["arm"+str(i)].rotation.x+=.39*w

func fire(action:String,t:float):
	var swing:=sin(PI*t)
	var recoil:=sin(PI*clampf((t-.42)*3.4,0.,1.))
	match action:
		"melee":
			joints.chest.rotation.y=.73*sin(TAU*t)
			joints.arm0.rotation.x-=1.12*swing
			joints.arm1.rotation.x-=.62*swing
		"bash","shield":
			joints.arm1.rotation.x-=.25*swing
			joints.chest.rotation.y-=.42*swing
		"beam","shot","salvo":
			joints.chest.rotation.x-=.23*recoil
			joints.chest.position.z-=.31*recoil
