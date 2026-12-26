extends RefCounted
var joints:Dictionary={}
var mixer:AnimationPlayer
var poses:Dictionary={}
var claw:bool

func _init(root:Node3D,player:AnimationPlayer,profile:Dictionary):
	mixer=player
	claw=profile.style=="claw"
	for n in root.find_children("*","Node3D",true,false):
		if not n is MeshInstance3D:
			joints[str(n.name)]=n
	var clip:String=profile.clip
	for key in ["coil","strike","follow","dash","recoil"]:
		var id:=clip
		var phase:float={"coil":.27,"strike":profile.peak,"follow":.61,"dash":.5,"recoil":.39}[key]
		if key=="dash":id="boost"
		if key=="recoil":id="hit"
		seek(id,phase)
		poses[key]={}
		for name in joints: poses[key][name]=joints[name].transform

	for key in ["block","guard"]:
		if profile.has(key):
			seek(profile[key],.49)
			poses[key]={}
			for name in joints:poses[key][name]=joints[name].transform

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
	if x==0 and y==0 and z==0:return
	var n:Node3D=joints[id]
	n.quaternion=(n.quaternion*Quaternion.from_euler(Vector3(x,y,z))).normalized()

func hover(t:float):
	seek("hover",fposmod(t/2.4,1))
	bend("neck",.026*sin(3*t),.047*sin(t*2))
	for s in ["L","R"]:
		var sign_s:=1 if s=="L" else -1
		bend("hip"+s,.057*sin(t*3+sign_s))
		bend("knee"+s,.065*sin(t*3+sign_s-.65))
		bend("booster"+s,.055*sin(4*t+sign_s))

func attack(k:int,u:float,dash:float):
	if dash<=0 and (u<-.63 or u>.72):return
	var right:=k==1
	var slam:=k==3
	var dir:=-1 if right else 1
	var wind:=smoothstep(-.63 if not claw or slam else -.34,-.16,u)
	var drive:=smoothstep(-.19,.0,u)
	var through:=smoothstep(.0,.16,u)
	var fade:=1-smoothstep(.15,.39 if claw and not slam else .72,u)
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
			elif claw:
				bend("shoulder"+s,(.38 if right else .93)*load_w+(.34 if right else -.76)*follow,side*(.74*load_w-.67*follow),-side*.39*load_w)
				bend("wrist"+s,-.18*follow,side*.24*follow)
			else:
				bend("shoulder"+s,.36*load_w-.12*follow,-.18*load_w)
				bend("wrist"+s,.16*load_w)
		else:
			bend("shoulder"+s,.49*drive*fade,0,side*.23*load_w)

func react(k:int,u:float,strength:float):
	var w:=smoothstep(0,.09,u)*(1-smoothstep(.12,.52,u))*strength
	var side:=-1 if k==2 else 1
	blend("recoil",w*.75)
	bend("waist",(.36 if k==3 else -.25)*w,.31*w*side,.14*side*w)
	bend("neck",-.29*w,.17*side*w)
	bend("shoulderR",.42*w,0,.24*w)
	bend("shoulderL",.25*w,0,-.28*w)
	bend("kneeL",.31*w)
	bend("kneeR",.18*w)





