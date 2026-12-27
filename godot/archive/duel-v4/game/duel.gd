extends Node3D
const Stage=preload("res://stage.gd")
const Playback=preload("res://playback.gd")
var stage:=Stage.new()
var hud:=preload("res://hud.gd").new()
var audio:=preload("res://audio.gd").new()
var player:=Playback.new()
var index:=0
var speed_index:=0
const SPEED=[1.0,2.0,.35]
var paused:=false
var cycle:=true
var movie:bool="--showcase" in OS.get_cmdline_user_args()
var review:bool="--review" in OS.get_cmdline_user_args()
var captures:={}
var total_hits:=0

func _ready():
	add_child(stage)
	add_child(audio)
	add_child(hud)
	hud.setup(stage,player)
	hud.command.connect(command)
	hud.scrub.connect(scrub)
	start(0)
	if review:
		Engine.max_fps=0
		print("V4 ",RenderingServer.get_current_rendering_method())
		self_test()

func start(n:int):
	audio.stop_all()
	index=posmod(n,stage.catalog.playlist.size())
	var pair:String=stage.catalog.playlist[index]
	if stage.plan.is_empty() or stage.plan!=stage.catalog.results[pair]:
		stage.configure(stage.catalog.results[pair])
	else:
		stage.clear_effects()
		stage.pose(0)
	player.setup(stage.plan,stage.move)
	hud.index=index
	paused=false
	controls()
	refresh()

func controls():
	audio.speed=SPEED[speed_index]
	audio.pause_all(paused)
	hud.update_controls(paused,cycle,audio.speed,audio.muted)

func refresh():
	hud.bar.set_value_no_signal(player.clock)
	hud.queue_redraw()

func scrub(t:float):
	paused=true
	audio.stop_all()
	player.seek(t)
	stage.clear_effects()
	stage.pose(player.clock)
	controls()
	refresh()

func change_actor(left:bool):
	var keys:Array=stage.catalog.models.keys()
	var a:String=stage.plan.attacker
	var b:String=stage.plan.defender
	if left:a=keys[(keys.find(a)+1)%keys.size()]
	else:b=keys[(keys.find(b)+1)%keys.size()]
	start(stage.catalog.playlist.find(a+"/"+b))
	cycle=false

func command(key:String):
	match key:
		"left","right":change_actor(key=="left")
		"play":
			if player.done:start(index+1 if cycle else index)
			else:paused=not paused
		"skip":scrub(stage.move.duration)
		"next":start(index+1)
		"prev":start(index-1)
		"replay":start(index)
		"auto":cycle=not cycle
		"speed":speed_index=(speed_index+1)%SPEED.size()
		"fx":
			stage.effects=not stage.effects
			stage.clear_effects()
			stage.compose(player.clock)
		"camera":
			stage.wide=not stage.wide
			stage.compose(player.clock)
		"sound":
			audio.muted=not audio.muted
			audio.stop_all()
		"screen":
			var full:=DisplayServer.window_get_mode()==DisplayServer.WINDOW_MODE_FULLSCREEN
			DisplayServer.window_set_mode(DisplayServer.WINDOW_MODE_WINDOWED if full else DisplayServer.WINDOW_MODE_FULLSCREEN)
		"exit":get_tree().quit()
	controls()

func _unhandled_key_input(e):
	if not e.pressed or e.echo:return
	var keys={KEY_SPACE:"play",KEY_LEFT:"prev",KEY_RIGHT:"next",KEY_Q:"left",KEY_E:"right",
		KEY_S:"speed",KEY_C:"camera",KEY_V:"fx",KEY_F:"screen",KEY_M:"sound",KEY_K:"skip",
		KEY_R:"replay",KEY_A:"auto",KEY_ESCAPE:"exit"}
	if keys.has(e.keycode):command(keys[e.keycode])

func _process(delta:float):
	if review and paused:
		push_error("Unexpected pause")
		get_tree().quit(1)
		return
	if paused:return
	if player.done:
		if movie and not review and index==stage.catalog.playlist.size()-1:
			get_tree().quit()
			return
		if review and index==stage.catalog.playlist.size()-1:
			print("V4 PASS pairs=",index+1," contacts=",total_hits," captures=",captures.size())
			get_tree().quit()
			return
		start(index+1 if cycle else index)
		return
	var dt:float=1./30 if review else minf(delta,.05)*audio.speed
	var cues:=player.advance(dt)
	stage.pose(player.clock)
	stage.update_fx(player.clock,dt)
	for cue in cues:
		var h:Dictionary=stage.marks[cue[1]]
		audio.cue(cue[0],h,stage.move.sfx,stage.plan.guard)
		if cue[0]=="impact":
			stage.impact(h)
			if review:validate_contact(h)
	refresh()
	if review:
		var t:float=player.clock
		if player.hits and absf(t-stage.marks[player.hits-1].time)<.0001 and player.freeze<stage.marks[player.hits-1].stop*.56:
			capture("hit"+str(player.hits))
		if index<5:
			if t>.42:capture("idle")
			if t>stage.marks[0].time-.32:capture("drive")
			if t>stage.marks.back().time+.42:capture("return")
			if t>stage.move.duration-.26:capture("finish")

func self_test():
	for pair in stage.catalog.playlist:
		var result:Dictionary=stage.catalog.results[pair]
		var m:Dictionary=stage.catalog.actions[stage.catalog.models[result.attacker].action]
		for rate in SPEED:
			var sim:=Playback.new()
			sim.setup(result,m)
			var n:=0
			while not sim.done:
				for cue in sim.advance(rate/23.):
					if cue[0]=="impact":n+=1
				assert(sim.snapshot()==(result.after if n==m.hits.size() else result.before))
			assert(n==m.hits.size())
			sim.seek(0)
			assert(sim.hits==0 and sim.snapshot()==result.before)
			sim.seek(m.duration)
			assert(sim.done and sim.snapshot()==result.after and sim.advance(1).is_empty())
	for cmd in ["left","right","play","camera","fx","skip","speed","sound","replay","camera","fx","sound","speed","speed","auto"]:
		command(cmd)
	assert(stage.effects and not audio.muted and not stage.wide and audio.speed==1)
	start(0)
	print("V4 controls, snapshots, seek and speed OK")

func validate_contact(h:Dictionary):
	total_hits+=1
	var pts:Array[Vector3]=stage.rigs[0].tips(h)
	var error:=0.0
	for i in pts.size():
		var goal:=stage.target_now
		if pts.size()==2:
			if stage.plan.guard:goal=stage.rigs[1].target({"limb":"L" if i==0 else "R"})
			else:goal.z+=float(stage.rigs[1].profile.span)*(1 if i==0 else -1)
		error=maxf(error,pts[i].distance_to(goal))
	print(index," ",h.pose," contacts=",pts.size()," before=",stage.pre_error," max_error=",error," hp=",player.snapshot())
	assert(error<.01 and stage.pre_error<.02)

func capture(tag:String):
	var key:=str(index)+"-"+tag
	if captures.has(key):return
	captures[key]=true
	await RenderingServer.frame_post_draw
	var img:=get_viewport().get_texture().get_image()
	var path:=ProjectSettings.globalize_path("res://../review/")
	DirAccess.make_dir_recursive_absolute(path)
	img.save_png(path+key+".png")
