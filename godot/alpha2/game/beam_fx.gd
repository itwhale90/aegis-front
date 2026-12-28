extends Node3D
# Three-dimensional muzzle, beam and armour contact, driven by tactical.gd.
# All positions are world positions; the beam stays on the moving gun socket.
var contact_fraction:=0.0
var has_contact:=false
var charged:=false
var economy:=false
var layers:Array[MeshInstance3D]=[]
var muzzle:MeshInstance3D
var impact:MeshInstance3D
var rings:Array[MeshInstance3D]=[]
var shards:Array[MeshInstance3D]=[]
var light:OmniLight3D
const OUTER=Color(0.07,0.46,1.0,0.19)
const MID=Color(0.16,0.77,1.0,0.57)
const CORE=Color(0.91,0.99,1.0,0.94)

func material(color:Color)->StandardMaterial3D:
	var m:=StandardMaterial3D.new()
	m.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	m.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	m.depth_draw_mode=BaseMaterial3D.DEPTH_DRAW_DISABLED
	m.albedo_color=color
	m.emission_enabled=true
	m.emission=color
	m.emission_energy_multiplier=3.2
	return m

func sphere(radius:float,color:Color)->MeshInstance3D:
	var node:=MeshInstance3D.new()
	var mesh:=SphereMesh.new()
	mesh.radial_segments=12
	mesh.rings=6
	mesh.radius=radius
	mesh.height=radius*2.0
	node.mesh=mesh
	node.material_override=material(color)
	add_child(node)
	return node

func _ready():
	for entry in [[.23,OUTER],[.095,MID],[.032,CORE]]:
		var node:=MeshInstance3D.new()
		var mesh:=CylinderMesh.new()
		mesh.radial_segments=10
		mesh.rings=1
		mesh.top_radius=entry[0]
		mesh.bottom_radius=entry[0]
		mesh.height=1.0
		node.mesh=mesh
		node.material_override=material(entry[1])
		add_child(node)
		layers.append(node)
	muzzle=sphere(.16,CORE)
	impact=sphere(.27,MID)
	for i in 2:
		var ring:=MeshInstance3D.new()
		var torus:=TorusMesh.new()
		torus.rings=24
		torus.ring_segments=6
		torus.inner_radius=.85
		torus.outer_radius=1.0
		ring.mesh=torus
		ring.material_override=material(MID if i==0 else OUTER)
		add_child(ring)
		rings.append(ring)
	var chip:=PrismMesh.new()
	chip.size=Vector3(.025,.075,.16)
	for i in (10 if economy else 24):
		var shard:=MeshInstance3D.new()
		shard.mesh=chip
		shard.material_override=layers[2 if i%3==0 else 1].material_override
		add_child(shard)
		shards.append(shard)
	for node in get_children():
		node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		node.visible=false
	if economy:return
	light=OmniLight3D.new()
	light.light_color=Color(.25,.76,1.)
	light.omni_range=4.5
	light.light_energy=0.
	add_child(light)

func sample(t:float,launch:float,hit:float,port:Vector3,end:Vector3):
	var power:=1.45 if charged else 1.0
	var axis:=end-port
	var length:=maxf(axis.length(),.01)
	var direction:=axis/length
	var orient:=Quaternion(Vector3.UP,direction)
	var charging:=clampf((t-launch+.23)/.23,0.,1.) if t<launch else 0.
	var flight:=clampf((t-launch)/maxf(hit-launch,.01),0.,1.)
	var hold:=1.-smoothstep(hit+.09,hit+.31,t)
	var live:=t>=launch and hold>0.
	muzzle.visible=charging>0. or live
	muzzle.global_position=port
	muzzle.scale=Vector3.ONE*power*(.4+1.45*charging+(.55 if live else 0.))
	var tip:=port+axis*flight
	for i in layers.size():
		var node:=layers[i]
		node.visible=live
		if not live:continue
		node.global_position=(port+tip)*.5
		node.quaternion=orient
		var radius:float=power*(1.+.14*sin(t*190.+i*1.9))*hold
		node.scale=Vector3(radius,maxf(.01,port.distance_to(tip)),radius)
	if light:
		light.global_position=tip
		light.light_energy=power*(2.2*charging if t<launch else 3.7*hold)
	if not has_contact:return
	end=port+axis*contact_fraction
	impact.visible=t>=hit and hold>0.
	impact.global_position=end
	impact.scale=Vector3.ONE*power*(1.5+3.6*smoothstep(hit,hit+.20,t))*hold
	if light:
		light.global_position=tip if t<hit else end
		light.light_energy=power*(2.2*charging if t<launch else 3.7*hold)
	for i in rings.size():
		var ring:=rings[i]
		var age:float=t-hit-i*.055
		ring.visible=age>=0. and age<.29
		if not ring.visible:continue
		ring.global_position=end
		ring.quaternion=orient
		ring.scale=Vector3.ONE*(.13+age*10.)*sqrt(power)
	for i in shards.size():
		var shard:=shards[i]
		var age:float=t-hit-(i%3)*.009
		shard.visible=age>=0. and age<.30
		if not shard.visible:continue
		var a:=float(i)*2.39996
		var ray:Vector3=(direction*-.34+Vector3(cos(a),sin(a),sin(a*1.6))*.8).normalized()
		shard.global_position=end+ray*(.14+age*(3.2+float(i%5)*.38))+Vector3.DOWN*age*age*3.2
		shard.quaternion=Quaternion(Vector3.FORWARD,ray)
		shard.scale=Vector3.ONE*(1.-age/.30)
