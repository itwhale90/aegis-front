extends RefCounted
# The encounter after extraction never touches the scenario or its damage log.
var g
var root:Node3D
var black:Node3D
var hero:Node3D
var rival
var start:Vector3
var heading:float
var line:=""
var time:=0.
var contacts:Dictionary={}
var ranks:Array[Node3D]=[]
const RED=Color("ff6b53")
const GOLD=Color("ffcd68")
const CENTER=Vector3(-1.4,.25,0)

func setup():
	root=Node3D.new()
	g.yard.add_child(root)
	hero=g.units.R
	start=hero.position
	heading=hero.rotation.y
	black=Node3D.new()
	root.add_child(black)
	# Provisional unmarked sword silhouette, independent of the playable roster.
	var model:Node3D=g.fight.models.paladin.instantiate()
	black.add_child(model)
	var p:Dictionary=g.fight.catalog.models.paladin
	model.scale=Vector3.ONE*p.scale*1.14
	var mixer:AnimationPlayer=model.find_children("*","AnimationPlayer",true,false)[0]
	mixer.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	rival=g.fight.create_rig(black,mixer,p)
	preload("res://armor.gd").batch(black,rival,"paladin")
	var ink:=StandardMaterial3D.new()
	ink.albedo_color=Color("31334b")
	ink.metallic=.44
	ink.roughness=.42
	var edge:=ink.duplicate()
	edge.albedo_color=Color("ab423d")
	edge.emission_enabled=true
	edge.emission=RED
	for mesh in black.find_children("*","MeshInstance3D",true,false):
		mesh.material_override=edge if "weapon" in str(mesh.get_path()).to_lower() else ink
	for id in g.units:
		if id!="R":g.units[id].hide()
	for i in 6:
		var extra:Node3D=g.units.e1.duplicate(0)
		root.add_child(extra)
		extra.scale=Vector3.ONE
		extra.show()
		ranks.append(extra)
	line=""
	g.cam.fov=32.
	g.cam.h_offset=0
	g.cam.v_offset=0

func close():
	if not is_instance_valid(root):return
	root.free()
	ranks.clear()
	rival=null
	g.cam.h_offset=0.
	g.cam.v_offset=0.
	g.cam.fov=32.
	g.sound.stop_all()
	line=""

func view(eye:Vector3,at:Vector3):
	g.cam.position=eye
	g.cam.look_at(at)

func update():
	if not is_instance_valid(root):return
	var talk=g.story.talk
	var id:String=talk.line_ids[talk.index]
	var t:float=talk.age
	if not talk.shots[talk.index].get("live",false):
		close()
		return
	if line!=id:
		contacts.clear()
		time=-1.
		line=id
	var lock:=id.begins_with("07")
	var walk:=id=="08_walk"
	var duel:=id=="09_duel"
	root.visible=not lock
	var body=g.rigs.R
	body.hover(.12*t)
	hero.rotation=Vector3(0,-PI*.5,0)
	hero.position=CENTER
	if lock:
		if id in ["07_signal","07_west"]:
			hero.position=start
			hero.rotation.y=heading if id=="07_signal" else lerp_angle(heading,-PI*.5,smoothstep(0,1.4,t))
			view(start+Vector3(-3.2,2.,4.4),start+Vector3.UP*.6)
		else:
			var f:=smoothstep(0.,5.,t) if id=="07_lock" else 1.
			hero.position.y-=.2*f
			hero.rotation.x=.23*f
			view(CENTER+Vector3(2.7-5.4*f,1.4-.4*f,2.8),CENTER+Vector3.UP*.68)
	else:
		var step:=smoothstep(.6,5.4,t) if walk else 1.
		hero.rotation=Vector3(.17,PI*.5,0)
		black.rotation=Vector3(0,-PI*.5,0)
		black.position=Vector3(6.9-5.1*step,.16,0.)
		rival.hover(.1*t)
		for i in ranks.size():
			var s:=1 if i%2 else -1
			ranks[i].visible=walk or s<0
			ranks[i].position=Vector3(.9+2.*floorf(i*.5),.29,s*(1.+2.25*smoothstep(0.,1.25,t) if walk else 3.25))
			ranks[i].rotation=Vector3(.25,-PI*.5+s*.39,0)
		if walk:
			black.position.y+=.115*absf(sin(PI*t*1.5))
			var rise:=smoothstep(1.5,4.3,t)
			view(black.position+Vector3(-2.9,.14+.7*rise,1.45+rise),black.position+Vector3.UP*(.1+.87*rise))
			for at in [1.33,2.,2.67,3.33,4.,4.67]:
				if time<at and t>=at:g.sound.extra("impact2",-13,.59)
		elif duel:
			clash(body,t)
		else:
			view(Vector3(-1.3,1.58,5.45),Vector3(.54,.61,0))
	g.cam.h_offset=0.
	if duel:
		for at in [2.5,6.82,9.62]:
			if time<at and t>=at:g.sound.extra("impact2" if at>9 else "impact1",-4,.68 if at>9 else 1.25)
			g.cam.h_offset+=sin(t*105.)*.078*(1.-smoothstep(0.,.32,absf(t-at)))
		if time<11.32 and t>=11.32:g.sound.extra("crash",-6,.69)
	time=t

func clash(body,t:float):
	var parry:=smoothstep(1.35,2.5,t)-smoothstep(2.66,4.,t)
	var thrust:=smoothstep(5.7,6.82,t)-smoothstep(7.07,8.1,t)
	var finish:=smoothstep(9.13,9.62,t)
	var fall:=smoothstep(9.79,11.37,t)
	hero.position.x+=.36*parry+.97*thrust-.29*finish
	hero.position.y-=.22*parry+.2*fall
	hero.rotation.x=.23-.29*parry-.36*thrust+.71*fall
	body.blend("coil",1.-fall)
	body.blend("strike",maxf(parry*.7,thrust))
	# Catch the blade at the grip, then graze the far shoulder before the step inside.
	var lance:Node3D=body.tip_nodes[body.sides.L[0]]
	lance.global_basis=Basis(Vector3.BACK,-.86*parry)*lance.global_basis
	black.position.x-=.7*smoothstep(.5,2.5,t)+.58*parry-.35*thrust+1.18*finish
	black.position.z=.73*parry+.42*thrust+.39*finish
	black.position.y-=.2*finish
	black.rotation.z=.28*thrust
	rival.seek("attack",.46*(parry+finish))
	for beat in [2.5,6.82,9.62]:
		if time<beat and t>=beat:
			contacts[beat]=body.tip(body.sides.L[0]) if beat==6.82 else rival.tip(rival.sides.L[0])
	view(Vector3(0,.72,6.95-.97*smoothstep(3.,10.,t)),Vector3(-.22,.89,0))

func draw(h):
	if line!="09_duel":return
	for beat in contacts:
		var dt:float=time-beat
		var at:Vector2=g.cam.unproject_position(contacts[beat])
		if dt>=0 and dt<.8:
			g.director.spark(h,at,GOLD if beat<9. else RED,dt/.71,142.)
			h.draw_rect(Rect2(0,0,1440,810),Color(1.,.83,.65,.55*(1.-smoothstep(0.,.14,dt))))
	if time>11.24:h.draw_rect(Rect2(0,0,1440,810),Color(1.,.79,.5,smoothstep(11.24,11.69,time)))
