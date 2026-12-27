extends "res://v5/stage.gd"
const Standard=preload("res://standard.gd")
const Playback=preload("res://v5/playback.gd")
var player:=Playback.new()
var sound
var collision:=false
var furnace:=false
var loss:=false
var burst_time:=0.0
var went_down:=false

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
	for key in catalog.models:models[key]=load(catalog.models[key].file)

func configure(data:Dictionary):
	clear_effects()
	for node in actors:
		remove_child(node)
		node.queue_free()
	actors.clear()
	rigs.clear()
	anchors.clear()
	plan=data
	move=catalog.actions[plan.action]
	marks=move.hits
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
	braking=not plan.guard and not plan.event.has("anchored") and not collision and not furnace and (passing or push>0)
	landing=marks.back().time+move.get("landing",0.0)
	burst_time=landing+(.6 if furnace else .33)
	for key in [plan.attacker,plan.defender]:
		var root:=Node3D.new()
		add_child(root)
		actors.append(root)
		if not models.has(key):
			rigs.append(Standard.new(root,key,plan.before.team=="enemy"))
			continue
		var profile:Dictionary=catalog.models[key]
		var model:Node3D=models[key].instantiate()
		root.add_child(model)
		model.scale=Vector3.ONE*profile.scale
		var animation:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
		animation.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
		rigs.append(Rig.new(root,animation,profile,catalog.actions[profile.action]))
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
		sound.cue(cue[0],h,move.sfx,plan.guard)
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
		sound.extra("crash",-3)
		shock=1.2
	update_fx(t,dt)
