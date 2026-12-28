extends "res://v5/stage.gd"
const Playback=preload("res://v5/playback.gd")
const SwordRig=preload("res://sword_rig.gd")
const TacticalRig=preload("res://tactical_rig.gd")
var player:=Playback.new()
var sound
var collision:=false
var furnace:=false
var loss:=false
var burst_time:=0.0
var went_down:=false
var blade_samples:Array=[]

# Board and story inserts share exactly the same issued GLB and sockets.
func spawn_standard(actor:Node3D,key:String,size_factor:=1.,batch:=true):
	var profile:Dictionary=catalog.models[key]
	var model:Node3D=models[key].instantiate()
	actor.add_child(model)
	preload("res://bone_link.gd").attach(model,profile)
	model.scale=Vector3.ONE*profile.scale*size_factor
	var mixer:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
	mixer.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	var rig=create_rig(actor,mixer,profile)
	if batch and size_factor==1.:preload("res://armor.gd").batch(actor,rig,key)
	return rig

func create_rig(root:Node3D,animation:AnimationPlayer,profile:Dictionary):
	if profile.action=="tactical":
		var clip:={"clip":profile.clips.attack,"peak":profile.beats.attack[0],"motion":"field"}
		if profile.motion.get("drive")=="roller":
			return preload("res://roller_rig.gd").new(root,animation,profile,clip)
		return TacticalRig.new(root,animation,profile,clip)
	var kind=SwordRig if profile.action=="sword" else Rig
	return kind.new(root,animation,profile,catalog.actions[profile.action])

func clear_effects():
	super.clear_effects()
	blade_samples.clear()

func compose(t:float):
	super.compose(t)
	# The sword arm crosses the chest. Track from the opposite side to the
	# paired-claw finisher, or the cape covers the visor and wrist at the apex.
	if wide or not aerial or not rigs[0] is SwordRig:return
	var age:float=t-marks.back().time
	var turn:=Basis(Vector3.UP,.67*pulse(age,-.93,-.33,.19,.82))
	var pivot:Vector3=(actors[0].position+actors[1].position)*.5+Vector3.UP*.8
	cam.position=pivot+turn*(cam.position-pivot)
	cam.basis=turn*cam.basis

func update_fx(t:float,dt:float):
	super.update_fx(t,dt)
	if not effects or not rigs[0] is SwordRig:return
	# Mesh coordinates follow the actual edge. Use the scene clock so hit stop
	# preserves the arc and a seek never connects unrelated swings.
	var h:Dictionary=marks[nearest(t)]
	var age:float=t-h.time
	if h.pose=="bash" or age<-.24 or age>.32 or not blade_samples.is_empty() and t<blade_samples.back()[0]:
		blade_samples.clear()
		return
	const LIFE:=.16
	while not blade_samples.is_empty() and t-blade_samples[0][0]>LIFE:blade_samples.pop_front()
	var rig:SwordRig=rigs[0]
	var id:String=rig.sides.L[0]
	var tip:=rig.tip(id)
	var edge:Vector3=rig.tip_nodes[id].global_position.lerp(tip,.22)
	if age<.18 and (blade_samples.is_empty() or t>blade_samples.back()[0]):
		blade_samples.append([t,edge,tip])
	if blade_samples.size()<2:return
	fx.geo.surface_begin(Mesh.PRIMITIVE_TRIANGLES,fx.mat)
	var hue:=Color(rig.profile.color)
	for i in range(1,blade_samples.size()):
		var a:Array=blade_samples[i-1]
		var b:Array=blade_samples[i]
		var w:float=1.-(t-b[0])/LIFE
		var bright:=Color(hue,w*w*.72)
		var dim:=Color(hue,.015*w)
		fx.vertex(a[1],dim)
		fx.vertex(a[2],bright)
		fx.vertex(b[2],bright)
		fx.vertex(a[1],dim)
		fx.vertex(b[2],bright)
		fx.vertex(b[1],dim)
		fx.ray(a[2],b[2],.02*w,Color("fff1ff",w),1.)
	fx.geo.surface_end()

