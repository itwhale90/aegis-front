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
var failed:=false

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
		print("V5 ",RenderingServer.get_current_rendering_method())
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

func choose(a:String,b:String,guard:bool,stand:bool):
	var key:=a+"/"+b
	if stage.catalog.models[b].has("guard") and not guard:key+="/open"
	if stage.catalog.models[a].has("run") and stand:key+="/stand"
	var idx:int=stage.catalog.playlist.find(key)
	assert(idx>=0)
	cycle=false
	start(idx)

func command(key:String):
	var p:Dictionary=stage.plan
	var keys:Array=stage.catalog.models.keys()
	var a:String=p.attacker
	var b:String=p.defender
	var guard:bool=p.guard or not stage.catalog.models[b].has("guard")
	var stand:bool=p.action=="thrust"
	if key.begins_with("pick"):
		var id:String=keys[int(key.substr(5))]
		choose(id if key[4]=="0" else a,id if key[4]=="1" else b,guard,stand)
		return
	match key:
		"left":choose(keys[(keys.find(a)+1)%keys.size()],b,guard,stand)
		"right":choose(a,keys[(keys.find(b)+1)%keys.size()],guard,stand)
		"swap":choose(b,a,true,false)
		"stance":
			if stage.catalog.models[a].has("run"):choose(a,b,guard,not stand)
		"guard":
			if stage.catalog.models[b].has("guard"):choose(a,b,not guard,stand)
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
		"exit":finish()
	controls()

func _unhandled_key_input(e):
	if not e.pressed or e.echo:return
	var keys={KEY_X:"swap",KEY_G:"guard",KEY_D:"stance",KEY_SPACE:"play",KEY_LEFT:"prev",KEY_RIGHT:"next",KEY_Q:"left",KEY_E:"right",
		KEY_S:"speed",KEY_C:"camera",KEY_V:"fx",KEY_F:"screen",KEY_M:"sound",KEY_K:"skip",
		KEY_R:"replay",KEY_A:"auto",KEY_ESCAPE:"exit"}
	if keys.has(e.keycode):command(keys[e.keycode])

func finish():
	set_process(false)
	audio.stop_all()
	for v in audio.voices:v.stream=null
	await get_tree().create_timer(.14).timeout
	get_tree().quit()

func _process(delta:float):
	if review and paused:
		push_error("Unexpected pause")
		get_tree().quit(1)
		return
	if paused:return
	if player.done:
		if movie and not review and index==stage.catalog.playlist.size()-1:
			finish()
			return
		if review and index==stage.catalog.playlist.size()-1:
			if failed:
				get_tree().quit(1)
				return
			print("V5 PASS pairs=",index+1," contacts=",total_hits," captures=",captures.size())
			finish()
			return
		start(index+1 if cycle else index)
		return
	var dt:float=1./30 if review else minf(delta,.05)*audio.speed
	var old:=player.clock
	var cues:=player.advance(dt)
	stage.pose(player.clock)
	for cue in cues:
		var h:Dictionary=stage.marks[cue[1]]
		audio.cue(cue[0],h,stage.move.sfx,stage.plan.guard)
		if cue[0]=="impact":
			stage.impact(h)
			if review:validate_contact(h)
	var last:float=stage.marks.back().time
	if stage.aerial:
		if old<last-.88 and player.clock>=last-.88:audio.extra("jet1",-5,1.22)
		if old<stage.landing and player.clock>=stage.landing:
			stage.crash()
			audio.extra("crash",-3)
	if stage.passing and old<last+.06 and player.clock>=last+.06:audio.extra("pass",-4)
	if stage.braking and old<last+.31 and player.clock>=last+.31:audio.extra("skid",-4,1/sqrt(stage.mass))
	stage.update_fx(player.clock,dt)
	refresh()
	if review:
		var t:float=player.clock
		if player.hits:capture("hit"+str(player.hits))
		if t>stage.move.duration-.1:
			if stage.braking and stage.effects and (stage.fx.scars[0].size()<3 or stage.fx.scars[1].size()<3):
				push_error("Missing brake tracks")
				failed=true
			if stage.aerial and stage.effects and not stage.debris.visible:
				push_error("Missing ground impact")
				failed=true
		if stage.aerial:
			if t>last-.38:capture("chase")
			if t>stage.landing+.09:capture("crash")
		if stage.passing and t>last+.43:capture("pass")
		if stage.braking and t>last+.61:capture("skid")
		if t>.31:capture("idle")
		if t>last+.29:capture("return")
		if t>stage.move.duration-.27:capture("finish")

func self_test():
	for pair in stage.catalog.playlist:
		var result:Dictionary=stage.catalog.results[pair]
		var m:Dictionary=stage.catalog.actions[result.action]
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
	hud.pickers[0].item_selected.emit(2)
	assert(stage.plan.attacker=="rampart")
	command("swap")
	command("guard")
	assert(not stage.plan.guard and stage.passing)
	command("stance")
	assert(stage.plan.action=="thrust" and not stage.passing)
	for cmd in ["left","right","play","camera","fx","skip","speed","sound","replay","camera","fx","sound","speed","speed","auto"]:
		command(cmd)
	assert(cycle and stage.effects and not audio.muted and not stage.wide and audio.speed==1)
	start(0)
	print("V5 controls, snapshots, seek and speed OK")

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
	if error>=.01 or stage.pre_error>=.02:
		failed=true
		push_error("Contact drift "+str(index))

func capture(tag:String):
	if DisplayServer.get_name()=="headless":return
	var key:=str(index)+"-"+tag
	if captures.has(key):return
	captures[key]=true
	await RenderingServer.frame_post_draw
	var img:=get_viewport().get_texture().get_image()
	var path:=ProjectSettings.globalize_path("res://../review/")
	DirAccess.make_dir_recursive_absolute(path)
	img.save_png(path+key+".png")
