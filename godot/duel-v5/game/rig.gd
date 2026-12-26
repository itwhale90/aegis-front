extends RefCounted
var joints:Dictionary={}
var mixer:AnimationPlayer
var poses:Dictionary={}
var wolf:bool
var profile:Dictionary
var action:Dictionary
var guarding:=false
var feet:=[[],[]]
var ports:=[]
var sockets:={}
var torso:Node3D
var chest:Vector3


func _init(root:Node3D,player:AnimationPlayer,model:Dictionary,move:Dictionary):
	mixer=player
	profile=model
	action=move
	wolf=move.clip=="rend"
	for n in root.find_children("*","Node3D",true,false):
		if not n is MeshInstance3D:
			joints[str(n.name)]=n
	var clip:String=move.clip
	for key in ["coil","strike","follow","dash","recoil"]:
		var id:=clip
		var phase:float={"coil":.27,"strike":float(move.peak),"follow":.61,"dash":.5,"recoil":.39}[key]
		if key=="dash":id="boost"
		if key=="recoil":id="hit"
		seek(id,phase)
		poses[key]={}
		for name in joints: poses[key][name]=joints[name].transform

	fit(root)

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
	return profile.scale


func fit(root:Node3D):
	hover(0)
	torso=joints.waist
	var c:Array=profile.chest
	var seed_point:=torso.to_local(root.to_global(Vector3(c[0],c[1],c[2])*float(profile.scale)))
	chest=surface(torso,seed_point,torso.global_basis.inverse()*(-root.global_basis.z))
	for id in profile.get("ports",profile.rig.exhaust):
		var port:Node3D=joints[id]
		if profile.has("emitter"):
			var light:=port.find_child(profile.emitter,true,false) as MeshInstance3D
			if light:
				port=Marker3D.new()
				light.add_child(port)
				port.position=light.get_aabb().get_center()
		ports.append(port)
	for k in 2:
		var side:String=["L","R"][k]
		if wolf:
			var v:Array=profile.rig.trackedTip.offset
			for j in 3:
				bind_tip("tip"+str(j)+side,Vector3(v[0] if k==0 else -v[0],v[1],v[2]))
		elif profile.has("guard"):
			var v:Array=profile.guard.front
			bind_tip(profile.rig.weapon if k==0 else profile.rig.secondary.weapon,Vector3(v[0] if k==0 else -v[0],v[1],v[2]))
		elif k==0:
			var v:Array=profile.rig.tip
			bind_tip(profile.rig.weapon,Vector3(v[0],v[1],v[2]).normalized()*float(profile.rig.length))
		for mesh in joints["ankle"+side].find_children("*","MeshInstance3D",true,false):
			if "Jet" in mesh.name:continue
			var points:=PackedVector3Array()
			for idx in mesh.mesh.get_surface_count():
				points.append_array(mesh.mesh.surface_get_arrays(idx)[Mesh.ARRAY_VERTEX])
			feet[k].append([mesh,points])

func bind_tip(id:String,p:Vector3):
	sockets[id]=surface(joints[id],p,-p,true)

func tip(id:String)->Vector3:
	return joints[id].to_global(sockets[id])

func foot(k:int)->Vector3:
	var p:=Vector3(0,INF,0)
	for item in feet[k]:
		var tr:Transform3D=item[0].global_transform
		for vertex in item[1]:
			var v:Vector3=tr*vertex
			if v.y<p.y:p=v
	return p

func brace(w:float,heavy:bool):
	if w<=0:return
	bend("waist",(.49 if heavy else .32)*w,-.14*w)
	for i in 2:
		var side:String=["L","R"][i]
		bend("hip"+side,(-.57+.22*i)*w)
		bend("knee"+side,(.83 if heavy else .59)*w)
		bend("ankle"+side,-.27*w)
		bend("shoulder"+side,.34*w,.0,(-.15 if i==0 else .15)*w)

