extends Node3D
# A presentation scene receives an immutable before/after pair. It never rolls damage.
const Rig=preload("res://rig.gd")
const FX=preload("res://combat_fx.gd")
var catalog:Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://catalog.json"))
var cam:=Camera3D.new()
var lamp:=OmniLight3D.new()
var actors:Array[Node3D]=[]
var rigs:Array=[]
var models:Dictionary={}
var fx:=FX.new()
var plan:Dictionary
var move:Dictionary
var marks:Array
var anchors:Array[Vector3]=[]
var origin:=Vector3(-2.65,.32,0)
var home:=Vector3(2.25,.32,0)
var shock:=0.0
var wide:=false
var effects:=true
var drift:=0.0
var target_now:Vector3
var pre_error:=0.0

func _ready():
	add_child(preload("res://deck.gd").new())
	add_child(cam)
	cam.current=true
	cam.near=.05
	cam.fov=34
	add_child(lamp)
	lamp.omni_range=2.3
	lamp.light_energy=0
	fx.cam=cam
	add_child(fx)
	for key in catalog.models:
		models[key]=load(catalog.models[key].file)

func configure(data:Dictionary):
	clear_effects()
	for n in actors:
		remove_child(n)
		n.queue_free()
	actors.clear()
	rigs.clear()
	anchors.clear()
	plan=data
	move=catalog.actions[catalog.models[plan.attacker].action]
	marks=move.hits
	for key in [plan.attacker,plan.defender]:
		var profile:Dictionary=catalog.models[key]
		var root:=Node3D.new()
		var model:Node3D=models[key].instantiate()
		root.add_child(model)
		add_child(root)
		model.scale=Vector3.ONE*profile.scale
		var player:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
		player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		actors.append(root)
		rigs.append(Rig.new(root,player,profile,catalog.actions[profile.action]))
	fx.gold=Color(rigs[0].profile.color)
	fx.blue=Color(rigs[0].profile.jet)
	if plan.guard:fx.gold=Color("4dbdda")
	# Compute at the exact pose, including recoil from earlier beats. Interpolate
	# between these root positions instead of snapping the root to each claw.
	for h in marks:
		base_pose(h.time)
		var reach:=centroid(rigs[0].tips(h))-actors[0].position
		anchors.append(rigs[1].target(h)-reach)
	pose(0)

func centroid(points:Array[Vector3])->Vector3:
	var v:=Vector3.ZERO
	for p in points:v+=p
	return v/points.size()

func clear_effects():
	fx.clear()
	shock=0
	lamp.light_energy=0

func base_pose(t:float):
	for i in 2:
		var n:=actors[i]
		n.position=origin if i==0 else home
		n.rotation=Vector3(0,PI*.5 if i==0 else -PI*.5,0)
		rigs[i].hover(t+i*.7)
	rigs[0].attack(t)
	rigs[1].defend(t,marks)
	if marks.back().limb=="both":
		var distance:=absf(rigs[1].target({"limb":"L"}).z-rigs[1].target({"limb":"R"}).z)*.5 if plan.guard else float(rigs[1].profile.span)
		rigs[0].close_claws(marks.back(),distance,t-marks.back().time)
	var victim:=actors[1]
	var age:float=t-marks.back().time
	if plan.event.has("pushTo"):
		victim.position.x+=1.4*smoothstep(0,.46,age)
	for h in marks:
		var u:float=t-h.time
		var kick:float=smoothstep(0,.16,u)*(1-smoothstep(.18,.65,u))*h.power
		if plan.guard:
			victim.rotation.z-=.046*kick
		else:
			victim.position+=Vector3(.34,.24 if h.pose=="rise" else .09,-.07)*kick
			victim.rotation.z-=.15*kick
			victim.rotation.y+=.17*kick

func nearest(t:float)->int:
	var k:=0
	for i in range(1,marks.size()):
		if t>(marks[i].time+marks[i-1].time)*.5:k=i
	return k

