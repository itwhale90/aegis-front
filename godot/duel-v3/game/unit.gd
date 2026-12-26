extends Node3D
var spec:Dictionary
var rig
var fx:=preload("res://combat_fx.gd").new()
var ports:=[]
var hull:=[]
var feet:=[[],[]]
var weight:float
var chest:Vector3
var width:=.32
var contacts:={}
var body:Node3D

# Sample the actual surfaces once in the neutral pose. Store points in joint space.
func surface(node:Node3D,origin:Vector3,axis:Vector3,deep:=false)->Vector3:
	var closest:=INF
	var point:=origin
	var inv:=node.global_transform.affine_inverse()
	var ray:=axis.normalized()
	var start:=origin-ray*1.5/model_scale()
	for piece in node.find_children("*","MeshInstance3D",true,false):
		if not deep and piece.get_parent()!=node:continue
		var tr:Transform3D=inv*piece.global_transform
		var box:AABB=tr*piece.get_aabb()
		if box.intersects_ray(start,ray)==null:continue
		var faces:PackedVector3Array=piece.mesh.get_faces()
		for k in range(0,faces.size(),3):
			var hit=Geometry3D.ray_intersects_triangle(start,ray,tr*faces[k],tr*faces[k+1],tr*faces[k+2])
			if hit!=null and start.distance_squared_to(hit)<closest:
				closest=start.distance_squared_to(hit)
				point=hit
	return point

func model_scale()->float:
	return spec.scale

func fit():
	rig.hover(0)
	body=rig.joints[spec.get("torso","waist")]
	var seed_point:=body.to_local(to_global(vec(spec.armor)))
	chest=surface(body,seed_point,body.global_basis.inverse()*(-global_basis.z))
	width=clampf(to_local(body.to_global(chest)).z,.26,.61)
	if spec.style=="claw":
		for s in ["L","R"]:
			for k in 3:
				var id:String=spec.weapon+str(k)+s
				var p:=vec(spec.tip)
				if s=="R":p.x*=-1
				contacts[id]=surface(rig.joints[id],p,-p,true)
	else:
		var p:=vec(spec.tip)
		if spec.has("length"):p=p.normalized()*float(spec.length)
		contacts[spec.weapon]=surface(rig.joints[spec.weapon],p,-p,true)


func setup(profile:Dictionary,cam:Camera3D):
	spec=profile
	weight=spec.weight
	var model:Node3D=load("res://"+spec.model).instantiate()
	add_child(model)
	model.scale=Vector3.ONE*float(spec.scale)
	var player:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
	player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	rig=preload("res://rig.gd").new(model,player,spec)
	add_child(fx)
	fx.top_level=true
	fx.global_transform=Transform3D.IDENTITY
	fx.cam=cam
	fx.blue=Color(spec.color)
	if spec.style!="lance":fx.gold=fx.blue
	for k in 2:
		var port:Node3D=rig.joints[spec.ports[k]]
		if spec.has("emitter"):
			var surface:MeshInstance3D=port.find_child(spec.emitter,true,false)
			var src:=Marker3D.new()
			surface.add_child(src)
			src.position=surface.get_aabb().get_center()
			fx.sockets.append(port)
			port=src
		ports.append(port)
		var ankle:Node3D=rig.joints["ankle"+["L","R"][k]]
		for mesh in ankle.find_children("*","MeshInstance3D",true,false):
			if "Jet" in mesh.name:continue
			var points:=PackedVector3Array()
			for surface in mesh.mesh.get_surface_count():
				points.append_array(mesh.mesh.surface_get_arrays(surface)[Mesh.ARRAY_VERTEX])
			feet[k].append([mesh,points])
	for mesh in model.find_children("*","MeshInstance3D",true,false):
		if mesh.name.begins_with("Jet"):continue
		var box:AABB=mesh.get_aabb()
		var points:=PackedVector3Array()
		for k in 8:points.append(box.get_endpoint(k))
		hull.append([mesh,points])

	fit()

func vec(v:Array)->Vector3:
	return Vector3(v[0],v[1],v[2])

func finger(side:String,k:=1)->Vector3:
	var id:String=spec.weapon+str(k)+side
	return rig.joints[id].to_global(contacts[id])

func tip(n:=0)->Vector3:
	if spec.style=="claw":
		if n==2:return (finger("L")+finger("R"))*.5
		return finger("R" if n==0 else "L")
	return rig.joints[spec.weapon].to_global(contacts[spec.weapon])

func target(block:bool)->Vector3:
	return tip() if block else body.to_global(chest)

func low(group:Array)->Vector3:
	var lowest:=Vector3(0,INF,0)
	for pair in group:
		var pose:Transform3D=pair[0].global_transform
		for vertex in pair[1]:
			var p:Vector3=pose*vertex
			if p.y<lowest.y:lowest=p
	return lowest

func skid(t:float,dt:float):
	var w:=smoothstep(.12,.33,t)*(1-smoothstep(1.46,2.12,t))
	if w<=0:return
	rig.bend("waist",.35*w,-.14*w)
	for k in 2:
		var side:String=["L","R"][k]
		rig.bend("hip"+side,(-.45+.16*k)*w)
		rig.bend("knee"+side,.58*w)
		rig.bend("ankle"+side,-.18*w)
		var p:=low(feet[k])
		var hip:Node3D=rig.joints["hip"+side]
		hip.global_position.y+=(.012-p.y)*w
		if w>.999 and t<1.43:
			p.y=.012
			fx.grind(k,p,1-t/1.55,dt)