func lift_weapon():
	if action.motion!="pass":return
	var joint:Node3D=joints.shoulderL
	var arm:=tip(profile.rig.weapon)-joint.global_position
	var target:=.21-joint.global_position.y
	if arm.y>=target:return
	var axis:=arm.cross(Vector3.UP).normalized()
	var rotation:=asin(clampf(target/arm.length(),-.99,.99))-asin(arm.normalized().y)
	joint.global_basis=Basis(axis,rotation)*joint.global_basis

func seek(id:String,t:float):
	if mixer.current_animation!=id:mixer.play(id)
	mixer.seek(t*mixer.get_animation(id).length,true)

func blend(key:String,w:float,mirror:=false,both:=false):
	if w<=0:return
	var flip:=Basis.from_scale(Vector3(-1,1,1))
	for name:String in joints:
		var target:Transform3D=poses[key][name]
		var arm:=name.begins_with("shoulder") or name.begins_with("elbow") or name.begins_with("wrist")
		if mirror or (both and arm and name.ends_with("R")):
			var source:=name
			if name.ends_with("R"):source=name.left(-1)+"L"
			elif name.ends_with("L"):source=name.left(-1)+"R"
			if poses[key].has(source):
				var other:Transform3D=poses[key][source]
				target.basis=flip*other.basis*flip
				target.origin=flip*other.origin
		var n:Node3D=joints[name]
		n.transform=n.transform.interpolate_with(target,w)

func bend(id:String,x:float,y:=0.0,z:=0.0):
	var n:Node3D=joints[id]
	n.quaternion=(n.quaternion*Quaternion.from_euler(Vector3(x,y,z))).normalized()

func hover(t:float):
	seek("hover",fposmod(t/2.4,1))
	if profile.has("guard"):return
	bend("neck",.026*sin(3*t),.047*sin(t*2))
	for s in ["L","R"]:
		var sign_s:=1 if s=="L" else -1
		bend("hip"+s,.057*sin(t*3+sign_s))
		bend("knee"+s,.065*sin(t*3+sign_s-.65))
		bend("booster"+s,.055*sin(4*t+sign_s))

func swing(pose:String,u:float,dash:float):
	var right:=pose=="sweep"
	var slam:=pose=="slam"
	var dir:=-1 if right else 1
	var wind:=smoothstep(-.63 if not wolf or slam else -.34,-.16,u)
	var drive:=smoothstep(-.19,.0,u)
	var through:=smoothstep(.0,.16,u)
	var fade:=1-smoothstep(.15,.39 if wolf and not slam else .72,u)
	var load_w:=wind*(1-drive)*fade
	var follow:=through*fade
	blend("dash",dash*.73)
	blend("coil",load_w,right,slam)
	blend("strike",drive*fade,right,slam)
	blend("follow",follow*.72,right,slam)
	if slam:
		var waist:Node3D=joints["waist"]
		var neck:Node3D=joints["neck"]
		var center:=wind*fade
		waist.rotation.y*=1-center
		waist.rotation.z*=1-center
		neck.rotation.y*=1-center
	bend("waist",-.18*load_w+.24*follow,dir*(-.22*load_w+.3*follow),-.14*load_w*dir)
	bend("neck",.13*load_w-.18*follow,dir*(.18*load_w-.25*follow))
	for s in ["L","R"]:
		var side:=1 if s=="L" else -1
		var lead:=side==dir or slam
		bend("hip"+s,side*dir*.23*load_w+.24*dash,.0,.13*side*dash)
		bend("knee"+s,.39*load_w+.18*dash)
		bend("ankle"+s,-.2*load_w)
		bend("booster"+s,-.32*dash,.16*side*dash)
		if slam:
			bend("shoulder"+s,0,side*.24*drive*fade,.09*side*drive*fade)
		if lead:
			bend("elbow"+s,-.28*load_w+.13*follow)
			if slam:
				bend("shoulder"+s,-2.12*load_w+.86*follow,0,.19*side*load_w)
				bend("wrist"+s,-.34*load_w+.24*follow)
			elif wolf:
				bend("shoulder"+s,(.38 if right else .93)*load_w+(.34 if right else -.76)*follow,side*(.74*load_w-.67*follow),-side*.39*load_w)
				bend("wrist"+s,-.18*follow,side*.24*follow)
			else:
				bend("shoulder"+s,.36*load_w-.12*follow,-.18*load_w)
				bend("wrist"+s,.16*load_w)
		else:
			bend("shoulder"+s,.49*drive*fade,0,side*.23*load_w)