func _ready():
	add_child(cam)
	cam.near=.05
	cam.fov=34
	add_child(lamp)
	lamp.omni_range=2.3
	lamp.light_energy=0
	fx.cam=cam
	add_child(fx)
	add_child(debris)
	var baseline:="--baseline" in OS.get_cmdline_user_args() and not OS.has_feature("web")
	for key in catalog.models:
		models[key]=load("res://models/"+key+"_base.glb" if baseline else ("res://models/"+key+"_first.glb" if "--first-skin" in OS.get_cmdline_user_args() and not OS.has_feature("web") else catalog.models[key].file))

func configure(data:Dictionary):
	clear_effects()
	for node in actors:
		remove_child(node)
		node.queue_free()
	actors.clear()
	rigs.clear()
	anchors.clear()
	select_action(data)
	aerial=move.motion=="air" and not plan.guard
	passing=move.motion=="pass" and not plan.guard
	collision=plan.event.has("collision")
	furnace=plan.ground=="furnace"
	loss=plan.fatal
	went_down=false
	var from:=Vector2(plan.event.from.x,plan.event.from.y)
	var to:=Vector2(plan.event.to.x,plan.event.to.y)
	var dest:=Vector2(plan.cellAfter[0],plan.cellAfter[1])
	push=(dest-to).dot((to-from).normalized())*2.25
	braking=(not plan.guard or plan.event.get("parried",false)) and not plan.event.has("anchored") and not collision and not furnace and (passing or push>0)
	landing=marks.back().time+move.get("landing",0.0)
	burst_time=landing+(.6 if furnace else .33)
	for key in [plan.attacker,plan.defender]:
		var root:=Node3D.new()
		add_child(root)
		actors.append(root)
		rigs.append(spawn_standard(root,key,1.,false))
	if rigs[0] is SwordRig:rigs[0].strike=move
	mass=rigs[1].profile.weight
	rigs[1].guarding=plan.guard
	fx.gold=Color("4dbdda") if plan.guard else Color(rigs[0].profile.color)
	fx.blue=Color(rigs[0].profile.jet)
	strike_color=fx.gold
	for h in marks:
		base_pose(h.time)
		anchors.append(rigs[1].target(h)-(centroid(rigs[0].tips(h))-actors[0].position))
	player.setup(plan,move)
	pose(0)

func base_pose(t:float):
	super.base_pose(t)
	var age:float=t-marks.back().time
	if age<=0:return
	if furnace:
		actors[1].position.x+=push*smoothstep(0,.61,age)
		actors[1].position.y+=.48*sin(PI*minf(age/.66,1))-1.9*smoothstep(.42,.93,age)
		actors[1].rotation.z-=.78*smoothstep(.26,.88,age)
	elif collision:
		actors[1].position.x+=.61*pulse(age,.0,.18,.22,.65)
	if loss:actors[1].visible=t<burst_time+.07

func tick(dt:float):
	var old:=player.clock
	var cues:=player.advance(dt)
	var t:=player.clock
	pose(t)
	for cue in cues:
		var h:Dictionary=marks[cue[1]]
		sound.cue(cue[0],h,h.get("sfx",move.sfx),plan.guard)
		if cue[0]=="impact":
			impact(h)
			print("CONTACT ",plan.action," ",plan.defender," ",cue[1]," error=",pre_error)
	var last:float=marks.back().time
	if aerial:
		if old<last-.88 and t>=last-.88:sound.extra("jet1",-5,1.22)
		if old<landing and t>=landing:
			crash()
			sound.extra("crash",-3)
	if passing and old<last+.06 and t>=last+.06:sound.extra("pass",-4)
	if braking and old<last+.31 and t>=last+.31:sound.extra("skid",-4,1/sqrt(mass))
	if collision and old<last+.21 and t>=last+.21:
		fx.burst(actors[1].position+Vector3(.54,.57,0),Vector3.UP,1.04)
		sound.extra("impact0",-4)
		shock=.9
	if loss and not went_down and t>=burst_time:
		went_down=true
		fx.gold=Color("ff9627")
		fx.burst(actors[1].position+Vector3.UP*.59,Vector3.UP,1.95)
		if sound.combat.slot:sound.combat.fire(sound,"blast")
		else:sound.extra("crash",-3)
		shock=1.2
	update_fx(t,dt)