func path_point(t:float)->Vector3:
	var enter:float=t-marks[0].time
	var leave:float=t-marks.back().time
	var goal:=anchors[0]
	for i in range(1,anchors.size()):
		var f:=smoothstep(marks[i-1].time+.04,marks[i].time-.015,t)
		goal=goal.lerp(anchors[i],f)
	var load_weight:=smoothstep(-1.08,-.64,enter)*(1-smoothstep(-.64,-.22,enter))
	var p:=origin+Vector3(-.28,-.095,.05)*load_weight
	var approach:=smoothstep(-.67,.0,enter)
	var retreat:=smoothstep(.21,1.36,leave)
	p=p.lerp(goal,approach*(1-retreat))
	p.y+=.22*sin(PI*approach)+.28*sin(PI*retreat)
	p.z+=.22*sin(PI*approach)-.21*sin(PI*retreat)
	if marks.back().pose=="slam":
		p.y+=.58*smoothstep(-.63,-.32,leave)*(1-smoothstep(-.32,0,leave))
	return p

func pose(t:float):
	base_pose(t)
	var h:Dictionary=marks[nearest(t)]
	var idle:=1-smoothstep(-1.12,-.64,t-marks[0].time)+smoothstep(.78,1.42,t-marks.back().time)
	actors[0].rotate_y(-.52*idle)
	actors[1].rotate_y(.46*idle)
	var u:float=t-h.time
	var a:=actors[0]
	a.position=path_point(t)
	target_now=rigs[1].target(h)
	var diff:=target_now-centroid(rigs[0].tips(h))
	pre_error=diff.length()
	# Both sides of the contact have smooth tangents. Do not chase a moving
	# weapon during a backswing or transfer its rotation to the whole chassis.
	var w:=1-smoothstep(.002,.054,absf(u))
	a.position+=diff.limit_length(.075)*w
	drift=diff.limit_length(.075).length()*w
	compose(t)

func compose(t:float):
	var first:float=t-marks[0].time
	var last:float=t-marks.back().time
	var zoom:=smoothstep(-.96,-.07,first)*(1-smoothstep(.065,1.27,last))
	if wide:zoom=0
	var focus:Vector3=(actors[0].position+actors[1].position)*.5+Vector3.UP*.735
	focus=Vector3(.13,1.04,0).lerp(focus,zoom*.88)
	var bearing:float=move.guardAngle if plan.guard else move.angle
	var yaw:=.0 if wide else lerpf(-.15,bearing+.13*sin(1.15*t),zoom)
	var dist:=lerpf(9.7,move.camera*1.105,zoom)
	if plan.event.has("pushTo"):
		dist+=.93*smoothstep(.02,.36,last)*(1-smoothstep(.57,1.36,last))*zoom
	if marks.back().pose=="slam":
		dist+=1.0*zoom*smoothstep(-.76,-.28,last)*(1-smoothstep(-.28,.17,last))
	var height:=lerpf(2.62,1.03,zoom)
	cam.position=focus+Vector3(sin(yaw)*dist,height,cos(yaw)*dist)
	cam.look_at(focus)
	if not wide:
		cam.rotate_object_local(Vector3.BACK,.026*zoom+.011*shock*sin(fx.time*110))
		cam.position+=cam.basis.x*.058*shock+Vector3.UP*.032*shock*cos(114*fx.time)

func impact(h:Dictionary):
	if not effects:return
	shock=h.power
	var p:Array[Vector3]=rigs[0].tips(h)
	for pt in p:
		fx.burst(pt,Vector3(1,.5 if h.pose=="rise" else -.12,.17).normalized(),h.power/sqrt(p.size()))
	lamp.position=centroid(p)+Vector3(0,.04,.31)
	lamp.light_color=fx.gold

func update_fx(t:float,dt:float):
	shock*=exp(-dt*13)
	lamp.light_energy=shock*.98
	if effects:
		var entry:float=t-marks[0].time
		var exit:float=t-marks.back().time
		if (entry>-.64 and entry<.02) or (exit>.3 and exit<1.23):
			for i in 2:fx.trace(i,rigs[0].joints[rigs[0].profile.rig.exhaust[i]].global_position)
		var h:Dictionary=marks[nearest(t)]
		var u:float=t-h.time
		if u>-.17 and u<.05 and h.pose!="bash":
			var points:Array[Vector3]=rigs[0].tips(h,true)
			for i in points.size():fx.trace(i+2,points[i])
	fx.draw_frame(dt)