func react(pose:String,u:float,strength:float):
	var w:=smoothstep(0,.09,u)*(1-smoothstep(.12,.52,u))*strength
	var side:=-1 if pose=="rise" else 1
	blend("recoil",w*.75)
	bend("waist",(.36 if pose=="slam" else -.25)*w,.31*w*side,.14*side*w)
	bend("neck",-.29*w,.17*side*w)
	bend("shoulderR",.42*w,0,.24*w)
	bend("shoulderL",.25*w,0,-.28*w)
	bend("kneeL",.31*w)
	bend("kneeR",.18*w)

func tips(hit:Dictionary,all_digits:=false)->Array[Vector3]:
	var result:Array[Vector3]=[]
	if wolf:
		for s in ["L","R"]:
			if hit.limb!="both" and hit.limb!=s:continue
			for j in 3:
				if j==1 or all_digits:result.append(tip("tip"+str(j)+s))
	else:result.append(tip(profile.rig.weapon))
	return result

func target(hit:Dictionary)->Vector3:
	if not guarding:return torso.to_global(chest)
	var a:=tip(profile.rig.weapon)
	var b:=tip(profile.rig.secondary.weapon)
	if hit.limb=="both":return (a+b)*.5
	return a if hit.limb=="R" else b

func attack(t:float):
	var first:float=action.hits[0].time
	var u:=t-first
	if action.clip=="attack":
		var peak:float=action.peak
		if u>=-.95 and u<=1.05:
			seek(action.clip,remap(u,-.95,0,0,peak) if u<0 else remap(u,0,1.05,peak,1))
		return
	var dash:=smoothstep(-.69,-.28,u)*(1-smoothstep(-.14,.15,u))
	for h in action.hits:
		swing(h.pose,t-h.time,dash if h==action.hits[0] else 0.0)

func defend(t:float,incoming:Array):
	if guarding:
		# Raise once. Sample only the closed-plate section between combo beats.
		var u:float=t-incoming[0].time
		var end:float=t-incoming.back().time
		if u<-.97 or end>1.05:return
		var peak:float=profile.guard.peak
		var phase:=remap(clampf(u,-.97,-.15),-.97,-.15,0,peak)
		for h in incoming:
			var age:float=t-h.time
			if age>=0 and age<=.4:
				phase=peak+.19*smoothstep(0,.22,age)*(1-smoothstep(.28,.4,age))
		if end>=.22:phase=.68
		if end>.35:phase=lerpf(.68,1,smoothstep(.35,1.05,end))
		seek(profile.guard.clip,phase)
	else:
		for h in incoming:
			var age:float=t-h.time
			if age>=0 and age<.54:react(h.pose,age,h.power)


# Bring the two central talons to separate contact lanes. Rotate each shoulder
# around the vertical axis, leaving the wrists and finger chains intact.
func close_claws(h:Dictionary,width:float,u:float,offset:Vector3):
	var w:=1-smoothstep(.025,.26,absf(u))
	if w==0:return
	var ends:=tips(h)
	for i in 2:
		var shoulder:Node3D=joints["shoulderL" if i==0 else "shoulderR"]
		var arm:Vector3=ends[i]-shoulder.global_position
		var length_xz:=Vector2(arm.x,arm.z).length()
		var z:float=shoulder.global_position.z
		var angle:=atan2(arm.z,arm.x)-asin(clampf(((width if i==0 else -width)-z)/maxf(.01,length_xz),-.96,.96))
		shoulder.global_basis=Basis(Vector3.UP,clampf(angle,-.65,.65)*w)*shoulder.global_basis
		# Stagger the reach slightly when one plate is farther forward.
		shoulder.global_position+=offset*w*(1 if i==0 else -1)
